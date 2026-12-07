import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  Copy,
  FileSearch,
  GitCompare,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { analyzeDocument, compareDocuments, extractErrorMessage } from "../services/api";
import SourceCitation from "./SourceCitation";

const TOOLS = [
  { id: "summary", label: "Summarize", icon: FileSearch },
  { id: "key_points", label: "Key Points", icon: ListChecks },
  { id: "important_questions", label: "Important Qs", icon: HelpCircle },
  { id: "mcqs", label: "Generate MCQs", icon: BookOpenCheck },
  { id: "explain_concepts", label: "Explain Concepts", icon: Lightbulb },
  { id: "compare", label: "Compare 2 Docs", icon: GitCompare },
];

export default function DocumentToolsModal({
  isOpen,
  onClose,
  documents = [],
  initialMode = "summary",
  initialDocumentId = null,
}) {
  const readyDocs = documents.filter((d) => d.processing_status === "completed");
  const [activeTool, setActiveTool] = useState(initialMode || "summary");
  const [docId1, setDocId1] = useState("");
  const [docId2, setDocId2] = useState("");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTool(initialMode || "summary");
    setResult(null);
    setError(null);
    if (initialDocumentId) {
      setDocId1(initialDocumentId);
    } else if (readyDocs.length > 0 && !docId1) {
      setDocId1(readyDocs[0].id);
    }
    if (readyDocs.length > 1 && !docId2) {
      const other = readyDocs.find((d) => d.id !== (initialDocumentId || readyDocs[0].id));
      if (other) setDocId2(other.id);
    }
  }, [isOpen, initialMode, initialDocumentId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const handleRun = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      if (activeTool === "compare") {
        if (!docId1 || !docId2 || docId1 === docId2) {
          setError("Please select two different completed documents to compare.");
          setIsLoading(false);
          return;
        }
        const data = await compareDocuments({
          document_id_1: docId1,
          document_id_2: docId2,
          focus: topic,
        });
        setResult(data);
      } else {
        if (!docId1) {
          setError("Please select a document first.");
          setIsLoading(false);
          return;
        }
        const data = await analyzeDocument(docId1, {
          mode: activeTool,
          topic,
          count,
        });
        setResult(data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to run AI document tool."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result?.content) return;
    navigator.clipboard.writeText(result.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="animate-zoom-in flex max-h-[90vh] w-full max-w-4xl flex-col rounded-3xl border border-line bg-elevated shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft border border-accent/30 text-accent-ink">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">AI Document Studio</h2>
              <p className="text-xs text-muted">
                Summarize, extract key points, generate study quizzes, explain concepts, or compare
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-muted hover:bg-subtle hover:text-ink transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tool selector tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-line bg-panel/70 px-6 py-3">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  setActiveTool(tool.id);
                  setResult(null);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-accent text-white shadow-sm"
                    : "bg-elevated text-muted border border-line hover:text-ink hover:border-accent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="border-b border-line bg-elevated px-6 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted">
                {activeTool === "compare" ? "Document A" : "Target Document"}
              </label>
              <select
                value={docId1}
                onChange={(e) => setDocId1(e.target.value)}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
              >
                <option value="">Select a document...</option>
                {readyDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.original_filename}
                  </option>
                ))}
              </select>
            </div>

            {activeTool === "compare" ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted">
                  Document B
                </label>
                <select
                  value={docId2}
                  onChange={(e) => setDocId2(e.target.value)}
                  className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                >
                  <option value="">Select second document...</option>
                  {readyDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.original_filename}
                    </option>
                  ))}
                </select>
              </div>
            ) : activeTool === "important_questions" || activeTool === "mcqs" ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted">
                  Number of Questions
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value) || 5)}
                  className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted">
                  {activeTool === "explain_concepts" ? "Concept / Topic (optional)" : "Focus (optional)"}
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    activeTool === "explain_concepts"
                      ? "e.g. Transformer attention"
                      : "Optional focus area..."
                  }
                  className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink placeholder-faint focus:border-accent focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleRun}
                disabled={isLoading || readyDocs.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:bg-subtle disabled:text-faint transition shadow-sm"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{isLoading ? "Generating..." : "Run Analysis"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Output */}
        <div className="flex-1 overflow-y-auto bg-canvas/50 p-6">
          {readyDocs.length === 0 && (
            <p className="text-center text-sm text-muted py-8">
              Upload and process at least one document to use AI Document Studio.
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="animate-fade-slide-up rounded-2xl border border-line bg-elevated p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent-ink">
                  {activeTool === "compare"
                    ? `${result.document_1?.name} vs ${result.document_2?.name}`
                    : `${result.document_name} — ${activeTool.replace("_", " ")}`}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-muted hover:bg-subtle hover:text-ink transition"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>
              </div>

              <div className="markdown-body">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.content}</ReactMarkdown>
              </div>

              <SourceCitation sources={result.sources} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
