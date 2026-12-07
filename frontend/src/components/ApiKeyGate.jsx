import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { extractErrorMessage, verifyAndSetApiKey } from "../services/api";
import InfaxBrandTitle from "./InfaxBrandTitle";
import InteractiveCard from "./InteractiveCard";

export default function ApiKeyGate({ initialStatus, onVerified, theme, onToggleTheme }) {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    initialStatus?.api_key_configured && !initialStatus?.api_key_verified
      ? initialStatus?.message || "Stored API key failed verification. Please enter a valid key."
      : null
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed || isVerifying) return;

    setIsVerifying(true);
    setErrorMsg(null);
    try {
      const res = await verifyAndSetApiKey({ api_key: trimmed, remember });
      if (res?.verified) {
        onVerified(res);
      } else {
        setErrorMsg(res?.error || "API key could not be verified.");
      }
    } catch (err) {
      setErrorMsg(
        extractErrorMessage(
          err,
          "Unable to verify API key with Google Gemini. Please check your key and network connection."
        )
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="atlas-grid-backdrop relative flex min-h-screen w-screen items-center justify-center bg-canvas px-4 py-10 text-ink">
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-elevated text-ink hover:border-accent transition shadow-sm"
          title={theme === "dark" ? "Switch to Crisp White theme" : "Switch to Dark theme"}
          aria-label={theme === "dark" ? "Switch to Crisp White theme" : "Switch to Dark theme"}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      )}

      <InteractiveCard
        maxTilt={2}
        className="animate-scale-in metallic-surface w-full max-w-md rounded-3xl border border-gold/25 p-8 shadow-2xl shadow-black/25 backdrop-blur"
      >
        <div className="mb-5 flex items-center justify-between border-b border-line/80 pb-3 font-mono text-[10px] uppercase tracking-widest text-faint">
          <span className="text-gold font-semibold">Infax AI Access</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-vivid animate-pulse" />
            AUTH GATE
          </span>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-20 w-20 overflow-hidden rounded-2xl border border-gold/35 bg-[#08090C] shadow-lg">
            <img
              src="/infax-hero.jpg"
              alt="Infax AI emblem"
              width="80"
              height="80"
              decoding="async"
              className="animate-image-reveal h-full w-full object-cover"
            />
          </div>
          <InfaxBrandTitle variant="gate" />
          <div className="reveal-mask mt-2.5">
            <p className="animate-text-reveal stagger-1 font-mono text-[11px] font-medium uppercase tracking-widest text-accent-ink">
              Precision RAG Workspace
            </p>
          </div>
          <div className="reveal-mask mt-2.5">
            <p className="animate-text-reveal stagger-2 text-sm text-muted leading-relaxed">
              Enter your Google Gemini API key to verify model access and unlock your workspace.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="gemini-api-key"
              className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-accent" />
                Google Gemini API Key
              </span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-accent-ink hover:underline"
              >
                Get API key
              </a>
            </label>

            <div className="relative">
              <input
                id="gemini-api-key"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                disabled={isVerifying}
                autoFocus
                autoComplete="off"
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-line bg-canvas py-2.5 pl-3.5 pr-10 font-mono text-sm text-ink placeholder-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60 transition"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted hover:text-ink"
                title={showKey ? "Hide API key" : "Show API key"}
                aria-label={showKey ? "Hide API key" : "Show API key"}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-line bg-canvas accent-accent"
            />
            <span>Remember verified key in local backend (.env)</span>
          </label>

          {errorMsg && (
            <div className="animate-fade-slide-up flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!apiKey.trim() || isVerifying}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-bold text-white hover:opacity-90 disabled:bg-subtle disabled:text-faint transition-all shadow-sm"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verifying with Google Gemini...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Verify &amp; Launch Infax AI</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-line/80 pt-4 text-[11px] text-muted space-y-2">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>Verified server-side in Flask; never exposed in frontend code.</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-gold shrink-0" />
            <span>
              Validates <code className="font-mono text-ink">gemini-3.5-flash-lite</code> &amp;{" "}
              <code className="font-mono text-ink">gemini-embedding-001</code>.
            </span>
          </div>
          <footer className="pt-2 flex items-center justify-center gap-2 font-mono text-[10px] tracking-wider text-faint">
            <span>© 2026 Vishnu</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/vishnu-tech06/infax"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-ink hover:underline"
              aria-label="Infax AI GitHub repository"
            >
              GitHub
            </a>
          </footer>
        </div>
      </InteractiveCard>
    </div>
  );
}
