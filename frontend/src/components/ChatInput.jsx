import React, { useEffect, useRef, useState } from "react";
import {
  RiAttachment2,
  RiLoader4Line,
  RiSendPlane2Fill,
  RiStopCircleLine,
} from "react-icons/ri";

export default function ChatInput({
  onSend,
  onStop,
  isStreaming,
  disabled,
  selectedDocCount,
  totalDocCount,
  onOpenUpload,
}) {
  const [text, setText] = useState("");
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!text.trim() || isStreaming || disabled) return;
    onSend(text.trim());
    setText("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const scopeHint =
    totalDocCount === 0
      ? "Upload a PDF, DOCX, or TXT file to start chatting"
      : selectedDocCount > 0
      ? `Focused on ${selectedDocCount} selected document${selectedDocCount > 1 ? "s" : ""}`
      : `Searching all ${totalDocCount} indexed document${totalDocCount > 1 ? "s" : ""}`;

  return (
    <div className="bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-4 pt-2 sm:px-6">
      <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
        <div className="relative flex items-end gap-2 rounded-[26px] border-2 border-line bg-elevated p-2 shadow-lg shadow-black/[0.04] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 transition-all">
          <button
            type="button"
            onClick={onOpenUpload}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-accent transition"
            title="Upload documents"
            aria-label="Upload documents"
          >
            <RiAttachment2 className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isStreaming}
            aria-label="Ask a question about your documents"
            placeholder={
              totalDocCount === 0
                ? "Upload documents first, then ask anything..."
                : "Ask anything about your documents..."
            }
            className="max-h-[180px] min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[14.5px] text-ink placeholder-faint focus:outline-none disabled:opacity-60"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-orange-vivid px-4 text-xs font-bold text-white hover:opacity-90 transition shadow-sm"
              title="Stop generating"
              aria-label="Stop generating"
            >
              <RiStopCircleLine className="h-4 w-4" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!text.trim() || disabled}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:scale-105 active:scale-95 disabled:from-subtle disabled:to-subtle disabled:text-faint disabled:hover:scale-100 transition-all shadow-sm"
              title="Send message (Enter)"
              aria-label="Send message"
            >
              {disabled ? (
                <RiLoader4Line className="h-4 w-4 animate-spin" />
              ) : (
                <RiSendPlane2Fill className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 text-[11px] font-medium text-faint">
          <span>{scopeHint}</span>
          <span className="inline-flex items-center gap-2">
            <span>© 2026 Vishnu</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/vishnu-tech06/infax"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink/80 hover:text-accent-ink underline underline-offset-2 transition"
              aria-label="Infax AI GitHub repository by Vishnu"
            >
              GitHub
            </a>
          </span>
        </footer>
      </form>
    </div>
  );
}
