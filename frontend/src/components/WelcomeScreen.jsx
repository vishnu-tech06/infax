import React from "react";
import {
  RiArrowRightUpLine,
  RiChatQuoteLine,
  RiGitBranchLine,
  RiGraduationCapLine,
  RiMagicLine,
  RiSparkling2Fill,
  RiUploadCloud2Line,
} from "react-icons/ri";
import InfaxBrandTitle from "./InfaxBrandTitle";
import InteractiveCard from "./InteractiveCard";

const STARTER_PROMPTS = [
  {
    text: "Summarize the core takeaways across the selected documents.",
    iconColor: "text-sky-400",
  },
  {
    text: "Explain the most technical or difficult concepts in simple terms.",
    iconColor: "text-amber-400",
  },
  {
    text: "List every key metric, date, or requirement mentioned in the text.",
    iconColor: "text-emerald-400",
  },
  {
    text: "What conclusions or recommendations are directly supported?",
    iconColor: "text-violet-400",
  },
];

export default function WelcomeScreen({
  documents,
  onSelectPrompt,
  onOpenUpload,
  onOpenTools,
}) {
  const hasDocs = documents && documents.length > 0;

  return (
    <div className="mx-auto flex max-w-4xl flex-col justify-center px-4 py-8 sm:py-12">
      {/* Hero Split: Exclusive Infax Title & Text Reveal + Bespoke Visual Image Reveal */}
      <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
        <div className="md:col-span-7 text-left space-y-4">
          <div className="pt-1">
            <InfaxBrandTitle variant="hero" />
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-[1.08]">
            <span className="reveal-mask">
              <span className="animate-text-reveal stagger-1 inline-block">
                Precision Document
              </span>
            </span>{" "}
            <span className="reveal-mask">
              <span className="animate-text-reveal stagger-2 inline-block font-editorial italic font-normal text-gold text-[1.14em]">
                Intelligence.
              </span>
            </span>
          </h1>

          <div className="reveal-mask">
            <p className="animate-text-reveal stagger-3 max-w-lg text-sm text-muted leading-relaxed">
              Ingest PDF, DOCX, and TXT files into a grounded vector pipeline. Query with exact
              page citations, generate structured quizzes, and compare specifications side by side.
            </p>
          </div>
        </div>

        {/* Floating Image Reveal Showcase Card (Desktop/Tablet only, hidden on mobile view) */}
        <div className="hidden md:block md:col-span-5 animate-float-slow">
          <InteractiveCard
            maxTilt={5}
            className="group metallic-surface rounded-3xl border border-gold/30 p-3 shadow-2xl shadow-black/30 hover:border-accent/60 transition-colors"
          >
            <div className="relative overflow-hidden rounded-2xl bg-[#07090E] aspect-square">
              <div className="animate-image-reveal h-full w-full">
                <img
                  src="/infax-hero.jpg"
                  alt="Infax AI sculptural glass and champagne-gold emblem"
                  width="560"
                  height="560"
                  fetchPriority="high"
                  decoding="async"
                  className="animate-ken-burns h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </div>
            </div>
          </InteractiveCard>
        </div>
      </div>

      {/* Clean Capability Cards with vibrant jewel-gradient icon badges */}
      <div className="mt-9 grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
        <InteractiveCard
          as="button"
          type="button"
          onClick={onOpenUpload}
          className="animate-fade-slide-up stagger-2 group metallic-surface rounded-2xl border border-line p-5 text-left hover:border-sky-500/60 hover:shadow-xl hover:shadow-sky-500/10 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
              <RiUploadCloud2Line className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">Upload Documents</h2>
                <RiArrowRightUpLine className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-400" />
              </div>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Multi-file PDF, DOCX &amp; TXT chunking with persistent ChromaDB indexing.
              </p>
            </div>
          </div>
        </InteractiveCard>

        <InteractiveCard
          as="button"
          type="button"
          onClick={() => onOpenTools("summary")}
          disabled={!hasDocs}
          className="animate-fade-slide-up stagger-3 group metallic-surface rounded-2xl border border-line p-5 text-left hover:border-emerald-500/60 hover:shadow-xl hover:shadow-emerald-500/10 disabled:opacity-45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 text-white shadow-lg shadow-emerald-500/30 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
              <RiMagicLine className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">
                  Summarize &amp; Key Points
                </h2>
                <RiArrowRightUpLine className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-400" />
              </div>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Executive overviews and cited bullet takeaways grounded in source pages.
              </p>
            </div>
          </div>
        </InteractiveCard>

        <InteractiveCard
          as="button"
          type="button"
          onClick={() => onOpenTools("mcqs")}
          disabled={!hasDocs}
          className="animate-fade-slide-up stagger-4 group metallic-surface rounded-2xl border border-line p-5 text-left hover:border-amber-500/60 hover:shadow-xl hover:shadow-amber-500/10 disabled:opacity-45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg shadow-amber-500/30 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
              <RiGraduationCapLine className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">Study Qs &amp; MCQs</h2>
                <RiArrowRightUpLine className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-400" />
              </div>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Structured practice quizzes, key questions, and technical explainers.
              </p>
            </div>
          </div>
        </InteractiveCard>

        <InteractiveCard
          as="button"
          type="button"
          onClick={() => onOpenTools("compare")}
          disabled={!documents || documents.length < 2}
          className="animate-fade-slide-up stagger-5 group metallic-surface rounded-2xl border border-line p-5 text-left hover:border-violet-500/60 hover:shadow-xl hover:shadow-violet-500/10 disabled:opacity-45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/30 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
              <RiGitBranchLine className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">Compare Two Docs</h2>
                <RiArrowRightUpLine className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-violet-400" />
              </div>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Analyze similarities, deltas, and unique specifications side by side.
              </p>
            </div>
          </div>
        </InteractiveCard>
      </div>

      {hasDocs && (
        <div className="animate-fade-slide-up stagger-6 mt-7 w-full text-left">
          <div className="mb-3 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-faint">
            <RiSparkling2Fill className="h-3.5 w-3.5 text-amber-400" />
            <span>Quick Prompts</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.text}
                type="button"
                onClick={() => onSelectPrompt(item.text)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-elevated/90 px-4 py-2 text-left text-xs font-medium text-ink hover:scale-[1.03] active:scale-[0.97] hover:border-accent/60 hover:bg-accent-soft/50 transition-all duration-200"
              >
                <RiChatQuoteLine className={`h-3.5 w-3.5 shrink-0 ${item.iconColor}`} />
                <span>{item.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
