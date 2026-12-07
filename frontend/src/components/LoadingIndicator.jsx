import React from "react";
import { Sparkles } from "lucide-react";

export default function LoadingIndicator({ label = "Searching documents & crafting answer..." }) {
  return (
    <div className="animate-fade-slide-up flex items-center gap-3 py-3 text-sm text-muted">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-vivid text-white shadow-sm">
        <Sparkles className="h-4 w-4 animate-pulse" />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-ink">{label}</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-bounce [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-orange-vivid animate-bounce [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-bounce" />
          </span>
        </div>
        <div className="h-1.5 w-48 overflow-hidden rounded-full bg-subtle">
          <div className="h-full w-full bg-gradient-to-r from-accent/40 via-orange-vivid to-accent/40 bg-[length:200%_100%] animate-shimmer" />
        </div>
      </div>
    </div>
  );
}
