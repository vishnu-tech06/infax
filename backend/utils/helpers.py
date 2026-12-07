import json
import logging
import re
from datetime import datetime, timezone
from typing import Any
from flask import jsonify

_API_KEY_PATTERN = re.compile(r"(AIza[0-9A-Za-z\-_]{20,})")


class SensitiveDataFilter(logging.Filter):
    """Redacts API keys or bearer tokens from log records."""

    def __init__(self, secret_values: list[str] | None = None):
        super().__init__()
        self.secret_values = [s for s in (secret_values or []) if s and s != "your_api_key"]

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        sanitized = _API_KEY_PATTERN.sub("[REDACTED_API_KEY]", msg)
        for secret in self.secret_values:
            if secret in sanitized:
                sanitized = sanitized.replace(secret, "[REDACTED_SECRET]")
        record.msg = sanitized
        record.args = ()
        return True


def setup_logging(secret_values: list[str] | None = None, level: int = logging.INFO) -> logging.Logger:
    """Configure application-wide logger with sensitive-data redaction."""
    logger = logging.getLogger("rag_chatbot")
    logger.setLevel(level)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        handler.setFormatter(formatter)
        handler.addFilter(SensitiveDataFilter(secret_values))
        logger.addHandler(handler)
    return logger


def add_sensitive_secret(secret: str) -> None:
    """Register a newly provided secret in active log redaction filters."""
    if not secret or secret == "your_api_key":
        return
    logger = logging.getLogger("rag_chatbot")
    for handler in logger.handlers:
        for flt in handler.filters:
            if isinstance(flt, SensitiveDataFilter) and secret not in flt.secret_values:
                flt.secret_values.append(secret)


def sanitize_error_text(text: str, secret_values: list[str] | None = None) -> str:
    """Redact any secret tokens from user-facing error messages."""
    cleaned = _API_KEY_PATTERN.sub("[REDACTED]", text or "")
    for secret in secret_values or []:
        if secret and secret != "your_api_key":
            cleaned = cleaned.replace(secret, "[REDACTED]")
    return cleaned


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def safe_json_loads(raw: str | None, default: Any = None) -> Any:
    if not raw:
        return default
    try:
        return json.loads(raw)
    except (ValueError, TypeError):
        return default


def json_error(
    message: str,
    status_code: int = 400,
    error_code: str | None = None,
    details: Any = None,
):
    payload: dict[str, Any] = {"error": message}
    if error_code:
        payload["code"] = error_code
    if details is not None:
        payload["details"] = details
    return jsonify(payload), status_code
