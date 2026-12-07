# Infax AI — Advanced RAG-Based Document Chatbot

**Author:** Vishnu · **GitHub:** [https://github.com/vishnu-tech06/infax](https://github.com/vishnu-tech06/infax)

A full-stack, production-quality Retrieval-Augmented Generation (RAG) Document Chatbot powered by **Google Gemini** (`gemini-3.5-flash-lite` and `gemini-embedding-001`), **ChromaDB**, **LangChain**, **Flask**, **SQLAlchemy (SQLite)**, and **React + Vite + Tailwind CSS**.

> **Model Availability Note:** `gemini-2.5-flash` is deprecated/unavailable to new Google Gemini API users (`404 NOT_FOUND`). Accordingly, this project defaults to `gemini-3.5-flash-lite` (with automatic fallback verification across supported Gemini Flash models during API key verification).

> **API Key Verification Gate:** On launch, Infax AI checks for a verified Google Gemini API key via the Flask backend (`/api/auth/status`). If no verified key is active, the UI prompts you to enter your Gemini API key, verifies it live against Google Gemini (`POST /api/auth/api-key`), and unlocks the workspace only when the key is valid.

---

## Features

### Document Management & Ingestion
- Upload single or multiple **PDF**, **DOCX**, and **TXT** files via drag-and-drop or file picker.
- Strict validation: extension whitelist, file-size limit (`20 MB` default), magic-byte / archive structure verification, and SHA-256 duplicate detection.
- Text extraction with page/section metadata preservation (`PyMuPDF` for PDF, `python-docx` for DOCX, UTF-8/fallback decoding for TXT).
- Recursive character text splitting (`langchain-text-splitters`, default `1000` chars / `200` overlap).
- Embeddings via `gemini-embedding-001` (`google-genai` SDK) stored persistently in **ChromaDB** (`cosine` similarity).
- Document metadata & processing status stored in **SQLite** via **SQLAlchemy**.
- Safe deletion removes database records, stored files, and associated ChromaDB vectors.

### Grounded RAG Chat & Citations
- Semantic similarity retrieval with configurable `top_k`, `min_relevance_score`, `temperature`, and **document-specific / multi-document filtering**.
- Real-time **streaming responses** via Server-Sent Events (`/api/chat/stream`).
- Strict prompt-injection defense (uploaded documents are treated as untrusted reference data) and anti-hallucination grounding (explicitly states when an answer is not found in uploaded documents).
- Interactive **source citations** showing document name, page number, relevance score, and expandable text excerpt.
- Persistent conversation history, regenerate response, copy message/code blocks, and **Markdown/JSON conversation export**.
- Extensible retrieval pipeline hooks in `backend/services/retriever.py` (`BaseQueryTransformer`, `BaseReranker`, `BaseContextCompressor`) designed for future hybrid search, cross-encoder reranking, query rewriting, and multi-query retrieval.

### AI Document Studio
- **Summarize** uploaded documents
- **Extract Key Points** with page citations
- **Generate Important Study Questions** with grounded answers
- **Generate Multiple-Choice Questions (MCQs)** with explanations
- **Explain Difficult Concepts** (with optional focus topic)
- **Compare Two Documents** side-by-side

---

## Project Structure

```text
gemini-rag-chatbot/
├── .gitignore
├── README.md
├── backend/
│   ├── app.py
│   ├── config.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── routes/
│   │   ├── upload.py
│   │   ├── documents.py
│   │   ├── chat.py
│   │   └── history.py
│   ├── services/
│   │   ├── document_loader.py
│   │   ├── text_chunker.py
│   │   ├── gemini_service.py
│   │   ├── embedding_service.py
│   │   ├── vector_store.py
│   │   ├── retriever.py
│   │   ├── rag_pipeline.py
│   │   └── summarization.py
│   ├── database/
│   │   ├── db.py
│   │   └── models.py
│   ├── utils/
│   │   ├── file_validator.py
│   │   └── helpers.py
│   ├── tests/
│   ├── uploads/
│   └── chroma_db/
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── components/
        ├── pages/
        ├── services/
        ├── hooks/
        ├── App.jsx
        └── main.jsx
```

---

## Setup & Installation

### 1. Backend Setup (Python 3.12)

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\venv\Scripts\Activate.ps1`
- **Windows (CMD):** `venv\Scripts\activate.bat`
- **macOS / Linux:** `source venv/bin/activate`

Install dependencies:
```bash
python -m pip install -r requirements.txt
```

Create `backend/.env` from `.env.example` and add your Google Gemini API key:
```bash
cp .env.example .env
```
Edit `backend/.env`:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
EMBEDDING_MODEL=gemini-embedding-001
```

Start the Flask backend:
```bash
python app.py
```
The backend API runs at `http://localhost:5000`.

---

### 2. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
npm run dev
```
*(On Windows PowerShell if script execution policy blocks `npm`, run `npm.cmd install` and `npm.cmd run dev`.)*

The frontend runs at `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:5000`.

---

## REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check (DB, ChromaDB vector count, Gemini API key status) |
| `POST` | `/api/documents/upload` | Upload one or multiple PDF/DOCX/TXT documents |
| `GET` | `/api/documents` | List all uploaded documents |
| `GET` | `/api/documents/<document_id>` | Get metadata for a single document |
| `DELETE` | `/api/documents/<document_id>` | Delete document, stored file, and ChromaDB vectors |
| `POST` | `/api/documents/<document_id>/summarize` | Run AI analysis (`summary`, `key_points`, `important_questions`, `mcqs`, `explain_concepts`) |
| `POST` | `/api/documents/compare` | Compare two uploaded documents |
| `POST` | `/api/chat` | Non-streaming RAG question answering |
| `POST` | `/api/chat/stream` | Streaming RAG question answering (SSE) |
| `GET` | `/api/conversations` | List saved conversations |
| `GET` | `/api/conversations/<conversation_id>` | Get conversation with full message history |
| `DELETE` | `/api/conversations/<conversation_id>` | Delete conversation and messages |
| `GET` | `/api/conversations/<conversation_id>/export` | Export conversation (`?format=markdown` or `json`) |
| `GET` / `PUT` | `/api/settings` | Inspect or update runtime RAG parameters |

---

## Running Automated Tests

```bash
cd backend
.\venv\Scripts\python.exe -m pytest -v
```
