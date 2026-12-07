from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
import pymupdf
from docx import Document as DocxDocument


@dataclass
class ExtractedPage:
    page_number: int
    text: str
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class LoadedDocument:
    pages: list[ExtractedPage]
    page_count: int


class DocumentLoadError(Exception):
    """Raised when text extraction from a document fails."""


class DocumentLoader:
    """Extracts text and page metadata from PDF, DOCX, and TXT files."""

    LOGICAL_PAGE_CHARS = 3000

    def load(
        self,
        file_path: Path,
        file_type: str,
        original_filename: str,
    ) -> LoadedDocument:
        ext = file_type.lower().strip(".")
        if ext == "pdf":
            return self._load_pdf(file_path, original_filename)
        if ext == "docx":
            return self._load_docx(file_path, original_filename)
        if ext == "txt":
            return self._load_txt(file_path, original_filename)
        raise DocumentLoadError(f"Unsupported document type: {file_type}")

    def _load_pdf(self, file_path: Path, original_filename: str) -> LoadedDocument:
        pages: list[ExtractedPage] = []
        try:
            with pymupdf.open(str(file_path)) as doc:
                total_pages = len(doc)
                for idx in range(total_pages):
                    page = doc.load_page(idx)
                    text = (page.get_text("text") or "").strip()
                    if text:
                        pages.append(
                            ExtractedPage(
                                page_number=idx + 1,
                                text=text,
                                metadata={"source": original_filename, "file_type": "pdf"},
                            )
                        )
        except Exception as exc:
            raise DocumentLoadError(f"Failed to extract text from PDF '{original_filename}': {exc}") from exc

        if not pages:
            raise DocumentLoadError(
                f"No extractable text found in PDF '{original_filename}'. "
                "If this is a scanned image PDF, OCR is required."
            )
        return LoadedDocument(pages=pages, page_count=total_pages)

    def _load_docx(self, file_path: Path, original_filename: str) -> LoadedDocument:
        try:
            doc = DocxDocument(str(file_path))
        except Exception as exc:
            raise DocumentLoadError(f"Failed to read DOCX '{original_filename}': {exc}") from exc

        blocks: list[str] = []
        explicit_pages: list[str] = []
        current_page_blocks: list[str] = []

        # Iterate body elements in order (paragraphs and tables)
        for element in doc.element.body:
            tag = element.tag.split("}")[-1]
            if tag == "p":
                text = "".join(element.itertext()).strip()
                has_page_break = any(
                    br.get("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}type") == "page"
                    for br in element.findall(".//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}br")
                )
                if text:
                    current_page_blocks.append(text)
                    blocks.append(text)
                if has_page_break and current_page_blocks:
                    explicit_pages.append("\n\n".join(current_page_blocks))
                    current_page_blocks = []
            elif tag == "tbl":
                rows_text: list[str] = []
                for tr in element.findall(".//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}tr"):
                    cells = []
                    for tc in tr.findall(".//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}tc"):
                        cell_text = " ".join("".join(tc.itertext()).split())
                        if cell_text:
                            cells.append(cell_text)
                    if cells:
                        rows_text.append(" | ".join(cells))
                if rows_text:
                    table_str = "\n".join(rows_text)
                    current_page_blocks.append(table_str)
                    blocks.append(table_str)

        if current_page_blocks:
            explicit_pages.append("\n\n".join(current_page_blocks))

        if not blocks:
            raise DocumentLoadError(f"No extractable text found in DOCX '{original_filename}'.")

        # If the DOCX has explicit page breaks, respect them; otherwise chunk into logical pages
        if len(explicit_pages) > 1:
            pages = [
                ExtractedPage(
                    page_number=i + 1,
                    text=page_text,
                    metadata={"source": original_filename, "file_type": "docx"},
                )
                for i, page_text in enumerate(explicit_pages)
                if page_text.strip()
            ]
        else:
            full_text = "\n\n".join(blocks)
            pages = self._paginate_text(full_text, original_filename, "docx")

        return LoadedDocument(pages=pages, page_count=len(pages))

    def _load_txt(self, file_path: Path, original_filename: str) -> LoadedDocument:
        raw_bytes = file_path.read_bytes()
        text = None
        for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
            try:
                text = raw_bytes.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        if text is None:
            raise DocumentLoadError(f"Unable to decode text file '{original_filename}'.")

        cleaned = text.strip()
        if not cleaned:
            raise DocumentLoadError(f"Text file '{original_filename}' contains no readable text.")

        pages = self._paginate_text(cleaned, original_filename, "txt")
        return LoadedDocument(pages=pages, page_count=len(pages))

    def _paginate_text(
        self,
        text: str,
        original_filename: str,
        file_type: str,
    ) -> list[ExtractedPage]:
        paragraphs = [p.strip() for p in text.splitlines() if p.strip()]
        pages: list[ExtractedPage] = []
        buffer: list[str] = []
        buffer_len = 0

        for para in paragraphs:
            if buffer and buffer_len + len(para) + 1 > self.LOGICAL_PAGE_CHARS:
                pages.append(
                    ExtractedPage(
                        page_number=len(pages) + 1,
                        text="\n".join(buffer),
                        metadata={"source": original_filename, "file_type": file_type},
                    )
                )
                buffer = [para]
                buffer_len = len(para)
            else:
                buffer.append(para)
                buffer_len += len(para) + 1

        if buffer:
            pages.append(
                ExtractedPage(
                    page_number=len(pages) + 1,
                    text="\n".join(buffer),
                    metadata={"source": original_filename, "file_type": file_type},
                )
            )
        return pages
