import React from "react";
import {
  RiAlertLine,
  RiDownload2Line,
  RiFileTextLine,
  RiMenu3Line,
  RiSparkling2Fill,
  RiUploadCloud2Line,
} from "react-icons/ri";
import ChatInput from "../components/ChatInput";
import ChatWindow from "../components/ChatWindow";

export default function Home({
  onOpenMobileSidebar,
  activeTitle,
  activeConversationId,
  messages,
  isStreaming,
  isLoadingHistory,
  chatError,
  documents,
  selectedDocIds,
  onSendMessage,
  onStopStreaming,
  onRegenerate,
  onOpenUpload,
  onOpenTools,
  onExportChat,
  health,
  onOpenSettings,
}) {
  const readyDocCount = documents.filter((d) => d.processing_status === "completed").length;
  const hasMessages = messages && messages.length > 0;

  return (
    <div className="atlas-grid-backdrop relative flex flex-1 flex-col min-w-0 h-full">
      {/* Sleek Floating Top Controls (no heavy horizontal strip) */}
      <header className="pointer-events-none flex items-center justify-between gap-3 px-4 pt-3.5 pb-1 sm:px-6 z-20">
        <div className="pointer-events-auto flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-elevated/90 text-ink backdrop-blur-md hover:border-accent hover:text-accent-ink md:hidden transition shadow-sm"
            title="Open sidebar"
            aria-label="Open navigation sidebar"
          >
            <RiMenu3Line className="h-4 w-4" />
          </button>

          {hasMessages && (
            <div className="animate-fade-slide-up flex items-center gap-2.5 rounded-full border border-line bg-elevated/85 px-4 py-1.5 backdrop-blur-md shadow-sm min-w-0 max-w-[60vw] sm:max-w-md">
              <RiFileTextLine className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <p className="truncate text-xs font-semibold text-ink">{activeTitle}</p>
              <span className="hidden sm:inline-flex items-center rounded-full bg-subtle px-2 py-0.5 font-mono text-[10px] font-medium text-muted shrink-0">
                {selectedDocIds.length > 0
                  ? `${selectedDocIds.length} selected`
                  : `${readyDocCount} docs`}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTools("summary")}
            disabled={readyDocCount === 0}
            className="group inline-flex items-center gap-2 rounded-full border border-line bg-elevated/90 px-4 py-2 text-xs font-semibold text-ink backdrop-blur-md hover:border-violet-500/60 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-40 disabled:hover:scale-100 transition-all shadow-sm"
            title="Summarize, MCQs, Key Points, Compare Documents"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-violet-600 text-white transition-transform group-hover:rotate-12">
              <RiSparkling2Fill className="h-3 w-3" />
            </span>
            <span className="hidden sm:inline">AI Studio</span>
          </button>

          {activeConversationId && (
            <button
              type="button"
              onClick={() => onExportChat(activeConversationId, "markdown")}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated/90 px-3.5 py-2 text-xs font-semibold text-ink backdrop-blur-md hover:border-emerald-500/60 hover:scale-[1.03] active:scale-[0.97] transition-all shadow-sm"
              title="Export conversation as Markdown"
              aria-label="Export conversation"
            >
              <RiDownload2Line className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm hover:scale-105 transition sm:hidden"
            aria-label="Upload documents"
            title="Upload documents"
          >
            <RiUploadCloud2Line className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* API Key warning banner if unconfigured */}
      {health && health.api_key_configured === false && (
        <div className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs text-ink sm:mx-6">
          <div className="flex items-center gap-2">
            <RiAlertLine className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>GEMINI_API_KEY</strong> is not configured. Please update your key in Settings.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold text-black hover:opacity-90"
          >
            Status
          </button>
        </div>
      )}

      <ChatWindow
        messages={messages}
        isStreaming={isStreaming}
        isLoadingHistory={isLoadingHistory}
        chatError={chatError}
        documents={documents}
        onSelectPrompt={(p) => onSendMessage(p)}
        onOpenUpload={onOpenUpload}
        onOpenTools={onOpenTools}
        onRegenerate={onRegenerate}
      />

      <ChatInput
        onSend={onSendMessage}
        onStop={onStopStreaming}
        isStreaming={isStreaming}
        disabled={false}
        selectedDocCount={selectedDocIds.length}
        totalDocCount={readyDocCount}
        onOpenUpload={onOpenUpload}
      />
    </div>
  );
}
