import axios from "axios";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

const client = axios.create({
  baseURL: API_BASE,
  timeout: 120000,
});

export function extractErrorMessage(err, fallback = "An unexpected error occurred.") {
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  if (err?.message) {
    return err.message;
  }
  return fallback;
}

export async function getHealth() {
  const { data } = await client.get("/api/health");
  return data;
}

export async function getAuthStatus() {
  const { data } = await client.get("/api/auth/status");
  return data;
}

export async function verifyAndSetApiKey({ api_key, remember = true }) {
  const { data } = await client.post("/api/auth/api-key", { api_key, remember });
  return data;
}

export async function clearApiKey() {
  const { data } = await client.delete("/api/auth/api-key");
  return data;
}

export async function getSettings() {
  const { data } = await client.get("/api/settings");
  return data;
}

export async function updateSettings(payload) {
  const { data } = await client.put("/api/settings", payload);
  return data;
}

export async function getDocuments() {
  const { data } = await client.get("/api/documents");
  return data;
}

export async function getDocument(documentId) {
  const { data } = await client.get(`/api/documents/${documentId}`);
  return data;
}

export async function uploadDocuments(files, onProgress) {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  const { data } = await client.post("/api/documents/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(pct);
      }
    },
  });
  return data;
}

export async function deleteDocument(documentId) {
  const { data } = await client.delete(`/api/documents/${documentId}`);
  return data;
}

export async function analyzeDocument(documentId, { mode = "summary", topic = "", count = 5 } = {}) {
  const { data } = await client.post(`/api/documents/${documentId}/summarize`, {
    mode,
    topic,
    count,
  });
  return data;
}

export async function compareDocuments({ document_id_1, document_id_2, focus = "" }) {
  const { data } = await client.post("/api/documents/compare", {
    document_id_1,
    document_id_2,
    focus,
  });
  return data;
}

export async function getConversations() {
  const { data } = await client.get("/api/conversations");
  return data;
}

export async function getConversation(conversationId) {
  const { data } = await client.get(`/api/conversations/${conversationId}`);
  return data;
}

export async function deleteConversation(conversationId) {
  const { data } = await client.delete(`/api/conversations/${conversationId}`);
  return data;
}

export async function exportConversation(conversationId, format = "markdown") {
  const response = await client.get(`/api/conversations/${conversationId}/export`, {
    params: { format },
    responseType: format === "json" ? "json" : "text",
  });
  return response.data;
}

export async function sendChatMessage(payload) {
  const { data } = await client.post("/api/chat", payload);
  return data;
}

/**
 * Streams a chat response via Server-Sent Events (POST /api/chat/stream).
 */
export async function streamChatMessage(payload, { onMeta, onChunk, onDone, onError, signal } = {}) {
  const response = await fetch(`${API_BASE}/api/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let errMsg = `Request failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errMsg);
  }

  if (!response.body) {
    throw new Error("Streaming response body is unavailable.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const processEventBlock = (block) => {
    const lines = block.split(/\r?\n/);
    let eventName = "message";
    const dataLines = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = { raw: rawData };
    }

    if (eventName === "meta" && onMeta) {
      onMeta(parsed);
    } else if (eventName === "chunk" && onChunk) {
      onChunk(parsed.delta || "");
    } else if (eventName === "done" && onDone) {
      onDone(parsed);
    } else if (eventName === "error") {
      const msg = parsed?.error || "Streaming error occurred.";
      if (onError) onError(new Error(msg));
      else throw new Error(msg);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || "";

    for (const part of parts) {
      if (part.trim()) {
        processEventBlock(part);
      }
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer);
  }
}
