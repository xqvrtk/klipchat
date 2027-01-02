import { ArrowRight, Check, ClipboardPaste, Copy, Moon, Plus, RotateCcw, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { createDefaultProject, KLIPCHAT_AI_SCRIPT_PROMPT, THEME_META } from '../data/presets';
import { CanvasLayerCache, renderStudioFrame } from '../lib/renderer';
import { parseSmartScript } from '../lib/scriptParser';
import { computeTimeline } from '../lib/timeline';
import type { ChatTheme, ThemeAppearance } from '../types/klipchat';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface HowItWorksPageProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const STARTER_PLAYGROUND_SCRIPT = `Me: you up?
Jay: yeah why
Me: check the group chat
Jay: omw`;

const EXTRA_LINES = [
  'Me: bro did you see what Mia just posted??',
  'Jay: WAIT NO WAY',
  'Me: lock your door right now',
  'Jay: calling you in 2 seconds',
];

const THEMES: ChatTheme[] = ['imessage', 'whatsapp', 'instagram', 'snapchat'];

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  const { replaceAllThreads, setTheme: setStudioTheme, setAppearance: setStudioAppearance } = useStudio();

  const [script, setScript] = useState(STARTER_PLAYGROUND_SCRIPT);
  const [lineCursor, setLineCursor] = useState(0);
  const [theme, setTheme] = useState<ChatTheme>('imessage');
  const [appearance, setAppearance] = useState<ThemeAppearance>('dark');
  const [restartNonce, setRestartNonce] = useState(0);
  const [timeText, setTimeText] = useState('00:00.0');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cacheRef = useRef<CanvasLayerCache>(new CanvasLayerCache());

  const parsed = useMemo(() => parseSmartScript(script), [script]);

  const previewProject = useMemo(() => {
    const base = createDefaultProject();
    return {
      ...base,
      theme,
      appearance,
      threads: parsed.threads.length > 0 ? parsed.threads : base.threads.slice(0, 1),
      background: {
        ...base.background,
        preset: 'none' as const,
      },
    };
  }, [theme, appearance, parsed.threads]);

  const timeline = useMemo(() => computeTimeline(previewProject), [previewProject]);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;
    let lastBucket = -1;
    const emptyAssets = { videoEl: null, images: new Map<string, HTMLImageElement>() };
    const ctx = canvasRef.current?.getContext('2d', { alpha: false });
    const startWall = performance.now();

    const initialOffset =
      restartNonce === 0 && timeline.events.length >= 2
        ? (timeline.events[Math.min(3, timeline.events.length - 1)]?.appearSec ?? 0) + 0.12
        : 0;

    const paint = (now: number) => {
      if (!ctx) return;
      const elapsed = (initialOffset + (now - startWall) / 1000) % timeline.totalDurationSec;
      renderStudioFrame(ctx, 540, 960, previewProject, timeline, elapsed, emptyAssets, cacheRef.current);

      const bucket = Math.floor(elapsed * 4);
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        const mins = Math.floor(elapsed / 60);
        const secs = Math.floor(elapsed % 60);
        const tenths = Math.floor((elapsed % 1) * 10);
        setTimeText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`);
      }
    };

    paint(performance.now());

    const loop = (now: number) => {
      if (now - lastDraw >= 33) {
        lastDraw = now;
        paint(now);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [previewProject, timeline, restartNonce]);

  const handleAddSampleLine = () => {
    const nextLine = EXTRA_LINES[lineCursor % EXTRA_LINES.length];
    setLineCursor((c) => c + 1);
    setScript((prev) => `${prev.trimEnd()}\n${nextLine}`);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setScript(text);
    } catch {
      // clipboard permission blocked
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(KLIPCHAT_AI_SCRIPT_PROMPT);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleOpenInStudio = () => {
    if (parsed.threads.length > 0) {
      replaceAllThreads(parsed.threads);
    }
    setStudioTheme(theme);
    setStudioAppearance(appearance);
    onNavigate('studio');
  };

  return (
    <div className="mx-auto max-w-[1220px] space-y-8 px-4 pt-6 pb-16 sm:space-y-10 sm:px-6 sm:pt-9">
      {/* Header Band */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-5xl">
            How it works
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--kc-body)] sm:text-base">
            Test the workflow right here for free. Paste a script from ChatGPT or Claude, switch messenger styles, and
            jump straight into Studio to add gameplay footage and voices.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenInStudio}
          className="kc-btn-primary group inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-3 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
        >
          Open this in Studio
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </section>

      {/* Interactive 3-Step Playground + Live 9:16 Monitor */}
      <section className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] shadow-[var(--kc-shadow-card)]">
        <div className="grid grid-cols-1 lg:grid-cols-[1.16fr_0.84fr]">
          <div className="divide-y divide-[var(--kc-border)] border-b border-[var(--kc-border)] lg:border-r lg:border-b-0">
            {/* Step 01 */}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[var(--kc-ink)]">01. Write or paste the script</h2>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  Paste clipboard
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
                One message per line as <code className="font-mono-tech text-xs text-[var(--kc-ink)]">A: message</code>{' '}
                or <code className="font-mono-tech text-xs text-[var(--kc-ink)]">Name: message</code>. Markdown bold,
                bullets, and quotes from ChatGPT or Claude are cleaned automatically.
              </p>

              <div className="mt-4 overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)]">
                <textarea
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={5}
                  aria-label="Try typing a texting story script"
                  className="font-mono-tech block w-full resize-none bg-transparent px-4 py-3 text-xs leading-relaxed text-[var(--kc-ink)] focus:outline-none sm:text-sm"
                />
                <div className="flex items-center justify-between border-t border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-4 py-2">
                  <span className="font-mono-tech text-xs text-[var(--kc-muted)] tabular-nums">
                    {parsed.messageCount} {parsed.messageCount === 1 ? 'message' : 'messages'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSampleLine}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] px-3.5 py-1 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add a line
                  </button>
                </div>
              </div>
            </div>

            {/* Step 02 */}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[var(--kc-ink)]">02. Pick the messenger theme</h2>
                <button
                  type="button"
                  onClick={() => setAppearance((a) => (a === 'dark' ? 'light' : 'dark'))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)]"
                >
                  {appearance === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {appearance === 'dark' ? 'Dark bubbles' : 'Light bubbles'}
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
                Switch between iMessage, WhatsApp, Instagram DM, Snapchat, or Custom colors, then pick a real parkour
                clip or upload your own 9:16 video in Studio.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {THEMES.map((t) => {
                  const active = theme === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                          : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
                      }`}
                    >
                      {THEME_META[t].shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 03 */}
            <div className="p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-[var(--kc-ink)]">03. Add parkour, voices & export</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
                Use the built-in 60fps parkour clips or drop your own{' '}
                <code className="font-mono-tech text-xs text-[var(--kc-ink)]">.mp4</code> in Studio, turn on built-in
                Eleven v3 shouting voices and reactive bubble faces, and render{' '}
                <span className="font-mono-tech text-xs font-semibold text-[var(--kc-ink)]">720p / 1080p / 4K</span>{' '}
                locally with zero watermark.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenInStudio}
                  className="kc-btn-primary group inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-3 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                >
                  Open this script in Studio
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
                <span className="font-mono-tech text-xs text-[var(--kc-muted)]">Zero uploads · Zero watermark</span>
              </div>
            </div>
          </div>

          {/* Right Recessed Live Preview */}
          <aside className="flex flex-col items-center justify-center bg-[var(--kc-monitor-bg)] px-6 py-9 sm:px-8">
            <div className="w-full max-w-[300px]">
              <div className="overflow-hidden rounded-[22px] border border-white/[0.12] bg-black shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
                <canvas
                  ref={canvasRef}
                  width={540}
                  height={960}
                  className="block aspect-[9/16] w-full bg-[#06070a]"
                  aria-label="Live interactive KlipChat 9:16 preview"
                />
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] font-medium text-[#A1A1AA] tabular-nums">
                  {timeText} · Live canvas
                </span>
                <button
                  type="button"
                  onClick={() => setRestartNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3.5 py-1 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-white/25 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Replay
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* AI Script Prompt Template */}
      <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl tracking-[-0.025em] text-[var(--kc-ink)]">
              Prompt for ChatGPT, Claude & Gemini
            </h2>
            <p className="mt-2 text-sm text-[var(--kc-body)]">
              Paste this prompt into any AI to generate ready-to-import scripts with instant hooks, multi-chat cuts,
              ALL-CAPS shouted moments, and viral stingers.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="kc-btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
          >
            {copiedPrompt ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedPrompt ? 'Copied AI Prompt' : 'Copy AI Prompt'}
          </button>
        </div>

        <pre className="font-mono-tech mt-4 overflow-x-auto rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)] p-4 text-xs leading-relaxed whitespace-pre-wrap text-[var(--kc-ink)]">
          {KLIPCHAT_AI_SCRIPT_PROMPT}
        </pre>
      </section>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
