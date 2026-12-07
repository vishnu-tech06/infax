from pathlib import Path
import pymupdf
from docx import Document as DocxDocument
import pytest
from services.document_loader import DocumentLoadError, DocumentLoader
from services.text_chunker import TextChunker
from utils.file_validator import FileValidationError, validate_file_content


def create_sample_pdf(path: Path, pages_text: list[str]) -> Path:
    doc = pymupdf.open()
    for text in pages_text:
        page = doc.new_page()
        page.insert_textbox(pymupdf.Rect(50, 50, 545, 780), text)
    doc.save(str(path))
    doc.close()
    return path


def create_sample_docx(path: Path, paragraphs: list[str]) -> Path:
    doc = DocxDocument()
    for p in paragraphs:
        doc.add_paragraph(p)
    doc.save(str(path))
    return path


def test_pdf_extraction_and_chunking(tmp_path: Path):
    pdf_path = create_sample_pdf(
        tmp_path / "sample.pdf",
        [
            "Page one covers Gemini 2.5 Flash architecture and latency optimization. " * 25,
            "Page two discusses ChromaDB cosine similarity search and metadata filtering.",
        ],
    )
    loader = DocumentLoader()
    loaded = loader.load(pdf_path, "pdf", "sample.pdf")

    assert loaded.page_count == 2
    assert len(loaded.pages) == 2
    assert loaded.pages[0].page_number == 1
    assert loaded.pages[1].page_number == 2

    chunker = TextChunker(chunk_size=1000, chunk_overlap=200)
    chunks = chunker.chunk_document("doc-1", "sample.pdf", "pdf", loaded)

    assert len(chunks) >= 3
    assert all(c.metadata["document_id"] == "doc-1" for c in chunks)
    assert all(c.metadata["document_name"] == "sample.pdf" for c in chunks)
    assert chunks[0].metadata["page_number"] == 1
    assert chunks[-1].metadata["page_number"] == 2
    assert all(len(c.text) <= 1000 for c in chunks)


def test_docx_extraction_and_chunking(tmp_path: Path):
    docx_path = create_sample_docx(
        tmp_path / "policy.docx",
        [
            "Remote Work Policy",
            "Employees may work remotely up to three days per week with manager approval.",
            "Security guidelines require VPN access when handling internal documents.",
        ],
    )
    loader = DocumentLoader()
    loaded = loader.load(docx_path, "docx", "policy.docx")

    assert loaded.page_count >= 1
    assert "Remote Work Policy" in loaded.pages[0].text

    chunker = TextChunker(chunk_size=1000, chunk_overlap=200)
    chunks = chunker.chunk_document("doc-2", "policy.docx", "docx", loaded)
    assert len(chunks) == 1
    assert chunks[0].metadata["file_type"] == "docx"


def test_txt_extraction_and_pagination(tmp_path: Path):
    txt_path = tmp_path / "notes.txt"
    long_content = "\n\n".join(
        [f"Paragraph {i}: Retrieval augmented generation grounds LLM outputs." for i in range(80)]
    )
    txt_path.write_text(long_content, encoding="utf-8")

    loader = DocumentLoader()
    loaded = loader.load(txt_path, "txt", "notes.txt")
    assert loaded.page_count >= 2
    assert loaded.pages[0].page_number == 1
    assert loaded.pages[1].page_number == 2


def test_invalid_file_content_validation():
    with pytest.raises(FileValidationError):
        validate_file_content(b"not a real pdf", "pdf")

    with pytest.raises(FileValidationError):
        validate_file_content(b"not a real zip", "docx")

    with pytest.raises(FileValidationError):
        validate_file_content(b"hello\x00binary", "txt")

    with pytest.raises(DocumentLoadError):
        DocumentLoader().load(Path("nonexistent.xyz"), "xyz", "nonexistent.xyz")
