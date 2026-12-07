import logging
import os
from pathlib import Path
from flask import current_app, jsonify, request
from routes import auth_bp
from services.gemini_service import GeminiService
from utils.helpers import add_sensitive_secret, json_error

logger = logging.getLogger("rag_chatbot")


def _update_env_api_key(env_path: Path, api_key: str) -> None:
    """Persist or clear GEMINI_API_KEY in the backend .env file without clobbering other vars."""
    if not env_path.exists():
        env_path.write_text(f"GEMINI_API_KEY={api_key}\n", encoding="utf-8")
        return

    lines = env_path.read_text(encoding="utf-8").splitlines()
    updated_lines: list[str] = []
    replaced = False
    for line in lines:
        if line.strip().startswith("GEMINI_API_KEY="):
            updated_lines.append(f"GEMINI_API_KEY={api_key}")
            replaced = True
        else:
            updated_lines.append(line)

    if not replaced:
        updated_lines.insert(0, f"GEMINI_API_KEY={api_key}")

    env_path.write_text("\n".join(updated_lines) + "\n", encoding="utf-8")


@auth_bp.route("/api/auth/status", methods=["GET"])
def auth_status():
    """Return whether a verified Gemini API key is active (without ever exposing the raw key)."""
    services = current_app.extensions["rag_services"]
    gemini_service = services["gemini_service"]
    is_testing = bool(current_app.config.get("TESTING", False))

    # If a key was pre-loaded from .env and hasn't been live-verified yet, verify once.
    if (
        not is_testing
        and gemini_service.is_configured()
        and not getattr(gemini_service, "_verification_checked", False)
    ):
        gemini_service.verify_connectivity()

    configured = gemini_service.is_configured()
    verified = gemini_service.is_verified() if hasattr(gemini_service, "is_verified") else configured
    masked = gemini_service.get_masked_key() if hasattr(gemini_service, "get_masked_key") else None
    message = getattr(gemini_service, "_last_verification_message", "") or (
        "API key verified." if verified else "Please enter your Google Gemini API key to unlock the application."
    )

    return jsonify(
        {
            "api_key_configured": configured,
            "api_key_verified": verified,
            "masked_key": masked,
            "gemini_model": current_app.config["GEMINI_MODEL"],
            "embedding_model": current_app.config["EMBEDDING_MODEL"],
            "message": message,
        }
    ), 200


@auth_bp.route("/api/auth/api-key", methods=["POST"])
def verify_and_set_api_key():
    """Verify a user-supplied Gemini API key against Google Gemini API and unlock the app if valid."""
    payload = request.get_json(silent=True) or {}
    candidate_key = (payload.get("api_key") or "").strip()
    remember = bool(payload.get("remember", True))

    if not candidate_key or candidate_key == "your_api_key":
        return json_error("Please enter a valid Google Gemini API key.", status_code=400, error_code="MISSING_API_KEY")

    if len(candidate_key) < 15:
        return json_error("API key format appears too short to be valid.", status_code=400, error_code="INVALID_API_KEY")

    services = current_app.extensions["rag_services"]
    active_gemini = services["gemini_service"]

    # Validate candidate key live before mutating active application state
    probe_service = GeminiService(
        api_key=candidate_key,
        model_name=current_app.config["GEMINI_MODEL"],
        embedding_model_name=current_app.config["EMBEDDING_MODEL"],
    )

    # In unit tests, allow a mocked active_gemini.verify_connectivity override if TESTING is True
    if current_app.config.get("TESTING") and type(active_gemini) is not GeminiService:
        verification = active_gemini.verify_connectivity()
    else:
        verification = probe_service.verify_connectivity()

    if not verification.get("reachable"):
        err_msg = str(verification.get("message") or "API key verification failed.")
        raw_status = int(verification.get("status_code") or 401)
        http_status = 401 if raw_status in (401, 403, 503) or "invalid" in err_msg.lower() else raw_status
        return jsonify(
            {
                "verified": False,
                "api_key_configured": active_gemini.is_configured(),
                "error": err_msg,
            }
        ), http_status

    # Verification succeeded — activate key & resolved models across app
    resolved_gen = str(verification.get("generation_model") or current_app.config["GEMINI_MODEL"])
    resolved_emb = str(verification.get("embedding_model") or current_app.config["EMBEDDING_MODEL"])

    add_sensitive_secret(candidate_key)
    current_app.config["GEMINI_API_KEY"] = candidate_key
    current_app.config["GEMINI_MODEL"] = resolved_gen
    current_app.config["EMBEDDING_MODEL"] = resolved_emb
    os.environ["GEMINI_API_KEY"] = candidate_key

    active_gemini.model_name = resolved_gen
    active_gemini.embedding_model_name = resolved_emb
    if hasattr(active_gemini, "set_api_key"):
        active_gemini.set_api_key(
            candidate_key,
            verified=True,
            message=str(verification.get("message") or "Connected to Google Gemini API."),
        )

    if remember and not current_app.config.get("TESTING"):
        env_path = Path(current_app.config.get("ENV_FILE_PATH", Path(__file__).resolve().parent.parent / ".env"))
        try:
            _update_env_api_key(env_path, candidate_key)
        except OSError as exc:
            logger.warning("Could not persist API key to .env: %s", exc)

    logger.info("Gemini API key verified and activated successfully.")
    masked = active_gemini.get_masked_key() if hasattr(active_gemini, "get_masked_key") else None
    return jsonify(
        {
            "verified": True,
            "api_key_configured": True,
            "api_key_verified": True,
            "masked_key": masked,
            "gemini_model": verification.get("generation_model", current_app.config["GEMINI_MODEL"]),
            "embedding_model": verification.get("embedding_model", current_app.config["EMBEDDING_MODEL"]),
            "message": "Gemini API key verified! Application unlocked.",
        }
    ), 200


@auth_bp.route("/api/auth/api-key", methods=["DELETE"])
def clear_api_key():
    """Clear the active Gemini API key and lock the application until a new valid key is entered."""
    services = current_app.extensions["rag_services"]
    active_gemini = services["gemini_service"]

    current_app.config["GEMINI_API_KEY"] = ""
    os.environ.pop("GEMINI_API_KEY", None)

    if hasattr(active_gemini, "clear_api_key"):
        active_gemini.clear_api_key()

    if not current_app.config.get("TESTING"):
        env_path = Path(current_app.config.get("ENV_FILE_PATH", Path(__file__).resolve().parent.parent / ".env"))
        try:
            _update_env_api_key(env_path, "")
        except OSError as exc:
            logger.warning("Could not clear API key in .env: %s", exc)

    logger.info("Gemini API key cleared.")
    return jsonify(
        {
            "verified": False,
            "api_key_configured": False,
            "api_key_verified": False,
            "message": "API key disconnected.",
        }
    ), 200
