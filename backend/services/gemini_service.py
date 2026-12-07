import time
from typing import Iterator
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from utils.helpers import sanitize_error_text


class GeminiServiceError(Exception):
    """Base error for Gemini API failures."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GeminiConfigurationError(GeminiServiceError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""

    def __init__(self, message: str = "GEMINI_API_KEY is not configured on the server."):
        super().__init__(message, status_code=503)


class GeminiRateLimitError(GeminiServiceError):
    """Raised when Gemini API returns rate-limit / quota exceeded."""

    def __init__(self, message: str = "Gemini API rate limit exceeded. Please try again shortly."):
        super().__init__(message, status_code=429)


class GeminiService:
    """Wrapper around the official google-genai SDK for generation and embeddings."""

    EMBED_BATCH_SIZE = 50
    MAX_RETRIES = 2
    FALLBACK_GENERATION_MODELS = [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-2.5-flash",
    ]
    FALLBACK_EMBEDDING_MODELS = [
        "gemini-embedding-001",
        "gemini-embedding-2",
    ]

    def __init__(
        self,
        api_key: str,
        model_name: str = "gemini-3.5-flash-lite",
        embedding_model_name: str = "gemini-embedding-001",
    ):
        self.api_key = (api_key or "").strip()
        self.model_name = model_name
        self.embedding_model_name = embedding_model_name
        self._client: genai.Client | None = None
        self._verified: bool = False
        self._verification_checked: bool = False
        self._last_verification_message: str = ""

    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key != "your_api_key")

    def is_verified(self) -> bool:
        return self.is_configured() and self._verified

    def set_api_key(self, api_key: str, verified: bool = False, message: str = "") -> None:
        self.api_key = (api_key or "").strip()
        self._client = None
        self._verified = bool(verified and self.is_configured())
        self._verification_checked = bool(verified)
        self._last_verification_message = message

    def clear_api_key(self) -> None:
        self.api_key = ""
        self._client = None
        self._verified = False
        self._verification_checked = True
        self._last_verification_message = "API key cleared."

    def get_masked_key(self) -> str | None:
        if not self.is_configured():
            return None
        if len(self.api_key) <= 8:
            return "****"
        return f"{self.api_key[:4]}...{self.api_key[-4:]}"

    def _get_client(self) -> genai.Client:
        if not self.is_configured():
            raise GeminiConfigurationError(
                "GEMINI_API_KEY is not configured. Set a valid key in backend/.env and restart the backend."
            )
        if self._client is None:
            self._client = genai.Client(api_key=self.api_key)
        return self._client

    def _handle_api_error(self, exc: Exception) -> GeminiServiceError:
        raw_msg = sanitize_error_text(str(exc), [self.api_key])
        lower = raw_msg.lower()

        if isinstance(exc, genai_errors.APIError):
            code = getattr(exc, "code", None)
            if code == 429 or "resource_exhausted" in lower or "quota" in lower or "rate limit" in lower:
                return GeminiRateLimitError(
                    "Gemini API rate limit or quota exceeded. Please wait a moment and try again."
                )
            if (
                code in (401, 403)
                or "api key not valid" in lower
                or "api_key_invalid" in lower
                or ("api key" in lower and "invalid" in lower)
                or "permission" in lower
            ):
                self._verified = False
                return GeminiConfigurationError(
                    "Invalid or unauthorized Google Gemini API key. Please enter a valid key."
                )
            if code == 404 or "not found" in lower:
                return GeminiServiceError(
                    f"Configured Gemini model was not found: {raw_msg}",
                    status_code=502,
                )
            return GeminiServiceError(f"Gemini API request failed: {raw_msg}", status_code=502)

        if "429" in lower or "quota" in lower or "rate limit" in lower:
            return GeminiRateLimitError()
        return GeminiServiceError(f"Gemini communication error: {raw_msg}", status_code=502)

    def generate_text(
        self,
        prompt: str,
        system_instruction: str | None = None,
        temperature: float = 0.2,
        history: list[dict[str, str]] | None = None,
    ) -> str:
        client = self._get_client()
        contents = self._build_contents(prompt, history)
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
        )

        last_err: Exception | None = None
        for attempt in range(self.MAX_RETRIES + 1):
            try:
                response = client.models.generate_content(
                    model=self.model_name,
                    contents=contents,
                    config=config,
                )
                text = getattr(response, "text", None)
                if text is not None:
                    return text
                return self._extract_text_from_candidates(response)
            except Exception as exc:
                mapped = self._handle_api_error(exc)
                last_err = mapped
                if isinstance(mapped, GeminiRateLimitError) and attempt < self.MAX_RETRIES:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                raise mapped from exc
        raise last_err or GeminiServiceError("Unknown Gemini error.")

    def generate_text_stream(
        self,
        prompt: str,
        system_instruction: str | None = None,
        temperature: float = 0.2,
        history: list[dict[str, str]] | None = None,
    ) -> Iterator[str]:
        client = self._get_client()
        contents = self._build_contents(prompt, history)
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
        )

        try:
            stream = client.models.generate_content_stream(
                model=self.model_name,
                contents=contents,
                config=config,
            )
            for chunk in stream:
                chunk_text = getattr(chunk, "text", None)
                if chunk_text:
                    yield chunk_text
        except Exception as exc:
            raise self._handle_api_error(exc) from exc

    def embed_texts(
        self,
        texts: list[str],
        task_type: str = "RETRIEVAL_DOCUMENT",
    ) -> list[list[float]]:
        if not texts:
            return []
        client = self._get_client()
        all_embeddings: list[list[float]] = []

        for i in range(0, len(texts), self.EMBED_BATCH_SIZE):
            batch = texts[i : i + self.EMBED_BATCH_SIZE]
            last_err: Exception | None = None
            for attempt in range(self.MAX_RETRIES + 1):
                try:
                    result = client.models.embed_content(
                        model=self.embedding_model_name,
                        contents=batch,
                        config=types.EmbedContentConfig(task_type=task_type),
                    )
                    embeddings = getattr(result, "embeddings", None) or []
                    for emb in embeddings:
                        values = list(getattr(emb, "values", []) or [])
                        all_embeddings.append(values)
                    last_err = None
                    break
                except Exception as exc:
                    mapped = self._handle_api_error(exc)
                    last_err = mapped
                    if isinstance(mapped, GeminiRateLimitError) and attempt < self.MAX_RETRIES:
                        time.sleep(1.5 * (attempt + 1))
                        continue
                    raise mapped from exc
            if last_err is not None:
                raise last_err

        if len(all_embeddings) != len(texts):
            raise GeminiServiceError(
                f"Embedding count mismatch: expected {len(texts)}, got {len(all_embeddings)}.",
                status_code=502,
            )
        return all_embeddings

    def embed_query(self, query: str) -> list[float]:
        vectors = self.embed_texts([query], task_type="RETRIEVAL_QUERY")
        if not vectors or not vectors[0]:
            raise GeminiServiceError("Failed to generate embedding for query.", status_code=502)
        return vectors[0]

    def _resolve_available_model(
        self,
        client: genai.Client,
        preferred: str,
        fallbacks: list[str],
    ) -> str:
        candidates = [preferred] + [m for m in fallbacks if m != preferred]
        last_not_found_exc: Exception | None = None

        for candidate in candidates:
            try:
                client.models.get(model=candidate)
                return candidate
            except Exception as exc:
                mapped = self._handle_api_error(exc)
                if mapped.status_code == 502 and (
                    "not found" in mapped.message.lower()
                    or "no longer available" in mapped.message.lower()
                ):
                    last_not_found_exc = exc
                    continue
                raise

        if last_not_found_exc is not None:
            raise last_not_found_exc
        return preferred

    def verify_connectivity(self) -> dict[str, str | bool]:
        self._verification_checked = True
        if not self.is_configured():
            self._verified = False
            self._last_verification_message = "GEMINI_API_KEY is not configured."
            return {
                "configured": False,
                "reachable": False,
                "generation_model": self.model_name,
                "embedding_model": self.embedding_model_name,
                "message": self._last_verification_message,
            }
        client = self._get_client()
        try:
            resolved_gen = self._resolve_available_model(
                client,
                self.model_name,
                self.FALLBACK_GENERATION_MODELS,
            )
            resolved_emb = self._resolve_available_model(
                client,
                self.embedding_model_name,
                self.FALLBACK_EMBEDDING_MODELS,
            )
            self.model_name = resolved_gen
            self.embedding_model_name = resolved_emb
            self._verified = True
            self._last_verification_message = "Connected to Google Gemini API."
            return {
                "configured": True,
                "reachable": True,
                "generation_model": resolved_gen,
                "embedding_model": resolved_emb,
                "message": self._last_verification_message,
            }
        except Exception as exc:
            mapped = self._handle_api_error(exc)
            self._verified = False
            self._last_verification_message = mapped.message
            return {
                "configured": True,
                "reachable": False,
                "generation_model": self.model_name,
                "embedding_model": self.embedding_model_name,
                "message": mapped.message,
                "status_code": mapped.status_code,
            }

    @staticmethod
    def _build_contents(
        prompt: str,
        history: list[dict[str, str]] | None = None,
    ) -> list[types.Content]:
        contents: list[types.Content] = []
        for msg in history or []:
            role = "model" if msg.get("role") == "assistant" else "user"
            text = (msg.get("content") or "").strip()
            if text:
                contents.append(types.Content(role=role, parts=[types.Part.from_text(text=text)]))
        contents.append(types.Content(role="user", parts=[types.Part.from_text(text=prompt)]))
        return contents

    @staticmethod
    def _extract_text_from_candidates(response) -> str:
        candidates = getattr(response, "candidates", None) or []
        parts_text: list[str] = []
        for cand in candidates:
            content = getattr(cand, "content", None)
            if not content:
                continue
            for part in getattr(content, "parts", None) or []:
                text = getattr(part, "text", None)
                if text:
                    parts_text.append(text)
        return "".join(parts_text)
