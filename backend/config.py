import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"

# Load .env if present (do not override already exported env vars unless empty)
if ENV_PATH.exists():
    load_dotenv(dotenv_path=ENV_PATH)


def _resolve_path(raw_path: str, default_name: str) -> Path:
    value = (raw_path or default_name).strip()
    path = Path(value)
    if not path.is_absolute():
        path = (BASE_DIR / path).resolve()
    return path


def _resolve_database_url(raw_url: str) -> str:
    value = (raw_url or "sqlite:///rag_chatbot.db").strip()
    if value.startswith("sqlite:///") and not value.startswith("sqlite:////"):
        rel = value[len("sqlite:///"):]
        if rel != ":memory:" and not Path(rel).is_absolute():
            abs_db = (BASE_DIR / rel).resolve()
            return f"sqlite:///{abs_db.as_posix()}"
    return value


class Config:
    """Application configuration loaded from environment variables."""

    BASE_DIR: Path = BASE_DIR
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    EMBEDDING_MODEL: str = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001").strip()

    CHROMA_DB_PATH: Path = _resolve_path(os.getenv("CHROMA_DB_PATH", "./chroma_db"), "chroma_db")
    UPLOAD_FOLDER: Path = _resolve_path(os.getenv("UPLOAD_FOLDER", "./uploads"), "uploads")
    DATABASE_URL: str = _resolve_database_url(os.getenv("DATABASE_URL", "sqlite:///rag_chatbot.db"))

    MAX_CONTENT_LENGTH: int = int(os.getenv("MAX_CONTENT_LENGTH", str(20 * 1024 * 1024)))
    ALLOWED_EXTENSIONS: set[str] = {"pdf", "docx", "txt"}

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
        ).split(",")
        if origin.strip()
    ]

    # RAG & Chunking defaults
    CHUNK_SIZE: int = int(os.getenv("CHUNK_SIZE", "1000"))
    CHUNK_OVERLAP: int = int(os.getenv("CHUNK_OVERLAP", "200"))
    TOP_K: int = int(os.getenv("TOP_K", "5"))
    MIN_RELEVANCE_SCORE: float = float(os.getenv("MIN_RELEVANCE_SCORE", "0.25"))
    TEMPERATURE: float = float(os.getenv("TEMPERATURE", "0.2"))
    MAX_HISTORY_MESSAGES: int = int(os.getenv("MAX_HISTORY_MESSAGES", "10"))

    FLASK_DEBUG: bool = os.getenv("FLASK_DEBUG", "false").lower() in ("1", "true", "yes")
    PORT: int = int(os.getenv("PORT", "5000"))

    @classmethod
    def ensure_directories(cls) -> None:
        cls.UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)
        cls.CHROMA_DB_PATH.mkdir(parents=True, exist_ok=True)

    @classmethod
    def is_api_key_configured(cls) -> bool:
        key = cls.GEMINI_API_KEY
        return bool(key and key != "your_api_key")
