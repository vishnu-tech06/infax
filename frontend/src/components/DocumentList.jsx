import React from "react";
import {
  RiCheckboxBlankLine,
  RiCheckboxFill,
  RiDeleteBin6Line,
  RiSparkling2Line,
} from "react-icons/ri";
import { FaFileAlt, FaFilePdf, FaFileWord } from "react-icons/fa";

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const BADGE_STYLES = {
  pdf: "bg-orange-soft text-orange-vivid border-orange-vivid/25",
  docx: "bg-accent-soft text-accent-ink border-accent/25",
  txt: "bg-emerald-500/12 text-emerald-600 border-emerald-500/25",
};

export default function DocumentList({
  documents = [],
  selectedIds = [],
  onToggleSelect,
  onDelete,
  onAnalyze,
  deletingId,
}) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-faint">
        No documents uploaded yet.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {documents.map((doc, idx) => {
        const isSelected = selectedIds.includes(doc.id);
        const isReady = doc.processing_status === "completed";
        const badgeStyle = BADGE_STYLES[doc.file_type] || "bg-subtle text-muted border-line";

        return (
          <div
            key={doc.id}
            style={{ animationDelay: `${Math.min(idx * 45, 270)}ms` }}
            className={`animate-fade-slide-up group flex items-start gap-2 rounded-2xl border p-2.5 transition-all duration-150 ${
              isSelected
                ? "border-accent bg-accent-soft/75 shadow-xs"
                : "border-transparent bg-elevated/80 hover:border-line hover:bg-elevated"
            }`}
          >
            <button
              type="button"
              disabled={!isReady}
              onClick={() => onToggleSelect(doc.id)}
              className="mt-0.5 shrink-0 text-faint hover:text-accent disabled:opacity-30 transition"
              title={isSelected ? "Exclude from chat context" : "Include in chat context"}
              aria-label={`${isSelected ? "Deselect" : "Select"} ${doc.original_filename}`}
            >
              {isSelected ? (
                <RiCheckboxFill className="h-4 w-4 text-accent-ink" />
              ) : (
                <RiCheckboxBlankLine className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {doc.file_type === "pdf" ? (
                  <FaFilePdf className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : doc.file_type === "docx" ? (
                  <FaFileWord className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                ) : (
                  <FaFileAlt className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                )}
                <span
                  className="truncate text-xs font-medium text-ink"
                  title={doc.original_filename}
                >
                  {doc.original_filename}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-faint">
                <span className={`rounded-md border px-1.5 py-0.2 font-mono uppercase font-semibold ${badgeStyle}`}>
                  {doc.file_type}
                </span>
                <span>{formatFileSize(doc.file_size)}</span>
                {isReady ? (
                  <span>
                    · {doc.page_count}p · {doc.chunk_count}c
                  </span>
                ) : (
                  <span
                    className={
                      doc.processing_status === "failed" ? "text-rose-400" : "text-amber-400"
                    }
                  >
                    · {doc.processing_status}
                  </span>
                )}
              </div>

              {doc.processing_status === "failed" && doc.error_message && (
                <p className="mt-1 text-[10px] text-rose-400 line-clamp-2">{doc.error_message}</p>
              )}
            </div>

            <div className="flex items-center gap-0.5 opacity-65 group-hover:opacity-100 transition-opacity">
              {isReady && onAnalyze && (
                <button
                  type="button"
                  onClick={() => onAnalyze(doc.id)}
                  className="rounded-lg p-1 text-amber-400/80 hover:bg-subtle hover:text-amber-300 transition"
                  title="Summarize / AI Tools"
                  aria-label={`Analyze ${doc.original_filename}`}
                >
                  <RiSparkling2Line className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                disabled={deletingId === doc.id}
                onClick={() => onDelete(doc)}
                className="rounded-lg p-1 text-rose-400/75 hover:bg-subtle hover:text-rose-400 disabled:opacity-40 transition"
                title="Delete document"
                aria-label={`Delete ${doc.original_filename}`}
              >
                <RiDeleteBin6Line className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
