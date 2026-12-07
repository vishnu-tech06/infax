import hashlib
import io
import uuid
import zipfile
from pathlib import Path
from werkzeug.datastructures import FileStorage
from werkzeug.utils import secure_filename


class FileValidationError(Exception):
    """Raised when an uploaded file fails extension, size, or content checks."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def get_file_extension(filename: str) -> str:
    if "." not in filename:
        return ""
    return filename.rsplit(".", 1)[1].strip().lower()


def compute_sha256(file_bytes: bytes) -> str:
    return hashlib.sha256(file_bytes).hexdigest()


def build_safe_stored_filename(original_filename: str) -> str:
    cleaned = secure_filename(original_filename)
    if not cleaned:
        cleaned = "document"
    return f"{uuid.uuid4().hex}_{cleaned}"


def validate_file_content(file_bytes: bytes, ext: str) -> None:
    """Validate basic file structure / magic bytes to prevent spoofed uploads."""
    if not file_bytes:
        raise FileValidationError("Uploaded file is empty.", status_code=400)

    if ext == "pdf":
        if not file_bytes.lstrip()[:5].startswith(b"%PDF-"):
            raise FileValidationError(
                "Invalid PDF file: missing PDF header signature.",
                status_code=400,
            )
    elif ext == "docx":
        if not file_bytes[:4] == b"PK\x03\x04":
            raise FileValidationError(
                "Invalid DOCX file: not a valid Office Open XML archive.",
                status_code=400,
            )
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
                names = set(zf.namelist())
                if "word/document.xml" not in names:
                    raise FileValidationError(
                        "Invalid DOCX file: missing word/document.xml.",
                        status_code=400,
                    )
        except zipfile.BadZipFile as exc:
            raise FileValidationError(
                "Invalid DOCX file: corrupted archive.",
                status_code=400,
            ) from exc
    elif ext == "txt":
        if b"\x00" in file_bytes[:4096]:
            raise FileValidationError(
                "Invalid TXT file: binary content detected.",
                status_code=400,
            )


def validate_uploaded_file(
    file_storage: FileStorage,
    allowed_extensions: set[str],
    max_size_bytes: int,
) -> tuple[str, str, bytes, str]:
    """
    Validate an uploaded FileStorage object.

    Returns:
        (original_filename, extension, file_bytes, sha256_hash)
    """
    if file_storage is None or not file_storage.filename:
        raise FileValidationError("No file provided.", status_code=400)

    original_filename = Path(file_storage.filename).name.strip()
    if not original_filename:
        raise FileValidationError("Invalid filename.", status_code=400)

    ext = get_file_extension(original_filename)
    if ext not in allowed_extensions:
        allowed_str = ", ".join(sorted(allowed_extensions))
        raise FileValidationError(
            f"Unsupported file type '.{ext or 'unknown'}'. Allowed types: {allowed_str}.",
            status_code=400,
        )

    file_bytes = file_storage.read()
    file_storage.seek(0)

    if len(file_bytes) == 0:
        raise FileValidationError(f"File '{original_filename}' is empty.", status_code=400)

    if len(file_bytes) > max_size_bytes:
        max_mb = round(max_size_bytes / (1024 * 1024), 2)
        raise FileValidationError(
            f"File '{original_filename}' exceeds maximum allowed size of {max_mb} MB.",
            status_code=413,
        )

    validate_file_content(file_bytes, ext)
    file_hash = compute_sha256(file_bytes)
    return original_filename, ext, file_bytes, file_hash
