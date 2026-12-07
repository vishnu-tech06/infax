import React, { Suspense, lazy, useEffect, useRef } from "react";
import { AlertCircle } from "lucide-react";
import LoadingIndicator from "./LoadingIndicator";
import WelcomeScreen from "./WelcomeScreen";

const Message = lazy(() => import("./Message"));

export default function ChatWindow({
  messages,
  isStreaming,
  isLoadingHistory,
  chatError,
  documents,
  onSelectPrompt,
  onOpenUpload,
  onOpenTools,
  onRegenerate,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant") return i;
    }
    return -1;
  })();

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
      {isLoadingHistory ? (
        <div className="mx-auto max-w-3xl py-12">
          <LoadingIndicator label="Loading conversation history..." />
        </div>
      ) : messages.length === 0 ? (
        <WelcomeScreen
          documents={documents}
          onSelectPrompt={onSelectPrompt}
          onOpenUpload={onOpenUpload}
          onOpenTools={onOpenTools}
        />
      ) : (
        <div className="mx-auto max-w-3xl space-y-1">
          <Suspense fallback={<LoadingIndicator label="Rendering conversation..." />}>
            {messages.map((msg, idx) => (
              <Message
                key={msg.id || idx}
                message={msg}
                isLastAssistant={idx === lastAssistantIdx}
                isStreaming={isStreaming}
                onRegenerate={onRegenerate}
              />
            ))}
          </Suspense>
          {isStreaming &&
            messages.length > 0 &&
            !messages[messages.length - 1]?.content && (
              <LoadingIndicator label="Retrieving passages & streaming Gemini response..." />
            )}
        </div>
      )}

      {chatError && (
        <div className="animate-fade-slide-up mx-auto mt-3 flex max-w-3xl items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{chatError}</span>
        </div>
      )}

      <div ref={bottomRef} className="h-4" />
    </div>
  );
}
