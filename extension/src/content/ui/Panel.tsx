"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  GitFork,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pencil,
  RefreshCw,
  Settings as SettingsIcon,
  Sparkles,
  Sun,
  TriangleAlert,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { generateAlternatives } from "../../lib/ai";
import { wordCountOf } from "../../lib/position";
import { sanitizeOutput } from "../../lib/sanitize";
import { applyReplacement, restoreOriginal, type CapturedSelection } from "../../lib/selection";

import { sendToBackground } from "../../lib/messaging";
import {
  MODE_LABELS,
  MODE_VARIANTS,
  type GenerateResult,
  type GenerationMode,
  type Settings,
} from "../../types";

const MODES: GenerationMode[] = ["rewrite", "improve", "creative", "reply", "tone", "custom"];

interface PanelProps {
  cap: CapturedSelection;
  settings: Settings;
  onClose: () => void;
  registerMeasure: (el: HTMLElement | null) => void;
}

type Status = "loading" | "ready" | "error";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function Panel({ cap, settings, onClose, registerMeasure }: PanelProps) {
  const [details, setDetails] = useState(false);
  const request = useRef(0);
  const [mode, setMode] = useState<GenerationMode>(settings.defaultMode);
  const [customInstruction, setCustomInstruction] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [results, setResults] = useState<GenerateResult[]>([]);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [appliedVariant, setAppliedVariant] = useState<string | null>(null);
  const [lastApplied, setLastApplied] = useState<string | null>(null);
  const [code, setCode] = useState<string>();
  const [copied, setCopied] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const theme =
    settings.theme === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : settings.theme;

  const run = useCallback(
    async (m: GenerationMode, instruction: string, onlyVariant?: string) => {
      const id = ++request.current;
      setStatus("loading");
      setError(null);
      setNotice(null);
      const variants = onlyVariant
        ? [onlyVariant]
        : m === "custom"
          ? ["professional", "friendly", "concise"]
          : MODE_VARIANTS[m].map((v) => v.id);
      const outcome = await generateAlternatives({
        text: cap.text,
        mode: m,
        variants,
        language: settings.language || "auto",
        custom_instruction: instruction.trim() ? instruction.trim().slice(0, 500) : null,
      });
      if (id !== request.current) return;
      if (outcome.error || !outcome.response) {
        setCode(outcome.code);
        setStatus("error");
        setError(outcome.error ?? "Generation failed.");
        return;
      }
      const res = outcome.response;
      setResults((prev) => {
        if (onlyVariant) {
          const found = res.results.find((r) => r.variant === onlyVariant);
          return prev.map((r) => (r.variant === onlyVariant && found ? { ...r, text: found.text, error: found.error } : r));
        }
        return res.results;
      });
      setStatus("ready");
      setActive(0);
    },
    [cap.text, settings.language],
  );

  useEffect(() => {
    void run(mode, customInstruction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (code !== "401") return;
    const dismiss = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.forkai_auth?.newValue) onClose();
    };
    chrome.storage.local.onChanged.addListener(dismiss);
    return () => chrome.storage.local.onChanged.removeListener(dismiss);
  }, [code, onClose]);

  useLayoutEffect(() => {
    registerMeasure(rootRef.current);
  }, [results, status, expanded, showOriginal, mode, registerMeasure]);

  const apply = useCallback(
    async (i: number) => {
      const r = results[i];
      if (!r || r.error || lastApplied !== null || status !== "ready") return;
      const text = sanitizeOutput(r.text);
      if (cap.kind === "readonly") {
        const ok = await copyText(text);
        setNotice(ok ? "Not editable here — copied to clipboard instead." : "Not editable here. Select the text to copy it.");
        return;
      }
      const res = applyReplacement(cap, text);
      if (res.ok) {
        setAppliedVariant(r.variant);
        setLastApplied(text);
        setNotice("Applied. Use Undo to restore the original.");

      } else {
        const ok = await copyText(text);
        setNotice(`${res.message}${ok ? " Copied to clipboard as a fallback." : ""}`);
      }
    },
    [results, cap, lastApplied, status],
  );

  const undo = useCallback(() => {
    if (!lastApplied) return;
    const res = restoreOriginal(cap, lastApplied);
    if (res.ok) {
      setNotice("Original text restored.");
      setAppliedVariant(null);
      setLastApplied(null);
    } else {
      setNotice(res.message);
    }
  }, [cap, lastApplied]);

  const copy = useCallback(async (i: number) => {
    const r = results[i];
    if (!r) return;
    const ok = await copyText(sanitizeOutput(r.text));
    if (ok) {
      setCopied(r.variant);
      setTimeout(() => setCopied((c) => (c === r.variant ? null : c)), 1200);
    } else {
      setNotice("Clipboard blocked by the page — select the card text manually.");
    }
  }, [results]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA";
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (typing || tag === "BUTTON") return; // never hijack typing inside our own inputs
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      void apply(active);
    }
  };

  const variantMeta = mode === "custom" ? MODE_VARIANTS.rewrite : MODE_VARIANTS[mode];
  const words = wordCountOf(cap.text);

  return (
    <div
      ref={rootRef}
      data-fork-panel
      role="dialog" aria-label="FORK AI suggestions"
      onKeyDown={onKeyDown}
      className={`fork-root fork-panel-enter w-[400px] max-w-[calc(100vw-20px)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] shadow-panel outline-none ${theme === "light" ? "light" : "dark"}`}
      style={{ colorScheme: theme }}
      tabIndex={-1}
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-[#6d28d9]">
          <GitFork size={13} className="text-white" strokeWidth={2.5} />
        </span>
        <span className="text-[13px] font-extrabold tracking-tight">FORK AI</span>
        <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
          {words} word{words === 1 ? "" : "s"}
        </span>

        <span className="ml-auto flex items-center gap-1">
          <button
            title={theme === "light" ? "Dark mode" : "Light mode"}
            onClick={async () => {
              const s = await import("../../lib/storage");
              await s.saveSettings({ theme: theme === "light" ? "dark" : "light" });
              onClose();
              setTimeout(() => document.dispatchEvent(new CustomEvent("fork-ai:reopen")), 50);
            }}
            className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-[var(--panel)] hover:text-[var(--fg)]"
          >
            {theme === "light" ? <Moon size={13} /> : <Sun size={13} />}
          </button>
          <button
            title="Settings"
            onClick={() => void sendToBackground({ type: "ui:open-options" })}
            className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-[var(--panel)] hover:text-[var(--fg)]"
          >
            <SettingsIcon size={13} />
          </button>
          <button
            title="Close (Esc)"
            onClick={onClose}
            className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-[var(--panel)] hover:text-[var(--fg)]"
          >
            <X size={13} />
          </button>
        </span>
      </div>

      {status === "ready" && !details && (
        <div className="space-y-2 p-2.5">
          {results.map((r,i) => (
            <button key={r.variant} className="fork-choice" title={r.text}
              disabled={!!r.error || lastApplied !== null}
              onClick={() => cap.kind === "readonly" ? void copy(i) : void apply(i)}>
              <strong>
                <Sparkles size={13} className="text-accent" />
                {variantMeta.find(v => v.id === r.variant)?.label ?? r.variant}
                <small>{appliedVariant === r.variant ? "Applied" : copied === r.variant ? "Copied!" :
                  cap.kind === "readonly" ? "Copy" : lastApplied !== null ? "" : "Apply"}</small>
              </strong>
              <span>{r.error || sanitizeOutput(r.text)}</span>
            </button>
          ))}
        </div>
      )}
      {details && <>
      {/* Original preview (collapsible) */}
      <button
        onClick={() => setShowOriginal((s) => !s)}
        className="flex w-full items-center gap-1.5 border-b border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-left text-[11px] font-semibold text-[var(--muted)] transition hover:text-[var(--fg)]"
      >
        <ChevronDown size={12} className={`transition-transform ${showOriginal ? "rotate-180" : ""}`} />
        Original
        <span className="ml-auto max-w-[220px] truncate font-normal normal-case">{cap.text}</span>
      </button>
      {showOriginal && (
        <div className="fork-fade-in border-b border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
          <p className="fork-scroll max-h-24 overflow-y-auto whitespace-pre-wrap text-xs italic leading-relaxed text-[var(--muted)]">
            {cap.text}
          </p>
        </div>
      )}

      {/* Mode tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-[var(--line)] bg-[var(--bg)] px-2.5 py-2">
        {MODES.map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setAppliedVariant(null);
              void run(m, customInstruction);
            }}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              mode === m
                ? "bg-accent text-white"
                : "bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>

      </>}
      {(details || status !== "ready") && <>
      {/* Results */}
      <div className="fork-scroll max-h-[300px] space-y-2 overflow-y-auto bg-[var(--bg)] p-2.5">
        {status === "loading" &&
          results.length === 0 &&
          [0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
              <div className="h-2.5 w-20 rounded bg-[var(--panel)]" />
              <div className="mt-2.5 h-2.5 w-full rounded bg-[var(--panel)]" />
              <div className="mt-1.5 h-2.5 w-2/3 rounded bg-[var(--panel)]" />
            </div>
          ))}
        {status === "error" && (
          <div className="fork-fade-in rounded-xl border border-red-400/30 bg-red-400/10 p-3">
            <p className="flex items-start gap-2 text-xs text-red-300">
              <TriangleAlert size={13} className="mt-0.5 shrink-0" />
              {error}
            </p>
            <div className="mt-2.5 flex gap-2">
              <button hidden={code === "402" || code === "401"}
                onClick={() => void run(mode, customInstruction)}
                className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-bold text-white hover:bg-accentsoft"
              >
                Retry
              </button>
              <button
                onClick={() => void sendToBackground({type:"ui:open-options", signIn:code==="401"})}
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white">
                {code === "402" ? "Upgrade to Pro" : code === "401" ? "Sign in" : "Settings"}
              </button>
            </div>
          </div>
        )}
        {results.map((r, i) => {
          const meta = variantMeta.find((v) => v.id === r.variant);
          const isExpanded = expanded === r.variant;
          return (
            <div
              key={r.variant}
              onClick={() => setActive(i)}
              className={`cursor-pointer rounded-xl border p-3 transition ${
                active === i
                  ? "border-accent/70 bg-accent/10 ring-1 ring-accent/40"
                  : "border-[var(--line)] bg-[var(--surface)]"
              } ${appliedVariant === r.variant ? "!border-mint/60" : ""}`}
            >
              <div className="flex items-center gap-1.5">
                <Sparkles size={12} className={active === i ? "text-accentsoft" : "text-[var(--muted)]"} />
                <span className="text-[11px] font-bold">{meta?.label ?? r.variant}</span>
                {appliedVariant === r.variant && (
                  <span className="ml-auto flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 text-[10px] font-bold text-mint">
                    <Check size={10} /> Applied
                  </span>
                )}
              </div>
              {r.error ? (
                <p className="mt-2 text-xs text-red-300">{r.error}</p>
              ) : editing === r.variant ? (
                <textarea
                  autoFocus
                  value={r.text}
                  onChange={(e) =>
                    setResults((prev) => prev.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))
                  }
                  onBlur={() => setEditing(null)}
                  className="fork-scroll mt-2 w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2 text-xs outline-none"
                  rows={isExpanded ? 8 : 4}
                />
              ) : (
                <p
                  className={`fork-scroll mt-2 whitespace-pre-wrap text-xs leading-relaxed ${
                    isExpanded ? "max-h-56 overflow-y-auto" : "max-h-24 overflow-y-auto"
                  }`}
                >
                  {sanitizeOutput(r.text)}
                </p>
              )}
              <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-[var(--muted)]">
                <span>{wordCountOf(r.text)} words</span>
                <span className="ml-auto flex items-center gap-1">
                  {cap.kind !== "readonly" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void apply(i);
                      }}
                      disabled={lastApplied !== null || status !== "ready"}
                      className="rounded-md bg-accent px-2 py-1 font-bold text-white hover:bg-accentsoft"
                    >
                      Apply
                    </button>
                  )}
                  <button
                    title="Copy"
                    onClick={(e) => {
                      e.stopPropagation();
                      void copy(i);
                    }}
                    className="rounded-md bg-[var(--panel)] p-1.5 hover:text-[var(--fg)]"
                  >
                    {copied === r.variant ? <Check size={11} className="text-mint" /> : <Copy size={11} />}
                  </button>
                  <button
                    title="Regenerate"
                    onClick={(e) => {
                      e.stopPropagation();
                      void run(mode, customInstruction, r.variant);
                    }}
                    className="rounded-md bg-[var(--panel)] p-1.5 hover:text-[var(--fg)]"
                  >
                    {status === "loading" ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                  </button>
                  <button
                    title="Edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing(editing === r.variant ? null : r.variant);
                    }}
                    className="rounded-md bg-[var(--panel)] p-1.5 hover:text-[var(--fg)]"
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    title={isExpanded ? "Collapse" : "Expand"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded(isExpanded ? null : r.variant);
                    }}
                    className="rounded-md bg-[var(--panel)] p-1.5 hover:text-[var(--fg)]"
                  >
                    {isExpanded ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                  </button>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      </>}
      {/* Notice */}
      {notice && (
        <div className="fork-fade-in border-t border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-[11px] text-mint">
          {notice}
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="space-y-2 border-t border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
        {details && mode === "custom" && (
          <input
            value={customInstruction}
            onChange={(e) => setCustomInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void run(mode, customInstruction);
              }
              e.stopPropagation();
            }}
            placeholder='Custom instruction — e.g. "as a startup founder to an investor"'
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px] outline-none placeholder:text-[var(--muted)] focus:border-accent/70"
          />
        )}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => void run(mode, customInstruction)}
            disabled={status !== "ready"}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-accentsoft disabled:opacity-50"
          >
            {status === "loading" ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
            Regenerate
          </button>
          <button className="rounded-lg bg-[var(--panel)] px-2 py-1.5 text-[11px] font-bold"
            onClick={() => setDetails(v => !v)}>{details ? "Quick view" : "More tools"}</button>
          {lastApplied !== null && <button
            onClick={undo}
            disabled={!lastApplied}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--panel)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--fg)] transition hover:opacity-80 disabled:opacity-40"
          >
            <Undo2 size={12} /> Undo
          </button>}
        </div>
      </div>
    </div>
  );
}
