from pathlib import Path
import pytest
from google.genai import errors as genai_errors
from services.embedding_service import EmbeddingService
from services.gemini_service import (
    GeminiConfigurationError,
    GeminiRateLimitError,
    GeminiService,
)
from services.rag_pipeline import RAGPipeline
from services.retriever import Retriever
from services.text_chunker import DocumentChunk
from services.vector_store import VectorStore


class DeterministicFakeGemini:
    """Produces deterministic orthogonal-ish embeddings based on domain keywords."""

    def __init__(self, configured: bool = True):
        self._configured = configured
        self._verified = configured
        self._key = "fake-test-key-1234567890" if configured else ""
        self.calls: list[dict] = []

    def is_configured(self) -> bool:
        return self._configured

    def is_verified(self) -> bool:
        return self._configured and self._verified

    def get_masked_key(self) -> str | None:
        return "fake...7890" if self._configured else None

    def set_api_key(self, api_key: str, verified: bool = False, message: str = "") -> None:
        self._key = api_key
        self._configured = bool(api_key)
        self._verified = verified

    def clear_api_key(self) -> None:
        self._key = ""
        self._configured = False
        self._verified = False

    def verify_connectivity(self) -> dict:
        if not self._configured:
            return {"configured": False, "reachable": False, "message": "Missing key", "status_code": 503}
        return {
            "configured": True,
            "reachable": True,
            "generation_model": "gemini-3.5-flash-lite",
            "embedding_model": "gemini-embedding-001",
            "message": "Connected to Google Gemini API.",
        }

    @staticmethod
    def _vectorize(text: str) -> list[float]:
        lower = text.lower()
        return [
            1.0 if any(k in lower for k in ("vacation", "pto", "leave", "holiday")) else 0.05,
            1.0 if any(k in lower for k in ("architecture", "gemini", "vector", "chromadb")) else 0.05,
            1.0 if any(k in lower for k in ("security", "encryption", "password", "vpn")) else 0.05,
            0.2,
        ]

    def embed_texts(self, texts: list[str], task_type: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
        return [self._vectorize(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        return self._vectorize(query)

    def generate_text(self, prompt: str, system_instruction=None, temperature=0.2, history=None) -> str:
        self.calls.append({"prompt": prompt, "history": history, "temperature": temperature})
        if "vacation" in prompt.lower() or "pto" in prompt.lower():
            return "Employees receive 20 days of annual PTO [hr_policy.pdf, Page 1]."
        return "Based on the retrieved excerpts, ChromaDB stores embeddings with cosine distance [tech_spec.docx, Page 2]."

    def generate_text_stream(self, prompt: str, system_instruction=None, temperature=0.2, history=None):
        text = self.generate_text(prompt, system_instruction, temperature, history)
        for token in text.split(" "):
            yield token + " "


def test_chromadb_storage_retrieval_and_deletion(tmp_path: Path):
    fake_gemini = DeterministicFakeGemini()
    emb_service = EmbeddingService(fake_gemini)  # type: ignore[arg-type]
    store = VectorStore(persist_directory=tmp_path / "chroma")
    retriever = Retriever(embedding_service=emb_service, vector_store=store)

    chunks = [
        DocumentChunk(
            chunk_id="d1_p1_c0",
            text="Employees receive 20 days of paid vacation leave (PTO) per year.",
            metadata={
                "document_id": "doc-hr",
                "document_name": "hr_policy.pdf",
                "file_type": "pdf",
                "page_number": 1,
                "chunk_index": 0,
            },
        ),
        DocumentChunk(
            chunk_id="d2_p2_c0",
            text="The system uses ChromaDB for vector storage and Gemini for embeddings.",
            metadata={
                "document_id": "doc-tech",
                "document_name": "tech_spec.docx",
                "file_type": "docx",
                "page_number": 2,
                "chunk_index": 0,
            },
        ),
    ]
    vectors = emb_service.embed_chunks(chunks)
    assert store.add_chunks(chunks, vectors) == 2
    assert store.count() == 2

    # Unfiltered retrieval should rank HR doc first for PTO query
    hr_results = retriever.retrieve("How many vacation days do employees get?", top_k=2, min_score=0.5)
    assert len(hr_results) >= 1
    assert hr_results[0].document_id == "doc-hr"

    # Metadata-filtered retrieval for doc-tech only
    tech_results = retriever.retrieve(
        "How does vector architecture work?",
        top_k=5,
        document_ids=["doc-tech"],
        min_score=0.5,
    )
    assert len(tech_results) == 1
    assert tech_results[0].document_id == "doc-tech"

    # Deletion removes associated vectors
    store.delete_document("doc-hr")
    assert store.count() == 1
    after_delete = retriever.retrieve("vacation", document_ids=["doc-hr"], min_score=0.0)
    assert after_delete == []


def test_rag_pipeline_citations_and_out_of_context_handling(tmp_path: Path):
    fake_gemini = DeterministicFakeGemini()
    emb_service = EmbeddingService(fake_gemini)  # type: ignore[arg-type]
    store = VectorStore(persist_directory=tmp_path / "chroma")
    retriever = Retriever(embedding_service=emb_service, vector_store=store)
    pipeline = RAGPipeline(retriever=retriever, gemini_service=fake_gemini)  # type: ignore[arg-type]

    # No documents indexed -> grounded fallback without calling LLM
    empty_res = pipeline.answer_question("What is the capital of Mars?")
    assert "could not find" in empty_res["answer"].lower()
    assert empty_res["sources"] == []
    assert len(fake_gemini.calls) == 0

    chunk = DocumentChunk(
        chunk_id="d1_p1_c0",
        text="All employees receive 20 days of annual PTO.",
        metadata={
            "document_id": "doc-hr",
            "document_name": "hr_policy.pdf",
            "file_type": "pdf",
            "page_number": 1,
            "chunk_index": 0,
        },
    )
    store.add_chunks([chunk], emb_service.embed_chunks([chunk]))

    # High min_score filter with unrelated query -> no chunks pass threshold
    unrelated = pipeline.answer_question("quantum entanglement", min_score=0.99)
    assert unrelated["sources"] == []
    assert "could not find" in unrelated["answer"].lower()

    # Grounded query -> returns answer and source citations
    res = pipeline.answer_question("How much vacation PTO do we get?", min_score=0.4)
    assert "20 days" in res["answer"]
    assert len(res["sources"]) == 1
    assert res["sources"][0]["document_name"] == "hr_policy.pdf"
    assert res["sources"][0]["page_number"] == 1


def test_gemini_service_error_mapping():
    unconfigured = GeminiService(api_key="your_api_key")
    assert not unconfigured.is_configured()
    with pytest.raises(GeminiConfigurationError):
        unconfigured.generate_text("hello")

    configured = GeminiService(api_key="fake-test-key-123456")
    rate_err = genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED quota"}})
    mapped = configured._handle_api_error(rate_err)
    assert isinstance(mapped, GeminiRateLimitError)
    assert mapped.status_code == 429


def test_gemini_model_fallback_on_404():
    class _FakeModels:
        def get(self, model: str):
            if model == "gemini-2.5-flash":
                raise genai_errors.APIError(
                    404,
                    {"error": {"message": "This model models/gemini-2.5-flash is no longer available."}},
                )
            return type("M", (), {"name": f"models/{model}"})()

    class _FakeClient:
        models = _FakeModels()

    svc = GeminiService(api_key="fake-test-key-123456", model_name="gemini-2.5-flash")
    svc._client = _FakeClient()  # type: ignore[assignment]
    res = svc.verify_connectivity()
    assert res["reachable"] is True
    assert res["generation_model"] == "gemini-3.5-flash-lite"
    assert svc.model_name == "gemini-3.5-flash-lite"
