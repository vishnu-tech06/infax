import logging
from pathlib import Path
from flask import current_app, jsonify, request
from database.db import get_session
from database.models import Document
from routes import upload_bp
from services.document_loader import DocumentLoadError
from services.gemini_service import GeminiServiceError
from services.vector_store import VectorStoreError
from utils.file_validator import (
    FileValidationError,
    build_safe_stored_filename,
    validate_uploaded_file,
)
from utils.helpers import json_error, sanitize_error_text

logger = logging.getLogger("rag_chatbot")


@upload_bp.route("/api/documents/upload", methods=["POST"])
def upload_documents():
    """Upload one or multiple PDF/DOCX/TXT documents, chunk, embed, and index in ChromaDB."""
    files = request.files.getlist("files")
    if not files:
        single = request.files.get("file")
        if single:
            files = [single]

    if not files or all(not f or not f.filename for f in files):
        return json_error("No files provided in upload request.", status_code=400, error_code="NO_FILES")

    services = current_app.extensions["rag_services"]
    config = current_app.config
    allowed_exts = config["ALLOWED_EXTENSIONS"]
    max_size = config["MAX_CONTENT_LENGTH"]
    upload_folder = Path(config["UPLOAD_FOLDER"])
    chunk_size = config["CHUNK_SIZE"]
    chunk_overlap = config["CHUNK_OVERLAP"]

    uploaded_docs: list[dict] = []
    duplicates: list[dict] = []
    errors: list[dict] = []
    highest_error_status = 400

    for file_storage in files:
        if not file_storage or not file_storage.filename:
            continue

        raw_name = Path(file_storage.filename).name
        try:
            orig_name, ext, file_bytes, file_hash = validate_uploaded_file(
                file_storage=file_storage,
                allowed_extensions=allowed_exts,
                max_size_bytes=max_size,
            )
        except FileValidationError as exc:
            highest_error_status = max(highest_error_status, exc.status_code)
            errors.append({"filename": raw_name, "error": exc.message, "status_code": exc.status_code})
            continue

        # Duplicate detection by SHA-256 hash among completed documents
        with get_session() as session:
            existing = (
                session.query(Document)
                .filter(Document.file_hash == file_hash, Document.processing_status == "completed")
                .first()
            )
            if existing is not None:
                duplicates.append(
                    {
                        "filename": orig_name,
                        "message": f"'{orig_name}' is a duplicate of already uploaded '{existing.original_filename}'.",
                        "existing_document": existing.to_dict(),
                    }
                )
                continue

        stored_name = build_safe_stored_filename(orig_name)
        stored_path = (upload_folder / stored_name).resolve()
        if upload_folder.resolve() not in stored_path.parents:
            errors.append({"filename": orig_name, "error": "Invalid storage path.", "status_code": 400})
            continue

        stored_path.write_bytes(file_bytes)

        with get_session() as session:
            doc = Document(
                filename=stored_name,
                original_filename=orig_name,
                file_type=ext,
                file_size=len(file_bytes),
                file_hash=file_hash,
                processing_status="processing",
            )
            session.add(doc)
            session.flush()
            doc_id = doc.id

        try:
            loaded_doc = services["document_loader"].load(
                file_path=stored_path,
                file_type=ext,
                original_filename=orig_name,
            )
            chunker = services["text_chunker_factory"](chunk_size=chunk_size, chunk_overlap=chunk_overlap)
            chunks = chunker.chunk_document(
                document_id=doc_id,
                original_filename=orig_name,
                file_type=ext,
                loaded_doc=loaded_doc,
            )
            if not chunks:
                raise DocumentLoadError(f"No text chunks could be created from '{orig_name}'.")

            embeddings = services["embedding_service"].embed_chunks(chunks)
            services["vector_store"].add_chunks(chunks, embeddings)

            with get_session() as session:
                doc_record = session.get(Document, doc_id)
                if doc_record is not None:
                    doc_record.processing_status = "completed"
                    doc_record.chunk_count = len(chunks)
                    doc_record.page_count = loaded_doc.page_count
                    doc_record.error_message = None
                    uploaded_docs.append(doc_record.to_dict())

            logger.info("Indexed document '%s' (%s): %d chunks across %d pages.", orig_name, doc_id, len(chunks), loaded_doc.page_count)

        except (DocumentLoadError, GeminiServiceError, VectorStoreError, ValueError) as exc:
            err_status = getattr(exc, "status_code", 400 if isinstance(exc, DocumentLoadError) else 500)
            highest_error_status = max(highest_error_status, err_status)
            safe_msg = sanitize_error_text(str(exc), [config.get("GEMINI_API_KEY", "")])

            # Clean up partial vectors & failed file on disk
            try:
                services["vector_store"].delete_document(doc_id)
            except Exception:
                pass
            if stored_path.exists():
                try:
                    stored_path.unlink()
                except OSError:
                    pass

            with get_session() as session:
                doc_record = session.get(Document, doc_id)
                if doc_record is not None:
                    doc_record.processing_status = "failed"
                    doc_record.error_message = safe_msg

            logger.warning("Failed processing '%s': %s", orig_name, safe_msg)
            errors.append({"filename": orig_name, "error": safe_msg, "status_code": err_status})

        except Exception as exc:
            highest_error_status = 500
            safe_msg = sanitize_error_text(str(exc), [config.get("GEMINI_API_KEY", "")])
            try:
                services["vector_store"].delete_document(doc_id)
            except Exception:
                pass
            if stored_path.exists():
                try:
                    stored_path.unlink()
                except OSError:
                    pass
            with get_session() as session:
                doc_record = session.get(Document, doc_id)
                if doc_record is not None:
                    doc_record.processing_status = "failed"
                    doc_record.error_message = "Unexpected error during document processing."
            logger.exception("Unexpected error processing '%s': %s", orig_name, safe_msg)
            errors.append({"filename": orig_name, "error": safe_msg, "status_code": 500})

    payload = {
        "documents": uploaded_docs,
        "duplicates": duplicates,
        "errors": errors,
        "uploaded_count": len(uploaded_docs),
    }

    if uploaded_docs:
        return jsonify(payload), 201
    if duplicates and not errors:
        payload["error"] = duplicates[0]["message"]
        return jsonify(payload), 409
    if errors:
        payload["error"] = errors[0]["error"]
        return jsonify(payload), highest_error_status
    return json_error("No valid files were uploaded.", status_code=400)
