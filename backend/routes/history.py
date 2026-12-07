from flask import Response, jsonify, request
from database.db import get_session
from database.models import Conversation
from routes import history_bp
from utils.helpers import json_error


@history_bp.route("/api/conversations", methods=["GET"])
def list_conversations():
    with get_session() as session:
        convs = session.query(Conversation).order_by(Conversation.updated_at.desc()).all()
        items = [c.to_dict(include_messages=False) for c in convs]
    return jsonify({"conversations": items, "total": len(items)}), 200


@history_bp.route("/api/conversations/<string:conversation_id>", methods=["GET"])
def get_conversation(conversation_id: str):
    with get_session() as session:
        conv = session.get(Conversation, conversation_id)
        if conv is None:
            return json_error("Conversation not found.", status_code=404, error_code="CONVERSATION_NOT_FOUND")
        data = conv.to_dict(include_messages=True)
    return jsonify({"conversation": data}), 200


@history_bp.route("/api/conversations/<string:conversation_id>", methods=["DELETE"])
def delete_conversation(conversation_id: str):
    with get_session() as session:
        conv = session.get(Conversation, conversation_id)
        if conv is None:
            return json_error("Conversation not found.", status_code=404, error_code="CONVERSATION_NOT_FOUND")
        session.delete(conv)
    return jsonify({"message": "Conversation deleted successfully.", "id": conversation_id}), 200


@history_bp.route("/api/conversations/<string:conversation_id>/export", methods=["GET"])
def export_conversation(conversation_id: str):
    export_format = (request.args.get("format") or "markdown").strip().lower()

    with get_session() as session:
        conv = session.get(Conversation, conversation_id)
        if conv is None:
            return json_error("Conversation not found.", status_code=404, error_code="CONVERSATION_NOT_FOUND")
        data = conv.to_dict(include_messages=True)

    if export_format == "json":
        return jsonify(data), 200

    lines = [
        f"# {data['title']}",
        "",
        f"- **Conversation ID:** `{data['id']}`",
        f"- **Created:** {data['created_at']}",
        f"- **Updated:** {data['updated_at']}",
        "",
        "---",
        "",
    ]

    for msg in data.get("messages", []):
        role_label = "User" if msg["role"] == "user" else "Gemini Assistant"
        lines.append(f"### {role_label} ({msg.get('timestamp', '')})")
        lines.append("")
        lines.append(msg.get("content", ""))
        sources = msg.get("sources") or []
        if sources:
            lines.append("")
            lines.append("**Sources:**")
            for src in sources:
                lines.append(
                    f"- {src.get('document_name', 'Document')} (Page {src.get('page_number', 1)}, Score: {src.get('score', 0):.2f})"
                )
        lines.append("")
        lines.append("---")
        lines.append("")

    markdown_body = "\n".join(lines)
    safe_slug = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in data["title"])[:40] or "conversation"
    return Response(
        markdown_body,
        mimetype="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_slug}.md"',
        },
    )
