import React, { useState } from "react";
import {
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiBookOpenLine,
  RiFileTextLine,
} from "react-icons/ri";

export default function SourceCitation({ sources = [] }) {
  const [expandedIdx, setExpandedIdx] = useState(null);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-4 pt-3.5 border-t border-line">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-faint">
        <RiBookOpenLine className="h-3.5 w-3.5 text-accent-ink" />
        <span>Sources ({sources.length})</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {sources.map((src, idx) => {
          const isOpen = expandedIdx === idx;
          const pct = Math.round((src.score || 0) * 100);
          return (
            <button
              key={`${src.document_id}-${src.page_number}-${idx}`}
              type="button"
              onClick={() => setExpandedIdx(isOpen ? null : idx)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all duration-200 ${
                isOpen
                  ? "border-accent bg-accent text-white shadow-xs scale-[1.02]"
                  : "border-line bg-panel text-ink hover:border-accent hover:scale-[1.04] active:scale-[0.97]"
              }`}
              title={src.snippet || "Click to inspect excerpt"}
            >
              <RiFileTextLine className={`h-3.5 w-3.5 shrink-0 ${isOpen ? "text-white" : "text-accent-ink"}`} />
              <span className="truncate max-w-[180px] font-semibold">{src.document_name}</span>
              <span className={`font-mono text-[11px] ${isOpen ? "text-white/80" : "text-muted"}`}>
                p.{src.page_number}
              </span>
              {pct > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isOpen ? "bg-white/20 text-white" : "bg-accent-soft text-accent-ink"
                  }`}
                >
                  {pct}%
                </span>
              )}
              {isOpen ? (
                <RiArrowUpSLine className="h-3.5 w-3.5" />
              ) : (
                <RiArrowDownSLine className="h-3.5 w-3.5 text-faint" />
              )}
            </button>
          );
        })}
      </div>

      {expandedIdx !== null && sources[expandedIdx] && (
        <div className="animate-fade-slide-up mt-3 rounded-2xl border border-line bg-panel p-4 text-xs text-muted leading-relaxed">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-bold text-accent-ink">
              {sources[expandedIdx].document_name} — Page {sources[expandedIdx].page_number}
            </span>
            <span className="font-mono text-faint">
              Match {Math.round((sources[expandedIdx].score || 0) * 100)}%
            </span>
          </div>
          <p className="italic text-ink/90">“{sources[expandedIdx].snippet}”</p>
        </div>
      )}
    </div>
  );
}
