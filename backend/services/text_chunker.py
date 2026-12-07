from dataclasses import dataclass, field
from typing import Any
from langchain_text_splitters import RecursiveCharacterTextSplitter
from services.document_loader import LoadedDocument


@dataclass
class DocumentChunk:
    chunk_id: str
    text: str
    metadata: dict[str, Any] = field(default_factory=dict)


class TextChunker:
    """Splits extracted document pages into overlapping chunks while preserving metadata."""

    def __init__(self, chunk_size: int = 1000, chunk_overlap: int = 200):
        if chunk_size <= 0:
            raise ValueError("chunk_size must be greater than 0.")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise ValueError("chunk_overlap must be >= 0 and < chunk_size.")
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self._splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            length_function=len,
            separators=["\n\n", "\n", ". ", " ", ""],
        )

    def chunk_document(
        self,
        document_id: str,
        original_filename: str,
        file_type: str,
        loaded_doc: LoadedDocument,
    ) -> list[DocumentChunk]:
        chunks: list[DocumentChunk] = []
        global_idx = 0

        for page in loaded_doc.pages:
            page_splits = self._splitter.split_text(page.text)
            for page_chunk_idx, chunk_text in enumerate(page_splits):
                cleaned = chunk_text.strip()
                if not cleaned:
                    continue
                chunk_id = f"{document_id}_p{page.page_number}_c{global_idx}"
                metadata = {
                    "document_id": document_id,
                    "document_name": original_filename,
                    "file_type": file_type,
                    "page_number": int(page.page_number),
                    "chunk_index": global_idx,
                    "page_chunk_index": page_chunk_idx,
                }
                chunks.append(DocumentChunk(chunk_id=chunk_id, text=cleaned, metadata=metadata))
                global_idx += 1

        return chunks
