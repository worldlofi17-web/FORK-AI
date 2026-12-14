import {
  Globe,
  Keyboard,
  Languages,
  Lock,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
  Undo2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: MousePointerClick,
    title: "1. Select any text",
    body: "Highlight what you wrote in Gmail, LinkedIn, WhatsApp Web, or any input on the web. Only that selection is read — never the whole page.",
  },
  {
    icon: Keyboard,
    title: "2. Press Alt + Shift + F",
    body: "Or right-click and choose “Fork with AI”, or turn on automatic suggestions in Settings. The shortcut is fully configurable.",
  },
  {
    icon: RefreshCw,
    title: "3. Compare three alternatives",
    body: "Professional, Friendly and Concise versions appear instantly in a floating panel — meaning, names, numbers, dates and links preserved.",
  },
  {
    icon: Undo2,
    title: "4. Apply with one click",
    body: "Replace just the selected text, keep everything around it, and undo anytime. FORK AI never sends anything for you.",
  },
];

const APPS = [
  { name: "Gmail", note: "Compose & replies — tested" },
  { name: "LinkedIn", note: "Messages & posts — tested" },
  { name: "WhatsApp Web", note: "Chats — tested" },
  { name: "Any textarea / input", note: "Generic support" },
  { name: "Contenteditable editors", note: "Best-effort support" },
  { name: "Any web page", note: "Read-only: generate & copy" },
];

const MODES = [
  { mode: "Rewrite", desc: "Professional · Friendly · Concise", accent: "from-violet-500/20 to-violet-500/5" },
  { mode: "Improve", desc: "Grammar · Clarity · Structure", accent: "from-sky-500/20 to-sky-500/5" },
  { mode: "Creative", desc: "Bold · Persuasive · Storytelling", accent: "from-fuchsia-500/20 to-fuchsia-500/5" },
  { mode: "Reply", desc: "Accept · Decline · Clarify", accent: "from-emerald-500/20 to-emerald-500/5" },
  { mode: "Tone", desc: "Confident · Polite · Diplomatic", accent: "from-amber-500/20 to-amber-500/5" },
  { mode: "Custom", desc: "Your own instruction", accent: "from-teal-500/20 to-teal-500/5" },
];

function SectionHeading({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-soft">{kicker}</p>
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-fog md:text-4xl">{title}</h2>
      {sub && <p className="mt-4 text-base leading-relaxed text-muted">{sub}</p>}
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24">
      <SectionHeading
        kicker="How it works"
        title="From selection to perfect phrasing in seconds"
        sub="No tab switching, no copy-pasting into another tool. The panel floats right where you're writing."
      />
      <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <div
            key={s.title}
            className="rounded-3xl border border-line bg-surface p-6 transition hover:border-accent/50 hover:bg-panel"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15">
              <s.icon size={18} className="text-accent-soft" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-fog">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SupportedApps() {
  return (
    <section className="border-y border-line bg-surface/50">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <SectionHeading
          kicker="Where it works"
          title="Built for the places you actually write"
          sub="Editor-specific adapters handle textareas, inputs and contenteditable fields. Google Docs and Sheets need separate integrations and are intentionally out of scope for the MVP."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {APPS.map((a) => (
            <div key={a.name} className="flex items-start gap-3 rounded-2xl border border-line bg-ink/60 p-5">
              <Globe size={18} className="mt-0.5 shrink-0 text-mint" />
              <div>
                <p className="text-sm font-bold text-fog">{a.name}</p>
                <p className="mt-1 text-xs text-muted">{a.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24">
      <SectionHeading
        kicker="Advanced AI modes"
        title="Six modes. Three voices. Infinite phrasing."
        sub="Switch modes in the panel. English, Hindi, Hinglish and mixed-language text keep their source language unless you ask for a change."
      />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODES.map((m) => (
          <div
            key={m.mode}
            className={`rounded-3xl border border-line bg-gradient-to-b p-6 ${m.accent} transition hover:border-accent/50`}
          >
            <h3 className="text-base font-extrabold text-fog">{m.mode}</h3>
            <p className="mt-2 text-sm text-muted">{m.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Languages, t: "Multilingual", d: "Detects and preserves English, Hindi, Hinglish and mixed text." },
          { icon: Keyboard, t: "Keyboard first", d: "Arrow keys to navigate, Enter to apply, Esc to close. Never hijacks your typing." },
          { icon: ShieldCheck, t: "Safe replacement", d: "If the text changed while the panel was open, you get a warning instead of an overwrite." },
        ].map((f) => (
          <div key={f.t} className="rounded-2xl border border-line bg-surface p-5">
            <f.icon size={18} className="text-accent-soft" />
            <p className="mt-3 text-sm font-bold text-fog">{f.t}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{f.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Privacy() {
  const items = [
    "Only explicitly selected text is processed, after you activate FORK AI.",
    "No continuous typing monitoring. No password fields. No full-page reads. No unrelated clipboard access.",
    "Selected text and AI outputs are never stored by default — not in the extension, not on our servers.",
    "Sign in to track your daily allowance across browsers.",
    "You can exclude websites in Settings.",
    "Automatic suggestions are optional and use one text per generation.",
  ];
  return (
    <section id="privacy" className="border-y border-line bg-surface/50">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-24 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-soft">Privacy</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-fog md:text-4xl">
            Privacy is a feature, not a footnote.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Your selected text goes to an AI service when you request suggestions or enable automatic suggestions.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-mint/30 bg-mint/10 px-4 py-2 text-xs font-semibold text-mint">
            <Lock size={13} /> No saved text history
          </div>
        </div>
        <ul className="space-y-4">
          {items.map((t) => (
            <li key={t} className="flex items-start gap-3 rounded-2xl border border-line bg-ink/60 p-5 text-sm leading-relaxed text-fog/90">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-mint" />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
