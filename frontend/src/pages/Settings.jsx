import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Database,
  LogOut,
  RefreshCw,
  Save,
  Sliders,
} from "lucide-react";
import { extractErrorMessage, getHealth, getSettings, updateSettings } from "../services/api";

export default function Settings({ onBack, onSettingsUpdated, maskedKey, onDisconnectKey }) {
  const [form, setForm] = useState({
    top_k: 5,
    min_relevance_score: 0.25,
    temperature: 0.2,
    chunk_size: 1000,
    chunk_overlap: 200,
  });
  const [meta, setMeta] = useState(null);
  const [health, setHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [settingsRes, healthRes] = await Promise.all([getSettings(), getHealth()]);
      setMeta(settingsRes);
      setHealth(healthRes);
      setForm({
        top_k: settingsRes.top_k ?? 5,
        min_relevance_score: settingsRes.min_relevance_score ?? 0.25,
        temperature: settingsRes.temperature ?? 0.2,
        chunk_size: settingsRes.chunk_size ?? 1000,
        chunk_overlap: settingsRes.chunk_overlap ?? 200,
      });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Failed to load settings."));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const updated = await updateSettings({
        top_k: Number(form.top_k),
        min_relevance_score: Number(form.min_relevance_score),
        temperature: Number(form.temperature),
        chunk_size: Number(form.chunk_size),
        chunk_overlap: Number(form.chunk_overlap),
      });
      setMeta(updated);
      if (onSettingsUpdated) onSettingsUpdated(updated);
      setStatusMsg("RAG parameters updated successfully.");
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Failed to update settings."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="atlas-grid-backdrop flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="animate-fade-slide-up mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-line bg-elevated p-2 text-muted hover:text-ink transition shadow-sm"
              title="Back to Chat"
              aria-label="Back to chat"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-ink">
                Settings &amp; System Status
              </h1>
              <p className="text-xs text-muted">
                Configure retrieval parameters and manage your Gemini API connection
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-muted hover:text-ink transition shadow-sm"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* System Health Card */}
        <div className="rounded-2xl border border-line bg-elevated/95 p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Cpu className="h-4 w-4 text-accent" />
              <span>Backend &amp; Gemini Status</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-faint">
              System Telemetry
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-canvas/70 p-4">
              <div className="flex items-center justify-between text-[11px] text-faint">
                <span>API Key Status</span>
                {maskedKey && <span className="font-mono text-[10px]">{maskedKey}</span>}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-sm font-medium">
                <div className="flex items-center gap-2">
                  {health?.api_key_configured ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      <span className="text-emerald-500">Verified &amp; Active</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                      <span className="text-amber-400">Missing Key</span>
                    </>
                  )}
                </div>
                {onDisconnectKey && (
                  <button
                    type="button"
                    onClick={onDisconnectKey}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] text-muted hover:border-rose-500/50 hover:text-rose-400 transition"
                    title="Disconnect and enter a different API key"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Change Key</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-canvas/70 p-4">
              <div className="text-[11px] text-faint">Vector Storage (ChromaDB)</div>
              <div className="mt-1.5 flex items-center gap-2 text-sm font-medium text-ink">
                <Database className="h-4 w-4 text-accent" />
                <span>
                  {health ? `${health.indexed_chunks} indexed chunks` : "Checking..."}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-canvas/70 p-4">
              <div className="text-[11px] text-faint">Generation Model</div>
              <div className="mt-1.5 font-mono text-xs font-medium text-accent-ink">
                {meta?.gemini_model || health?.gemini_model || "gemini-3.5-flash-lite"}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-canvas/70 p-4">
              <div className="text-[11px] text-faint">Embedding Model</div>
              <div className="mt-1.5 font-mono text-xs font-medium text-accent-ink">
                {meta?.embedding_model || health?.embedding_model || "gemini-embedding-001"}
              </div>
            </div>
          </div>
        </div>

        {/* RAG Parameters Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-line bg-elevated/95 p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Sliders className="h-4 w-4 text-orange-vivid" />
              <span>Retrieval &amp; Chunking Configuration</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-faint">
              Retrieval Parameters
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Top-K Retrieved Chunks ({form.top_k})
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.top_k}
                onChange={(e) => setForm((p) => ({ ...p, top_k: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-faint">
                Number of top matching chunks passed to Gemini (1–20).
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Min Relevance Score ({form.min_relevance_score})
              </label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={form.min_relevance_score}
                onChange={(e) =>
                  setForm((p) => ({ ...p, min_relevance_score: e.target.value }))
                }
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-faint">
                Chunks below this cosine similarity score are filtered out (0.0–1.0).
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Temperature ({form.temperature})
              </label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={form.temperature}
                onChange={(e) => setForm((p) => ({ ...p, temperature: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-faint">
                Lower values keep answers deterministic and strictly grounded.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Chunk Size / Overlap (chars)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={200}
                  max={4000}
                  value={form.chunk_size}
                  onChange={(e) => setForm((p) => ({ ...p, chunk_size: e.target.value }))}
                  className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  title="Chunk size"
                />
                <input
                  type="number"
                  min={0}
                  max={2000}
                  value={form.chunk_overlap}
                  onChange={(e) => setForm((p) => ({ ...p, chunk_overlap: e.target.value }))}
                  className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  title="Chunk overlap"
                />
              </div>
              <p className="mt-1 text-[11px] text-faint">
                Applies to newly uploaded documents (default 1000 / 200).
              </p>
            </div>
          </div>

          {statusMsg && (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-500">
              {statusMsg}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 transition shadow-sm"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isSaving ? "Saving..." : "Save Configuration"}</span>
            </button>
          </div>
        </form>

        <footer className="pb-4 flex items-center justify-center gap-2 font-mono text-[11px] text-faint">
          <span>© 2026 Vishnu · Infax AI</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/vishnu-tech06/infax"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-ink hover:underline"
          >
            github.com/vishnu-tech06/infax
          </a>
        </footer>
      </div>
    </div>
  );
}
