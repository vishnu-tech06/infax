import { useCallback, useRef, useState } from "react";
import {
  deleteConversation,
  exportConversation,
  extractErrorMessage,
  getConversation,
  getConversations,
  streamChatMessage,
} from "../services/api";

export function useChat({ selectedDocumentIds, ragSettings, onUnauthorizedOrMissingKey }) {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeTitle, setActiveTitle] = useState("New Conversation");
  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [chatError, setChatError] = useState(null);
  const abortRef = useRef(null);

  const refreshConversations = useCallback(async () => {
    try {
      const res = await getConversations();
      setConversations(res.conversations || []);
    } catch (err) {
      console.error("Failed loading conversations:", err);
    }
  }, []);

  const loadConversation = useCallback(async (conversationId) => {
    if (!conversationId) return;
    setIsLoadingHistory(true);
    setChatError(null);
    try {
      const res = await getConversation(conversationId);
      const conv = res.conversation;
      setActiveConversationId(conv.id);
      setActiveTitle(conv.title || "Conversation");
      setMessages(conv.messages || []);
      return conv;
    } catch (err) {
      setChatError(extractErrorMessage(err, "Failed to load conversation."));
      return null;
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const startNewChat = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setActiveConversationId(null);
    setActiveTitle("New Conversation");
    setMessages([]);
    setChatError(null);
    setIsStreaming(false);
  }, []);

  const removeConversation = useCallback(
    async (conversationId) => {
      try {
        await deleteConversation(conversationId);
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
        if (activeConversationId === conversationId) {
          startNewChat();
        }
      } catch (err) {
        setChatError(extractErrorMessage(err, "Failed to delete conversation."));
      }
    },
    [activeConversationId, startNewChat]
  );

  const downloadConversationExport = useCallback(
    async (conversationId, format = "markdown") => {
      const targetId = conversationId || activeConversationId;
      if (!targetId) return;
      try {
        const content = await exportConversation(targetId, format);
        const blobContent =
          format === "json" ? JSON.stringify(content, null, 2) : String(content);
        const mime = format === "json" ? "application/json" : "text/markdown";
        const ext = format === "json" ? "json" : "md";
        const blob = new Blob([blobContent], { type: mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `chat-${targetId.slice(0, 8)}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        setChatError(extractErrorMessage(err, "Failed to export conversation."));
      }
    },
    [activeConversationId]
  );

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const sendMessage = useCallback(
    async (questionText, { regenerate = false } = {}) => {
      const trimmed = (questionText || "").trim();
      if (!trimmed || isStreaming) return;

      setChatError(null);
      setIsStreaming(true);

      const tempUserId = `temp-user-${Date.now()}`;
      const tempAssistantId = `temp-assistant-${Date.now()}`;
      const nowIso = new Date().toISOString();

      setMessages((prev) => {
        let base = [...prev];
        if (regenerate && base.length > 0 && base[base.length - 1].role === "assistant") {
          base = base.slice(0, -1);
        }
        if (!regenerate) {
          base.push({
            id: tempUserId,
            role: "user",
            content: trimmed,
            timestamp: nowIso,
            sources: [],
          });
        }
        base.push({
          id: tempAssistantId,
          role: "assistant",
          content: "",
          timestamp: nowIso,
          sources: [],
          isStreaming: true,
        });
        return base;
      });

      const controller = new AbortController();
      abortRef.current = controller;

      let resolvedConvId = activeConversationId;

      try {
        await streamChatMessage(
          {
            question: trimmed,
            conversation_id: activeConversationId,
            document_ids: selectedDocumentIds,
            top_k: ragSettings?.top_k,
            min_score: ragSettings?.min_relevance_score,
            temperature: ragSettings?.temperature,
            regenerate,
          },
          {
            signal: controller.signal,
            onMeta: (meta) => {
              if (meta.conversation_id) {
                resolvedConvId = meta.conversation_id;
                setActiveConversationId(meta.conversation_id);
              }
              if (meta.conversation_title) {
                setActiveTitle(meta.conversation_title);
              }
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id === tempUserId && meta.user_message) {
                    return meta.user_message;
                  }
                  if (m.id === tempAssistantId) {
                    return { ...m, sources: meta.sources || [] };
                  }
                  return m;
                })
              );
            },
            onChunk: (delta) => {
              if (!delta) return;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? { ...m, content: (m.content || "") + delta }
                    : m
                )
              );
            },
            onDone: (donePayload) => {
              const savedAssistant = donePayload?.assistant_message;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? savedAssistant
                      ? { ...savedAssistant, isStreaming: false }
                      : { ...m, isStreaming: false }
                    : m
                )
              );
              if (donePayload?.conversation?.id || resolvedConvId) {
                refreshConversations();
              }
            },
            onError: (err) => {
              throw err;
            },
          }
        );
      } catch (err) {
        if (err.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, isStreaming: false } : m
            )
          );
        } else {
          const message = extractErrorMessage(err, "Failed to get response from Gemini.");
          setChatError(message);
          if (message.toLowerCase().includes("api_key") && onUnauthorizedOrMissingKey) {
            onUnauthorizedOrMissingKey();
          }
          setMessages((prev) =>
            prev.filter((m) => !(m.id === tempAssistantId && !m.content))
              .map((m) =>
                m.id === tempAssistantId ? { ...m, isStreaming: false } : m
              )
          );
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      activeConversationId,
      isStreaming,
      onUnauthorizedOrMissingKey,
      ragSettings,
      refreshConversations,
      selectedDocumentIds,
    ]
  );

  const regenerateLastResponse = useCallback(() => {
    if (isStreaming || messages.length === 0) return;
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMsg) return;
    sendMessage(lastUserMsg.content, { regenerate: true });
  }, [isStreaming, messages, sendMessage]);

  return {
    conversations,
    activeConversationId,
    activeTitle,
    messages,
    isStreaming,
    isLoadingHistory,
    chatError,
    setChatError,
    refreshConversations,
    loadConversation,
    startNewChat,
    removeConversation,
    downloadConversationExport,
    sendMessage,
    stopStreaming,
    regenerateLastResponse,
  };
}
