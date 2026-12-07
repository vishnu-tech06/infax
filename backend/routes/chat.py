import json
import logging
from flask import Response, current_app, jsonify, request, stream_with_context
from database.db import get_session
from database.models import Conversation, Document, Message
from routes import chat_bp
from services.gemini_service import GeminiServiceError
from services.vector_store import VectorStoreError
from utils.helpers import json_error, sanitize_error_text, utc_now

logger = logging.getLogger("rag_chatbot")


def _parse_chat_payload(payload: dict, config: dict) -> tuple[dict, str | None]:
    question = (payload.get("question") or "").strip()
    if not question:
        return {}, "Question cannot be empty."
    if len(question) > 8000:
        return {}, "Question exceeds maximum length of 8000 characters."

    raw_doc_ids = payload.get("document_ids")
    doc_ids: list[str] = []
    if isinstance(raw_doc_ids, list):
        doc_ids = [str(d).strip() for d in raw_doc_ids if str(d).strip()]

    try:
        top_k = max(1, min(20, int(payload.get("top_k", config["TOP_K"]))))
    except (TypeError, ValueError):
        top_k = config["TOP_K"]

    try:
        min_score = max(0.0, min(1.0, float(payload.get("min_score", config["MIN_RELEVANCE_SCORE"]))))
    except (TypeError, ValueError):
        min_score = config["MIN_RELEVANCE_SCORE"]

    try:
        temperature = max(0.0, min(1.0, float(payload.get("temperature", config["TEMPERATURE"]))))
    except (TypeError, ValueError):
        temperature = config["TEMPERATURE"]

    return {
        "question": question,
        "conversation_id": (payload.get("conversation_id") or "").strip() or None,
        "document_ids": doc_ids,
        "top_k": top_k,
        "min_score": min_score,
        "temperature": temperature,
        "regenerate": bool(payload.get("regenerate", False)),
    }, None


def _build_title(question: str) -> str:
    clean = " ".join(question.split())
    return clean[:57] + "..." if len(clean) > 60 else clean


def _prepare_conversation_and_history(
    session,
    conversation_id: str | None,
    question: str,
    doc_ids: list[str],
    regenerate: bool,
    max_history: int,
) -> tuple[Conversation, Message | None, list[dict[str, str]], str | None]:
    # Validate requested document IDs exist
    if doc_ids:
        existing_docs = session.query(Document.id).filter(Document.id.in_(doc_ids)).all()
        valid_ids = {row[0] for row in existing_docs}
        missing = [d for d in doc_ids if d not in valid_ids]
        if missing:
            return None, None, [], f"Selected document(s) not found: {', '.join(missing)}"  # type: ignore[return-value]

    if conversation_id:
        conv = session.get(Conversation, conversation_id)
        if conv is None:
            return None, None, [], "Conversation not found."  # type: ignore[return-value]
        if doc_ids:
            conv.document_ids = doc_ids
    else:
        conv = Conversation(title=_build_title(question))
        conv.document_ids = doc_ids
        session.add(conv)
        session.flush()

    existing_messages = list(conv.messages or [])

    if regenerate and existing_messages and existing_messages[-1].role == "assistant":
        session.delete(existing_messages[-1])
        session.flush()
        existing_messages = existing_messages[:-1]

    # Build recent history before appending the new user turn
    history_slice = existing_messages[-max_history:] if max_history > 0 else []
    history = [{"role": m.role, "content": m.content} for m in history_slice]

    user_msg: Message | None = None
    if regenerate and existing_messages and existing_messages[-1].role == "user":
        user_msg = existing_messages[-1]
        # Exclude the current user message from history since it is sent as the current prompt
        if history and history[-1]["role"] == "user" and history[-1]["content"] == user_msg.content:
            history = history[:-1]
    else:
        user_msg = Message(
            conversation_id=conv.id,
            role="user",
            content=question,
        )
        session.add(user_msg)
        session.flush()

    conv.updated_at = utc_now()
    return conv, user_msg, history, None


@chat_bp.route("/api/chat", methods=["POST"])
def chat():
    payload = request.get_json(silent=True) or {}
    config = current_app.config
    params, err = _parse_chat_payload(payload, config)
    if err:
        return json_error(err, status_code=400)

    services = current_app.extensions["rag_services"]

    with get_session() as session:
        conv, user_msg, history, prep_err = _prepare_conversation_and_history(
            session=session,
            conversation_id=params["conversation_id"],
            question=params["question"],
            doc_ids=params["document_ids"],
            regenerate=params["regenerate"],
            max_history=config["MAX_HISTORY_MESSAGES"],
        )
        if prep_err:
            code = 404 if "not found" in prep_err.lower() else 400
            return json_error(prep_err, status_code=code)

        conv_id = conv.id
        scoped_doc_ids = params["document_ids"] or conv.document_ids
        user_msg_dict = user_msg.to_dict() if user_msg else None

    try:
        rag_result = services["rag_pipeline"].answer_question(
            question=params["question"],
            history=history,
            document_ids=scoped_doc_ids or None,
            top_k=params["top_k"],
            min_score=params["min_score"],
            temperature=params["temperature"],
        )
    except (GeminiServiceError, VectorStoreError) as exc:
        status = getattr(exc, "status_code", 500)
        return json_error(str(exc), status_code=status)
    except Exception as exc:
        safe_msg = sanitize_error_text(str(exc), [config.get("GEMINI_API_KEY", "")])
        logger.exception("Chat endpoint failed: %s", safe_msg)
        return json_error("Failed to generate response.", status_code=500)

    with get_session() as session:
        conv_obj = session.get(Conversation, conv_id)
        assistant_msg = Message(
            conversation_id=conv_id,
            role="assistant",
            content=rag_result["answer"],
            source_metadata=json.dumps(rag_result["sources"]),
        )
        session.add(assistant_msg)
        if conv_obj is not None:
            conv_obj.updated_at = utc_now()
        session.flush()
        assistant_dict = assistant_msg.to_dict()
        conv_dict = conv_obj.to_dict(include_messages=False) if conv_obj else {"id": conv_id}

    return jsonify(
        {
            "conversation": conv_dict,
            "user_message": user_msg_dict,
            "assistant_message": assistant_dict,
            "sources": rag_result["sources"],
            "retrieved_count": rag_result["retrieved_count"],
        }
    ), 200


@chat_bp.route("/api/chat/stream", methods=["POST"])
def chat_stream():
    payload = request.get_json(silent=True) or {}
    config = current_app.config
    params, err = _parse_chat_payload(payload, config)
    if err:
        return json_error(err, status_code=400)

    services = current_app.extensions["rag_services"]

    with get_session() as session:
        conv, user_msg, history, prep_err = _prepare_conversation_and_history(
            session=session,
            conversation_id=params["conversation_id"],
            question=params["question"],
            doc_ids=params["document_ids"],
            regenerate=params["regenerate"],
            max_history=config["MAX_HISTORY_MESSAGES"],
        )
        if prep_err:
            code = 404 if "not found" in prep_err.lower() else 400
            return json_error(prep_err, status_code=code)

        conv_id = conv.id
        conv_title = conv.title
        scoped_doc_ids = params["document_ids"] or conv.document_ids
        user_msg_dict = user_msg.to_dict() if user_msg else None

    def _sse(event: str, data: dict) -> str:
        return f"event: {event}\ndata: {json.dumps(data)}\n\n"

    def _generate():
        try:
            token_stream, sources = services["rag_pipeline"].stream_answer(
                question=params["question"],
                history=history,
                document_ids=scoped_doc_ids or None,
                top_k=params["top_k"],
                min_score=params["min_score"],
                temperature=params["temperature"],
            )
            yield _sse(
                "meta",
                {
                    "conversation_id": conv_id,
                    "conversation_title": conv_title,
                    "user_message": user_msg_dict,
                    "sources": sources,
                },
            )

            full_parts: list[str] = []
            for delta in token_stream:
                full_parts.append(delta)
                yield _sse("chunk", {"delta": delta})

            final_text = "".join(full_parts).strip()
            if not final_text:
                final_text = services["rag_pipeline"].NO_CONTEXT_MESSAGE

            with get_session() as session:
                conv_obj = session.get(Conversation, conv_id)
                assistant_msg = Message(
                    conversation_id=conv_id,
                    role="assistant",
                    content=final_text,
                    source_metadata=json.dumps(sources),
                )
                session.add(assistant_msg)
                if conv_obj is not None:
                    conv_obj.updated_at = utc_now()
                session.flush()
                assistant_dict = assistant_msg.to_dict()
                conv_dict = conv_obj.to_dict(include_messages=False) if conv_obj else {"id": conv_id}

            yield _sse(
                "done",
                {
                    "assistant_message": assistant_dict,
                    "conversation": conv_dict,
                    "sources": sources,
                },
            )

        except (GeminiServiceError, VectorStoreError) as exc:
            yield _sse("error", {"error": str(exc), "status_code": getattr(exc, "status_code", 502)})
        except Exception as exc:
            safe_msg = sanitize_error_text(str(exc), [config.get("GEMINI_API_KEY", "")])
            logger.exception("Streaming chat failed: %s", safe_msg)
            yield _sse("error", {"error": "Streaming response failed.", "status_code": 500})

    return Response(
        stream_with_context(_generate()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@chat_bp.route("/api/settings", methods=["GET", "PUT"])
def settings():
    config = current_app.config
    services = current_app.extensions["rag_services"]

    if request.method == "PUT":
        payload = request.get_json(silent=True) or {}
        if "top_k" in payload:
            try:
                config["TOP_K"] = max(1, min(20, int(payload["top_k"])))
            except (TypeError, ValueError):
                return json_error("top_k must be an integer between 1 and 20.", 400)
        if "min_relevance_score" in payload:
            try:
                config["MIN_RELEVANCE_SCORE"] = max(0.0, min(1.0, float(payload["min_relevance_score"])))
            except (TypeError, ValueError):
                return json_error("min_relevance_score must be a number between 0.0 and 1.0.", 400)
        if "temperature" in payload:
            try:
                config["TEMPERATURE"] = max(0.0, min(1.0, float(payload["temperature"])))
            except (TypeError, ValueError):
                return json_error("temperature must be a number between 0.0 and 1.0.", 400)
        if "chunk_size" in payload:
            try:
                val = int(payload["chunk_size"])
                if not 200 <= val <= 4000:
                    return json_error("chunk_size must be between 200 and 4000.", 400)
                config["CHUNK_SIZE"] = val
            except (TypeError, ValueError):
                return json_error("chunk_size must be an integer.", 400)
        if "chunk_overlap" in payload:
            try:
                val = int(payload["chunk_overlap"])
                if val < 0 or val >= config["CHUNK_SIZE"]:
                    return json_error("chunk_overlap must be >= 0 and less than chunk_size.", 400)
                config["CHUNK_OVERLAP"] = val
            except (TypeError, ValueError):
                return json_error("chunk_overlap must be an integer.", 400)

    return jsonify(
        {
            "gemini_model": config["GEMINI_MODEL"],
            "embedding_model": config["EMBEDDING_MODEL"],
            "api_key_configured": services["gemini_service"].is_configured(),
            "chunk_size": config["CHUNK_SIZE"],
            "chunk_overlap": config["CHUNK_OVERLAP"],
            "top_k": config["TOP_K"],
            "min_relevance_score": config["MIN_RELEVANCE_SCORE"],
            "temperature": config["TEMPERATURE"],
            "max_file_size_mb": round(config["MAX_CONTENT_LENGTH"] / (1024 * 1024), 2),
            "allowed_extensions": sorted(config["ALLOWED_EXTENSIONS"]),
        }
    ), 200
