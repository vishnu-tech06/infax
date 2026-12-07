import logging
from pathlib import Path
from flask import current_app, jsonify, request
from database.db import get_session
from database.models import Document
from routes import documents_bp
from services.gemini_service import GeminiServiceError
from services.summarization import DocumentAnalysisError
from services.vector_store import VectorStoreError
from utils.helpers import json_error, sanitize_error_text

logger = logging.getLogger("rag_chatbot")


@documents_bp.route("/api/documents", methods=["GET"])
def list_documents():
    with get_session() as session:
        docs = session.query(Document).order_by(Document.upload_date.desc()).all()
        items = [d.to_dict() for d in docs]
    return jsonify({"documents": items, "total": len(items)}), 200


@documents_bp.route("/api/documents/<string:document_id>", methods=["GET"])
def get_document(document_id: str):
    with get_session() as session:
        doc = session.get(Document, document_id)
        if doc is None:
            return json_error("Document not found.", status_code=404, error_code="DOCUMENT_NOT_FOUND")
        data = doc.to_dict()
    return jsonify({"document": data}), 200


@documents_bp.route("/api/documents/<string:document_id>", methods=["DELETE"])
def delete_document(document_id: str):
    services = current_app.extensions["rag_services"]
    upload_folder = Path(current_app.config["UPLOAD_FOLDER"]).resolve()

    with get_session() as session:
        doc = session.get(Document, document_id)
        if doc is None:
            return json_error("Document not found.", status_code=404, error_code="DOCUMENT_NOT_FOUND")
        stored_filename = doc.filename
        original_filename = doc.original_filename

        # Delete vectors first so ChromaDB stays consistent
        try:
            services["vector_store"].delete_document(document_id)
        except VectorStoreError as exc:
            logger.error("Failed deleting vectors for %s: %s", document_id, exc)
            return json_error(
                "Failed to remove document vectors from ChromaDB.",
                status_code=500,
                error_code="VECTOR_DELETE_FAILED",
            )

        session.delete(doc)

    # Safely remove stored file from disk
    if stored_filename:
        target_path = (upload_folder / stored_filename).resolve()
        if upload_folder in target_path.parents and target_path.exists():
            try:
                target_path.unlink()
            except OSError as exc:
                logger.warning("Could not delete file '%s' from disk: %s", target_path.name, exc)

    logger.info("Deleted document '%s' (%s).", original_filename, document_id)
    return jsonify({"message": "Document deleted successfully.", "id": document_id}), 200


@documents_bp.route("/api/documents/<string:document_id>/summarize", methods=["POST"])
def summarize_document(document_id: str):
    payload = request.get_json(silent=True) or {}
    mode = (payload.get("mode") or "summary").strip()
    topic = (payload.get("topic") or "").strip() or None
    try:
        count = max(1, min(15, int(payload.get("count", 5))))
    except (TypeError, ValueError):
        count = 5

    with get_session() as session:
        doc = session.get(Document, document_id)
        if doc is None:
            return json_error("Document not found.", status_code=404, error_code="DOCUMENT_NOT_FOUND")
        if doc.processing_status != "completed":
            return json_error(
                f"Document '{doc.original_filename}' is not ready for analysis (status: {doc.processing_status}).",
                status_code=400,
            )
        doc_name = doc.original_filename

    services = current_app.extensions["rag_services"]
    try:
        result = services["summarization_service"].analyze_document(
            document_id=document_id,
            document_name=doc_name,
            mode=mode,
            topic=topic,
            count=count,
        )
        return jsonify(result), 200
    except DocumentAnalysisError as exc:
        return json_error(exc.message, status_code=exc.status_code)
    except GeminiServiceError as exc:
        return json_error(exc.message, status_code=exc.status_code)
    except Exception as exc:
        safe_msg = sanitize_error_text(str(exc), [current_app.config.get("GEMINI_API_KEY", "")])
        logger.exception("Document analysis failed: %s", safe_msg)
        return json_error("Failed to analyze document.", status_code=500)


@documents_bp.route("/api/documents/compare", methods=["POST"])
def compare_documents():
    payload = request.get_json(silent=True) or {}
    doc1_id = (payload.get("document_id_1") or "").strip()
    doc2_id = (payload.get("document_id_2") or "").strip()
    focus = (payload.get("focus") or "").strip() or None

    if not doc1_id or not doc2_id:
        return json_error("Both 'document_id_1' and 'document_id_2' are required.", status_code=400)

    with get_session() as session:
        doc1 = session.get(Document, doc1_id)
        doc2 = session.get(Document, doc2_id)
        if doc1 is None or doc2 is None:
            return json_error("One or both selected documents were not found.", status_code=404)
        if doc1.processing_status != "completed" or doc2.processing_status != "completed":
            return json_error("Both documents must have completed processing before comparison.", status_code=400)
        doc1_name = doc1.original_filename
        doc2_name = doc2.original_filename

    services = current_app.extensions["rag_services"]
    try:
        result = services["summarization_service"].compare_documents(
            doc1_id=doc1_id,
            doc1_name=doc1_name,
            doc2_id=doc2_id,
            doc2_name=doc2_name,
            focus=focus,
        )
        return jsonify(result), 200
    except DocumentAnalysisError as exc:
        return json_error(exc.message, status_code=exc.status_code)
    except GeminiServiceError as exc:
        return json_error(exc.message, status_code=exc.status_code)
    except Exception as exc:
        safe_msg = sanitize_error_text(str(exc), [current_app.config.get("GEMINI_API_KEY", "")])
        logger.exception("Document comparison failed: %s", safe_msg)
        return json_error("Failed to compare documents.", status_code=500)
