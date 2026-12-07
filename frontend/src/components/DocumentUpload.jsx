import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
import { extractErrorMessage, uploadDocuments } from "../services/api";

const ACCEPTED_EXTS = [".pdf", ".docx", ".txt"];

export default function DocumentUpload({ isOpen, onClose, onUploaded, maxFileSizeMb = 20 }) {
  const fileInputRef = useRef(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultSummary, setResultSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  if (!isOpen) return null;

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    setErrorMsg(null);
    setResultSummary(null);

    const valid = [];
    const rejected = [];
    for (const f of incoming) {
      const lower = f.name.toLowerCase();
      const hasValidExt = ACCEPTED_EXTS.some((ext) => lower.endsWith(ext));
      if (!hasValidExt) {
        rejected.push(`${f.name} (unsupported type)`);
        continue;
      }
      if (f.size > maxFileSizeMb * 1024 * 1024) {
        rejected.push(`${f.name} (exceeds ${maxFileSizeMb} MB)`);
        continue;
      }
      valid.push(f);
    }

    if (rejected.length > 0) {
      setErrorMsg(`Skipped: ${rejected.join(", ")}`);
    }
    if (valid.length > 0) {
      setSelectedFiles((prev) => {
        const existingNames = new Set(prev.map((p) => `${p.name}:${p.size}`));
        const deduped = valid.filter((v) => !existingNames.has(`${v.name}:${v.size}`));
        return [...prev, ...deduped];
      });
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || isUploading) return;
    setIsUploading(true);
    setProgress(0);
    setErrorMsg(null);
    setResultSummary(null);

    try {
      const res = await uploadDocuments(selectedFiles, (pct) => setProgress(pct));
      setResultSummary(res);
      setSelectedFiles([]);
      if (onUploaded && (res.documents?.length > 0 || res.uploaded_count > 0)) {
        onUploaded(res.documents || []);
      }
    } catch (err) {
      const serverPayload = err?.response?.data;
      if (serverPayload && (serverPayload.duplicates?.length || serverPayload.errors?.length)) {
        setResultSummary(serverPayload);
      } else {
        setErrorMsg(extractErrorMessage(err, "Upload failed."));
      }
    } finally {
      setIsUploading(false);
    }
  };

  const removeQueuedFile = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="animate-zoom-in w-full max-w-xl rounded-3xl border border-line bg-elevated shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Upload Documents</h2>
            <p className="text-xs text-muted">
              Supported: PDF, DOCX, TXT (max {maxFileSizeMb} MB per file)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="rounded-xl p-1.5 text-muted hover:bg-subtle hover:text-ink transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
              isDragging
                ? "border-accent bg-accent-soft/60 scale-[1.01]"
                : "border-line bg-canvas/60 hover:border-accent/55 hover:bg-canvas"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-ink">
              Drag &amp; drop files here, or <span className="text-accent underline">browse</span>
            </p>
            <p className="mt-1 text-xs text-faint">
              Documents are chunked, embedded with Gemini, and indexed into ChromaDB
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="max-h-44 overflow-y-auto space-y-2 rounded-2xl border border-line bg-canvas/70 p-3">
              {selectedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between rounded-xl bg-elevated border border-line/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 text-accent shrink-0" />
                    <span className="truncate font-medium text-ink">{file.name}</span>
                    <span className="font-mono text-[11px] text-faint shrink-0">
                      {formatBytes(file.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => removeQueuedFile(idx)}
                    className="text-muted hover:text-rose-400 ml-2 transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  {progress < 100
                    ? `Uploading files (${progress}%)...`
                    : "Extracting text, generating Gemini embeddings & indexing..."}
                </span>
                <span className="font-mono">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full bg-accent transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resultSummary && (
            <div className="space-y-2 text-xs">
              {resultSummary.documents?.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Indexed <strong>{doc.original_filename}</strong> ({doc.page_count} pages,{" "}
                    {doc.chunk_count} chunks)
                  </span>
                </div>
              ))}
              {resultSummary.duplicates?.map((dup, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-amber-400"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{dup.message}</span>
                </div>
              ))}
              {resultSummary.errors?.map((err, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-400"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>{err.filename}:</strong> {err.error}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-line bg-panel/70 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="rounded-full px-4 py-2 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink transition"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={selectedFiles.length === 0 || isUploading}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:bg-subtle disabled:text-faint transition shadow-sm"
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UploadCloud className="h-3.5 w-3.5" />
            )}
            <span>
              {isUploading
                ? "Processing..."
                : `Upload${selectedFiles.length ? ` (${selectedFiles.length})` : ""}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
