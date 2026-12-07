import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  RiCheckLine,
  RiFileCopyLine,
  RiRefreshLine,
  RiSparkling2Fill,
  RiUser3Line,
} from "react-icons/ri";
import SourceCitation from "./SourceCitation";

function CodeBlock({ inline, className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const codeText = String(children).replace(/\n$/, "");
  const match = /language-(\w+)/.exec(className || "");

  if (inline) {
    return (
      <code
        className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[13px] font-medium text-accent-ink"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3.5 overflow-hidden rounded-2xl border border-line bg-panel shadow-xs">
      <div className="flex items-center justify-between border-b border-line bg-subtle/60 px-4 py-2 text-xs text-muted">
        <span className="font-mono uppercase tracking-wider text-[11px] font-bold">
          {match ? match[1] : "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-muted hover:bg-elevated hover:text-ink transition"
        >
          {copied ? (
            <RiCheckLine className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <RiFileCopyLine className="h-3.5 w-3.5" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-ink">
        <code className={className} {...props}>
          {codeText}
        </code>
      </pre>
    </div>
  );
}

function formatTimestamp(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function Message({ message, isLastAssistant, isStreaming, onRegenerate }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(message.content || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isUser) {
    return (
      <div className="animate-fade-slide-up flex justify-end gap-3 py-3">
        <div className="max-w-2xl rounded-3xl rounded-tr-md bg-accent px-5 py-3.5 text-white shadow-sm">
          <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-white/80">
            <span className="font-bold">You</span>
            <span className="font-mono text-[10px]">{formatTimestamp(message.timestamp)}</span>
          </div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.content}</p>
        </div>
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-ink shadow-xs">
          <RiUser3Line className="h-4 w-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-slide-up group flex items-start gap-3.5 py-4">
      <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-amber-500 text-white shadow-sm">
        <RiSparkling2Fill className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 metallic-surface rounded-3xl border border-line px-6 py-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-4 text-[11px]">
          <span className="font-display text-xs font-bold text-ink">Infax AI</span>
          <span className="font-mono text-[10px] text-faint">
            {formatTimestamp(message.timestamp)}
          </span>
        </div>

        <div className="markdown-body">
          {message.content ? (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code: CodeBlock,
              }}
            >
              {message.content}
            </ReactMarkdown>
          ) : (
            <span className="text-sm italic text-faint">Thinking...</span>
          )}
          {message.isStreaming && (
            <span className="ml-1 inline-block h-4 w-1.5 align-middle rounded-full bg-accent animate-pulse" />
          )}
        </div>

        {!message.isStreaming && (
          <>
            <SourceCitation sources={message.sources} />
            <div className="mt-3 flex items-center gap-1.5 pt-1 opacity-80 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink transition"
                title="Copy response"
              >
                {copied ? (
                  <>
                    <RiCheckLine className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-emerald-500">Copied</span>
                  </>
                ) : (
                  <>
                    <RiFileCopyLine className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              {isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink disabled:opacity-40 transition"
                  title="Regenerate response"
                >
                  <RiRefreshLine className="h-3.5 w-3.5" />
                  <span>Regenerate</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
