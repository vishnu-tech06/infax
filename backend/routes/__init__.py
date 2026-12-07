from flask import Blueprint

auth_bp = Blueprint("auth", __name__)
upload_bp = Blueprint("upload", __name__)
documents_bp = Blueprint("documents", __name__)
chat_bp = Blueprint("chat", __name__)
history_bp = Blueprint("history", __name__)

# Import route handlers so decorators register on blueprints
from routes import auth, chat, documents, history, upload  # noqa: E402, F401
