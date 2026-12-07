from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any
from services.embedding_service import EmbeddingService
from services.vector_store import VectorStore


@dataclass
class RetrievedChunk:
    chunk_id: str
    text: str
    document_id: str
    document_name: str
    page_number: int
    file_type: str
    chunk_index: int
    score: float

    def to_source_dict(self) -> dict[str, Any]:
        snippet = self.text.strip().replace("\n", " ")
        if len(snippet) > 260:
            snippet = snippet[:257].rstrip() + "..."
        return {
            "chunk_id": self.chunk_id,
            "document_id": self.document_id,
            "document_name": self.document_name,
            "page_number": self.page_number,
            "file_type": self.file_type,
            "score": self.score,
            "snippet": snippet,
        }


class BaseQueryTransformer(ABC):
    """Extension point for query rewriting, query expansion, and multi-query retrieval."""

    @abstractmethod
    def transform(self, query: str) -> list[str]:
        raise NotImplementedError


class IdentityQueryTransformer(BaseQueryTransformer):
    def transform(self, query: str) -> list[str]:
        return [query.strip()]


class BaseReranker(ABC):
    """Extension point for cross-encoder, LLM, or hybrid score reranking."""

    @abstractmethod
    def rerank(
        self,
        query: str,
        candidates: list[RetrievedChunk],
        top_k: int,
        min_score: float,
    ) -> list[RetrievedChunk]:
        raise NotImplementedError


class ScoreThresholdReranker(BaseReranker):
    """Deduplicates candidates, sorts by semantic similarity, and enforces score threshold."""

    def rerank(
        self,
        query: str,
        candidates: list[RetrievedChunk],
        top_k: int,
        min_score: float,
    ) -> list[RetrievedChunk]:
        by_id: dict[str, RetrievedChunk] = {}
        for chunk in candidates:
            existing = by_id.get(chunk.chunk_id)
            if existing is None or chunk.score > existing.score:
                by_id[chunk.chunk_id] = chunk

        sorted_chunks = sorted(by_id.values(), key=lambda c: c.score, reverse=True)
        filtered = [c for c in sorted_chunks if c.score >= min_score]
        return filtered[:top_k]


class BaseContextCompressor(ABC):
    """Extension point for contextual compression / redundant sentence pruning."""

    @abstractmethod
    def compress(self, query: str, chunks: list[RetrievedChunk]) -> list[RetrievedChunk]:
        raise NotImplementedError


class IdentityContextCompressor(BaseContextCompressor):
    def compress(self, query: str, chunks: list[RetrievedChunk]) -> list[RetrievedChunk]:
        return chunks


class Retriever:
    """Semantic retriever with modular hooks for query expansion, reranking, and compression."""

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_store: VectorStore,
        query_transformer: BaseQueryTransformer | None = None,
        reranker: BaseReranker | None = None,
        context_compressor: BaseContextCompressor | None = None,
    ):
        self.embedding_service = embedding_service
        self.vector_store = vector_store
        self.query_transformer = query_transformer or IdentityQueryTransformer()
        self.reranker = reranker or ScoreThresholdReranker()
        self.context_compressor = context_compressor or IdentityContextCompressor()

    def retrieve(
        self,
        query: str,
        top_k: int = 5,
        document_ids: list[str] | None = None,
        min_score: float = 0.25,
    ) -> list[RetrievedChunk]:
        if self.vector_store.count() == 0:
            return []

        queries = self.query_transformer.transform(query)
        raw_candidates: list[RetrievedChunk] = []

        # Fetch slightly more candidates per query so reranker can filter effectively
        fetch_k = max(top_k * 2, top_k)
        for q in queries:
            if not q:
                continue
            q_embedding = self.embedding_service.embed_query(q)
            hits = self.vector_store.query(
                query_embedding=q_embedding,
                top_k=fetch_k,
                document_ids=document_ids,
            )
            for hit in hits:
                meta = hit.get("metadata") or {}
                raw_candidates.append(
                    RetrievedChunk(
                        chunk_id=hit["chunk_id"],
                        text=hit.get("text", ""),
                        document_id=str(meta.get("document_id", "")),
                        document_name=str(meta.get("document_name", "Unknown Document")),
                        page_number=int(meta.get("page_number", 1)),
                        file_type=str(meta.get("file_type", "")),
                        chunk_index=int(meta.get("chunk_index", 0)),
                        score=float(hit.get("score", 0.0)),
                    )
                )

        reranked = self.reranker.rerank(
            query=query,
            candidates=raw_candidates,
            top_k=top_k,
            min_score=min_score,
        )
        return self.context_compressor.compress(query, reranked)

    @staticmethod
    def format_sources(chunks: list[RetrievedChunk]) -> list[dict[str, Any]]:
        """Deduplicate sources by (document_id, page_number) while keeping highest score."""
        seen: dict[tuple[str, int], dict[str, Any]] = {}
        for chunk in chunks:
            key = (chunk.document_id, chunk.page_number)
            source_dict = chunk.to_source_dict()
            existing = seen.get(key)
            if existing is None or source_dict["score"] > existing["score"]:
                seen[key] = source_dict
        return sorted(seen.values(), key=lambda s: s["score"], reverse=True)
