import os
import sys
import types
from pathlib import Path
from typing import Any

os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")

try:
    import chromadb
except ImportError as exc:
    if "cygrpc" in str(exc) or "grpc" in str(exc):
        # Fallback when Windows Application Control blocks grpcio's cygrpc.pyd,
        # which ChromaDB only imports eagerly for optional OpenTelemetry OTLP gRPC export.
        grpc_pkg = types.ModuleType("opentelemetry.exporter.otlp.proto.grpc")
        trace_mod = types.ModuleType("opentelemetry.exporter.otlp.proto.grpc.trace_exporter")
        trace_mod.OTLPSpanExporter = object  # type: ignore[attr-defined]
        sys.modules.setdefault("opentelemetry.exporter.otlp.proto.grpc", grpc_pkg)
        sys.modules.setdefault("opentelemetry.exporter.otlp.proto.grpc.trace_exporter", trace_mod)
        import chromadb
    else:
        raise

from services.text_chunker import DocumentChunk


class VectorStoreError(Exception):
    """Raised when a vector store operation fails."""


class VectorStore:
    """ChromaDB persistent vector store for document chunk embeddings."""

    COLLECTION_NAME = "document_chunks"

    def __init__(self, persist_directory: Path | str, collection_name: str = COLLECTION_NAME):
        self.persist_directory = str(persist_directory)
        self.collection_name = collection_name
        self._client = chromadb.PersistentClient(path=self.persist_directory)
        self._collection = self._client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def add_chunks(
        self,
        chunks: list[DocumentChunk],
        embeddings: list[list[float]],
    ) -> int:
        if len(chunks) != len(embeddings):
            raise VectorStoreError("Chunks count and embeddings count must match.")
        if not chunks:
            return 0

        ids = [c.chunk_id for c in chunks]
        documents = [c.text for c in chunks]
        metadatas = [c.metadata for c in chunks]

        # Batch upsert for large documents
        batch_size = 200
        for i in range(0, len(chunks), batch_size):
            self._collection.upsert(
                ids=ids[i : i + batch_size],
                embeddings=embeddings[i : i + batch_size],
                documents=documents[i : i + batch_size],
                metadatas=metadatas[i : i + batch_size],
            )
        return len(chunks)

    def query(
        self,
        query_embedding: list[float],
        top_k: int = 5,
        document_ids: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        total = self._collection.count()
        if total == 0:
            return []

        where_filter = self._build_where_filter(document_ids)
        n_results = max(1, min(top_k, total))

        try:
            raw = self._collection.query(
                query_embeddings=[query_embedding],
                n_results=n_results,
                where=where_filter,
                include=["documents", "metadatas", "distances"],
            )
        except Exception as exc:
            raise VectorStoreError(f"Vector similarity search failed: {exc}") from exc

        ids = (raw.get("ids") or [[]])[0]
        docs = (raw.get("documents") or [[]])[0]
        metas = (raw.get("metadatas") or [[]])[0]
        distances = (raw.get("distances") or [[]])[0]

        results: list[dict[str, Any]] = []
        for idx, chunk_id in enumerate(ids):
            distance = float(distances[idx]) if idx < len(distances) else 1.0
            similarity = max(0.0, min(1.0, 1.0 - distance))
            metadata = metas[idx] if idx < len(metas) and metas[idx] else {}
            text = docs[idx] if idx < len(docs) and docs[idx] else ""
            results.append(
                {
                    "chunk_id": chunk_id,
                    "text": text,
                    "metadata": metadata,
                    "score": round(similarity, 4),
                }
            )
        return results

    def get_document_chunks(self, document_id: str, limit: int = 100) -> list[dict[str, Any]]:
        try:
            raw = self._collection.get(
                where={"document_id": document_id},
                limit=limit,
                include=["documents", "metadatas"],
            )
        except Exception as exc:
            raise VectorStoreError(f"Failed to retrieve chunks for document '{document_id}': {exc}") from exc

        ids = raw.get("ids") or []
        docs = raw.get("documents") or []
        metas = raw.get("metadatas") or []

        items: list[dict[str, Any]] = []
        for idx, chunk_id in enumerate(ids):
            items.append(
                {
                    "chunk_id": chunk_id,
                    "text": docs[idx] if idx < len(docs) else "",
                    "metadata": metas[idx] if idx < len(metas) and metas[idx] else {},
                }
            )
        items.sort(key=lambda item: int(item["metadata"].get("chunk_index", 0)))
        return items

    def delete_document(self, document_id: str) -> None:
        try:
            self._collection.delete(where={"document_id": document_id})
        except Exception as exc:
            raise VectorStoreError(f"Failed to delete vectors for document '{document_id}': {exc}") from exc

    def count(self) -> int:
        return self._collection.count()

    @staticmethod
    def _build_where_filter(document_ids: list[str] | None) -> dict[str, Any] | None:
        if not document_ids:
            return None
        unique_ids = [doc_id for doc_id in dict.fromkeys(document_ids) if doc_id]
        if not unique_ids:
            return None
        if len(unique_ids) == 1:
            return {"document_id": unique_ids[0]}
        return {"document_id": {"$in": unique_ids}}
