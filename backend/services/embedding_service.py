from services.gemini_service import GeminiService
from services.text_chunker import DocumentChunk


class EmbeddingService:
    """Generates vector embeddings for document chunks and search queries."""

    def __init__(self, gemini_service: GeminiService):
        self.gemini_service = gemini_service

    def embed_chunks(self, chunks: list[DocumentChunk]) -> list[list[float]]:
        if not chunks:
            return []
        texts = [chunk.text for chunk in chunks]
        return self.gemini_service.embed_texts(texts, task_type="RETRIEVAL_DOCUMENT")

    def embed_query(self, query: str) -> list[float]:
        cleaned = (query or "").strip()
        if not cleaned:
            raise ValueError("Query text cannot be empty.")
        return self.gemini_service.embed_query(cleaned)
