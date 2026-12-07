import io
from pathlib import Path
import pymupdf
from docx import Document as DocxDocument
import pytest
from app import create_app
from services.document_loader import DocumentLoader
from services.embedding_service import EmbeddingService
from services.gemini_service import GeminiRateLimitError
from services.rag_pipeline import RAGPipeline
from services.retriever import Retriever
from services.summarization import SummarizationService
from services.vector_store import VectorStore
from tests.test_vector_store_and_rag import DeterministicFakeGemini


def _make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def _make_docx_bytes(paragraphs: list[str]) -> bytes:
    doc = DocxDocument()
    for p in paragraphs:
        doc.add_paragraph(p)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


@pytest.fixture
def test_client(tmp_path: Path):
    fake_gemini = DeterministicFakeGemini()
    emb = EmbeddingService(fake_gemini)  # type: ignore[arg-type]
    chroma_dir = tmp_path / "chroma_db"
    upload_dir = tmp_path / "uploads"
    db_file = tmp_path / "test.db"

    vector_store = VectorStore(persist_directory=chroma_dir)
    retriever = Retriever(embedding_service=emb, vector_store=vector_store)
    rag_pipeline = RAGPipeline(retriever=retriever, gemini_service=fake_gemini)  # type: ignore[arg-type]
    summarizer = SummarizationService(vector_store=vector_store, gemini_service=fake_gemini)  # type: ignore[arg-type]

    app = create_app(
        test_config={
            "TESTING": True,
            "DATABASE_URL": f"sqlite:///{db_file.as_posix()}",
            "CHROMA_DB_PATH": str(chroma_dir),
            "UPLOAD_FOLDER": str(upload_dir),
            "MAX_CONTENT_LENGTH": 2 * 1024 * 1024,
            "GEMINI_API_KEY": "test-key",
        },
        custom_services={
            "gemini_service": fake_gemini,
            "document_loader": DocumentLoader(),
            "embedding_service": emb,
            "vector_store": vector_store,
            "retriever": retriever,
            "rag_pipeline": rag_pipeline,
            "summarization_service": summarizer,
        },
    )
    app.config["FAKE_GEMINI"] = fake_gemini
    with app.test_client() as client:
        yield client, app


def test_health_and_settings_endpoints(test_client):
    client, _ = test_client
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
    assert data["vector_store"] == "connected"
    assert data["api_key_configured"] is True

    settings_res = client.get("/api/settings")
    assert settings_res.status_code == 200
    assert "gemini_api_key" not in str(settings_res.get_json()).lower()

    upd_res = client.put("/api/settings", json={"top_k": 7, "temperature": 0.4})
    assert upd_res.status_code == 200
    assert upd_res.get_json()["top_k"] == 7


def test_upload_pdf_docx_txt_duplicate_and_delete(test_client):
    client, app = test_client

    pdf_bytes = _make_pdf_bytes("Annual vacation PTO policy grants 20 days of leave.")
    docx_bytes = _make_docx_bytes(["ChromaDB vector architecture stores Gemini embeddings."])
    txt_bytes = b"Security policy requires VPN and strong encryption keys."

    upload_res = client.post(
        "/api/documents/upload",
        data={
            "files": [
                (io.BytesIO(pdf_bytes), "hr_policy.pdf"),
                (io.BytesIO(docx_bytes), "tech_spec.docx"),
                (io.BytesIO(txt_bytes), "security.txt"),
            ]
        },
        content_type="multipart/form-data",
    )
    assert upload_res.status_code == 201
    payload = upload_res.get_json()
    assert payload["uploaded_count"] == 3
    doc_ids = [d["id"] for d in payload["documents"]]

    # Duplicate upload detection
    dup_res = client.post(
        "/api/documents/upload",
        data={"file": (io.BytesIO(txt_bytes), "security_copy.txt")},
        content_type="multipart/form-data",
    )
    assert dup_res.status_code == 409
    assert len(dup_res.get_json()["duplicates"]) == 1

    # List & get documents
    list_res = client.get("/api/documents")
    assert list_res.status_code == 200
    assert list_res.get_json()["total"] == 3

    get_res = client.get(f"/api/documents/{doc_ids[0]}")
    assert get_res.status_code == 200
    assert get_res.get_json()["document"]["original_filename"] == "hr_policy.pdf"

    # Delete one document -> vectors must also be removed
    vector_store = app.extensions["rag_services"]["vector_store"]
    assert vector_store.count() == 3
    del_res = client.delete(f"/api/documents/{doc_ids[0]}")
    assert del_res.status_code == 200
    assert vector_store.count() == 2


def test_invalid_file_uploads(test_client):
    client, _ = test_client

    bad_ext = client.post(
        "/api/documents/upload",
        data={"file": (io.BytesIO(b"malware"), "script.exe")},
        content_type="multipart/form-data",
    )
    assert bad_ext.status_code == 400

    spoofed_pdf = client.post(
        "/api/documents/upload",
        data={"file": (io.BytesIO(b"not really a pdf"), "fake.pdf")},
        content_type="multipart/form-data",
    )
    assert spoofed_pdf.status_code == 400


def test_chat_stream_history_export_summarize_and_compare(test_client):
    client, _ = test_client

    pdf_bytes = _make_pdf_bytes("Vacation PTO policy provides 20 days per year.")
    docx_bytes = _make_docx_bytes(["Architecture uses Gemini 2.5 Flash and ChromaDB."])

    up = client.post(
        "/api/documents/upload",
        data={
            "files": [
                (io.BytesIO(pdf_bytes), "hr_policy.pdf"),
                (io.BytesIO(docx_bytes), "tech_spec.docx"),
            ]
        },
        content_type="multipart/form-data",
    )
    docs = up.get_json()["documents"]
    hr_id = docs[0]["id"]
    tech_id = docs[1]["id"]

    # Standard chat
    chat_res = client.post(
        "/api/chat",
        json={"question": "How many vacation days do employees receive?", "document_ids": [hr_id]},
    )
    assert chat_res.status_code == 200
    chat_data = chat_res.get_json()
    conv_id = chat_data["conversation"]["id"]
    assert len(chat_data["sources"]) == 1
    assert chat_data["sources"][0]["document_name"] == "hr_policy.pdf"

    # Streaming chat in same conversation
    stream_res = client.post(
        "/api/chat/stream",
        json={"conversation_id": conv_id, "question": "Explain the ChromaDB architecture", "document_ids": [tech_id]},
    )
    assert stream_res.status_code == 200
    stream_body = stream_res.get_data(as_text=True)
    assert "event: meta" in stream_body
    assert "event: chunk" in stream_body
    assert "event: done" in stream_body

    # Conversation history & export
    conv_res = client.get(f"/api/conversations/{conv_id}")
    assert conv_res.status_code == 200
    assert len(conv_res.get_json()["conversation"]["messages"]) == 4

    exp_res = client.get(f"/api/conversations/{conv_id}/export?format=markdown")
    assert exp_res.status_code == 200
    assert "text/markdown" in exp_res.content_type

    # Summarize & compare
    sum_res = client.post(f"/api/documents/{hr_id}/summarize", json={"mode": "mcqs", "count": 3})
    assert sum_res.status_code == 200
    assert sum_res.get_json()["mode"] == "mcqs"

    cmp_res = client.post(
        "/api/documents/compare",
        json={"document_id_1": hr_id, "document_id_2": tech_id},
    )
    assert cmp_res.status_code == 200
    assert "content" in cmp_res.get_json()

    # Delete conversation
    del_conv = client.delete(f"/api/conversations/{conv_id}")
    assert del_conv.status_code == 200
    assert client.get(f"/api/conversations/{conv_id}").status_code == 404


def test_gemini_api_failure_returns_proper_http_error(test_client):
    client, app = test_client

    pdf_bytes = _make_pdf_bytes("Vacation PTO policy provides 20 days per year.")
    up = client.post(
        "/api/documents/upload",
        data={"file": (io.BytesIO(pdf_bytes), "hr.pdf")},
        content_type="multipart/form-data",
    )
    assert up.status_code == 201

    def _raise_rate_limit(*_args, **_kwargs):
        raise GeminiRateLimitError("Rate limit hit")

    app.config["FAKE_GEMINI"].generate_text = _raise_rate_limit
    res = client.post("/api/chat", json={"question": "How much vacation PTO?"})
    assert res.status_code == 429
    assert "rate limit" in res.get_json()["error"].lower()


def test_auth_api_key_verification_and_locking(test_client):
    client, app = test_client
    fake_gemini = app.config["FAKE_GEMINI"]

    # Initial status is verified in test fixture
    status_res = client.get("/api/auth/status")
    assert status_res.status_code == 200
    assert status_res.get_json()["api_key_verified"] is True

    # Clear key -> app locks
    del_res = client.delete("/api/auth/api-key")
    assert del_res.status_code == 200
    assert del_res.get_json()["api_key_verified"] is False
    assert client.get("/api/auth/status").get_json()["api_key_verified"] is False

    # Short / placeholder key rejected
    bad_res = client.post("/api/auth/api-key", json={"api_key": "short"})
    assert bad_res.status_code == 400

    # Invalid key rejected by Gemini verification -> 401
    fake_gemini.verify_connectivity = lambda: {
        "configured": True,
        "reachable": False,
        "message": "Invalid or unauthorized Google Gemini API key.",
        "status_code": 503,
    }
    rejected_res = client.post("/api/auth/api-key", json={"api_key": "AIzaSyInvalidKey1234567890"})
    assert rejected_res.status_code == 401
    assert rejected_res.get_json()["verified"] is False

    # Valid key accepted -> 200 and unlocked
    fake_gemini.verify_connectivity = lambda: {
        "configured": True,
        "reachable": True,
        "generation_model": "gemini-3.5-flash-lite",
        "embedding_model": "gemini-embedding-001",
        "message": "Connected to Google Gemini API.",
    }
    ok_res = client.post("/api/auth/api-key", json={"api_key": "AIzaSyValidKey1234567890abcd"})
    assert ok_res.status_code == 200
    assert ok_res.get_json()["verified"] is True
    assert client.get("/api/auth/status").get_json()["api_key_verified"] is True
