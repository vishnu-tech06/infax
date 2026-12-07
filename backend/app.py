from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge
from config import Config
from database.db import get_session, init_db, remove_session
from routes import auth_bp, chat_bp, documents_bp, history_bp, upload_bp
from services.document_loader import DocumentLoader
from services.embedding_service import EmbeddingService
from services.gemini_service import GeminiService
from services.rag_pipeline import RAGPipeline
from services.retriever import Retriever
from services.summarization import SummarizationService
from services.text_chunker import TextChunker
from services.vector_store import VectorStore
from utils.helpers import json_error, setup_logging


def create_app(test_config: dict | None = None, custom_services: dict | None = None) -> Flask:
    """Application factory for the Gemini RAG Document Chatbot backend."""
    app = Flask(__name__)

    app.config.update(
        {
            "GEMINI_API_KEY": Config.GEMINI_API_KEY,
            "GEMINI_MODEL": Config.GEMINI_MODEL,
            "EMBEDDING_MODEL": Config.EMBEDDING_MODEL,
            "CHROMA_DB_PATH": str(Config.CHROMA_DB_PATH),
            "UPLOAD_FOLDER": str(Config.UPLOAD_FOLDER),
            "DATABASE_URL": Config.DATABASE_URL,
            "MAX_CONTENT_LENGTH": Config.MAX_CONTENT_LENGTH,
            "ALLOWED_EXTENSIONS": Config.ALLOWED_EXTENSIONS,
            "CORS_ORIGINS": Config.CORS_ORIGINS,
            "CHUNK_SIZE": Config.CHUNK_SIZE,
            "CHUNK_OVERLAP": Config.CHUNK_OVERLAP,
            "TOP_K": Config.TOP_K,
            "MIN_RELEVANCE_SCORE": Config.MIN_RELEVANCE_SCORE,
            "TEMPERATURE": Config.TEMPERATURE,
            "MAX_HISTORY_MESSAGES": Config.MAX_HISTORY_MESSAGES,
        }
    )

    if test_config:
        app.config.update(test_config)

    Config.ensure_directories()
    if test_config:
        from pathlib import Path

        Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
        Path(app.config["CHROMA_DB_PATH"]).mkdir(parents=True, exist_ok=True)

    setup_logging([app.config.get("GEMINI_API_KEY", "")])

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=False,
    )

    init_db(app.config["DATABASE_URL"])

    # Initialize modular services (or inject overrides for testing)
    gemini_service = (custom_services or {}).get("gemini_service") or GeminiService(
        api_key=app.config["GEMINI_API_KEY"],
        model_name=app.config["GEMINI_MODEL"],
        embedding_model_name=app.config["EMBEDDING_MODEL"],
    )
    document_loader = (custom_services or {}).get("document_loader") or DocumentLoader()
    embedding_service = (custom_services or {}).get("embedding_service") or EmbeddingService(gemini_service)
    vector_store = (custom_services or {}).get("vector_store") or VectorStore(app.config["CHROMA_DB_PATH"])
    retriever = (custom_services or {}).get("retriever") or Retriever(
        embedding_service=embedding_service,
        vector_store=vector_store,
    )
    rag_pipeline = (custom_services or {}).get("rag_pipeline") or RAGPipeline(
        retriever=retriever,
        gemini_service=gemini_service,
    )
    summarization_service = (custom_services or {}).get("summarization_service") or SummarizationService(
        vector_store=vector_store,
        gemini_service=gemini_service,
    )

    app.extensions["rag_services"] = {
        "gemini_service": gemini_service,
        "document_loader": document_loader,
        "text_chunker_factory": lambda chunk_size, chunk_overlap: TextChunker(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
        ),
        "embedding_service": embedding_service,
        "vector_store": vector_store,
        "retriever": retriever,
        "rag_pipeline": rag_pipeline,
        "summarization_service": summarization_service,
    }

    app.register_blueprint(auth_bp)
    app.register_blueprint(upload_bp)
    app.register_blueprint(documents_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(history_bp)

    @app.route("/api/health", methods=["GET"])
    def health():
        db_ok = False
        try:
            with get_session() as session:
                session.execute(text("SELECT 1"))
            db_ok = True
        except Exception:
            db_ok = False

        vector_count = 0
        vector_ok = False
        try:
            vector_count = app.extensions["rag_services"]["vector_store"].count()
            vector_ok = True
        except Exception:
            vector_ok = False

        gemini_service = app.extensions["rag_services"]["gemini_service"]
        api_configured = gemini_service.is_configured()
        api_verified = gemini_service.is_verified() if hasattr(gemini_service, "is_verified") else api_configured
        status = "healthy" if (db_ok and vector_ok) else "degraded"
        http_code = 200 if status == "healthy" else 503

        return jsonify(
            {
                "status": status,
                "database": "connected" if db_ok else "error",
                "vector_store": "connected" if vector_ok else "error",
                "indexed_chunks": vector_count,
                "api_key_configured": api_configured,
                "api_key_verified": api_verified,
                "gemini_model": app.config["GEMINI_MODEL"],
                "embedding_model": app.config["EMBEDDING_MODEL"],
            }
        ), http_code

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_err):
        max_mb = round(app.config["MAX_CONTENT_LENGTH"] / (1024 * 1024), 2)
        return json_error(
            f"Uploaded payload exceeds maximum allowed size of {max_mb} MB.",
            status_code=413,
            error_code="FILE_TOO_LARGE",
        )

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return json_error(err.description or "Request error.", status_code=err.code or 400)

    @app.errorhandler(Exception)
    def handle_unexpected_exception(_err):
        return json_error("An internal server error occurred.", status_code=500)

    @app.teardown_appcontext
    def shutdown_session(_exception=None):
        remove_session()

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(
        host="0.0.0.0",
        port=Config.PORT,
        debug=Config.FLASK_DEBUG,
        threaded=True,
    )
