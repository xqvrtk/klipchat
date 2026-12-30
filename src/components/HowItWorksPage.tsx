import { ArrowRight, Check, ClipboardPaste, Copy, Moon, Plus, RotateCcw, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { createDefaultProject, KLIPCHAT_AI_SCRIPT_PROMPT, THEME_META } from '../data/presets';
import { CanvasLayerCache, renderStudioFrame } from '../lib/renderer';
import { parseSmartScript } from '../lib/scriptParser';
import { computeTimeline } from '../lib/timeline';
import type { ChatTheme, ThemeAppearance } from '../types/klipchat';
import { KlipChatLogo } from './KlipChatLogo';
import type { AppView } from './Navbar';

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
      watermarkEnabled: false,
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
    <div className="mx-auto max-w-[1380px] px-3 pb-10 sm:px-6 sm:pb-14">
      <main className="kc-sheet overflow-hidden border-x-2 border-b-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[-1px_0_0_rgba(255,255,255,0.22),1px_0_0_rgba(255,255,255,0.22),0_1px_0_rgba(255,255,255,0.26),0_28px_80px_rgba(0,0,0,0.65)]">
        {/* Header Band */}
        <section className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#111214] px-5 py-7 sm:px-10 sm:py-9">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl leading-[0.95] tracking-[-0.035em] text-[#111214] uppercase sm:text-6xl">
              How it works
            </h1>
            <p className="mt-3 text-sm leading-relaxed font-medium text-[#484A52] sm:text-base">
              Test the workflow right here for free. Paste a script from ChatGPT or Claude, switch messenger styles,
              and jump straight into Studio to add your gameplay video and voices.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenInStudio}
            className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#004BA3]"
          >
            Open this in Studio
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>

        {/* Interactive 3-Step Playground + Recessed Live 9:16 Monitor */}
        <section className="grid grid-cols-1 border-b-2 border-[#111214] lg:grid-cols-[1.15fr_0.85fr]">
          <div className="divide-y-2 divide-[#111214] border-b-2 border-[#111214] lg:border-r-2 lg:border-b-0">
            {/* Step 01 */}
            <div className="p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase sm:text-2xl">
                  01. Write or paste the script
                </h2>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#ECE9E0] px-3 py-1 text-xs font-bold text-[#111214] transition-colors hover:bg-white"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  Paste clipboard
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#484A52]">
                One message per line as <code className="font-mono-tech text-xs text-[#111214]">A: message</code> or{' '}
                <code className="font-mono-tech text-xs text-[#111214]">Name: message</code>. Markdown bold, bullets,
                and quotes from ChatGPT or Claude are cleaned automatically.
              </p>

              <div className="mt-4 overflow-hidden rounded-md border-2 border-[#111214] bg-white">
                <textarea
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={5}
                  aria-label="Try typing a texting story script"
                  className="font-mono-tech block w-full resize-none bg-white px-4 py-3 text-xs leading-relaxed text-[#111214] focus:outline-none sm:text-sm"
                />
                <div className="flex items-center justify-between border-t-2 border-[#111214] bg-[#ECE9E0] px-4 py-2">
                  <span className="font-mono-tech text-xs font-semibold text-[#484A52] tabular-nums">
                    {parsed.messageCount} {parsed.messageCount === 1 ? 'message' : 'messages'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSampleLine}
                    className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#F4F2EC] px-3 py-1 text-xs font-bold text-[#111214] transition-colors hover:bg-[#111214] hover:text-[#F4F2EC]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add a line
                  </button>
                </div>
              </div>
            </div>

            {/* Step 02 */}
            <div className="p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase sm:text-2xl">
                  02. Pick the look
                </h2>
                <button
                  type="button"
                  onClick={() => setAppearance((a) => (a === 'dark' ? 'light' : 'dark'))}
                  className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#ECE9E0] px-3 py-1 text-xs font-bold text-[#111214] transition-colors hover:bg-[#111214] hover:text-[#F4F2EC]"
                >
                  {appearance === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {appearance === 'dark' ? 'Dark bubbles' : 'Light bubbles'}
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#484A52]">
                Switch between iMessage, WhatsApp, Instagram DM, Snapchat, or Custom colors, then upload your own 9:16
                gameplay clip in Studio.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {THEMES.map((t) => {
                  const active = theme === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`rounded-md border-2 px-3 py-2.5 text-center text-xs font-bold transition-colors ${
                        active
                          ? 'border-[#111214] bg-[#0060CC] text-white'
                          : 'border-[#111214] bg-[#ECE9E0] text-[#111214] hover:bg-white'
                      }`}
                    >
                      {THEME_META[t].shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 03 */}
            <div className="p-5 sm:p-8">
              <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase sm:text-2xl">
                03. Upload background & export 60fps MP4
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#484A52]">
                Drop your real Minecraft parkour or gameplay{' '}
                <code className="font-mono-tech text-xs text-[#111214]">.mp4</code> in Studio (randomize the start
                timestamp for long 1-hour clips), generate ElevenLabs voices, and render{' '}
                <span className="font-mono-tech text-xs font-bold text-[#111214]">1080p</span> or{' '}
                <span className="font-mono-tech text-xs font-bold text-[#111214]">4K @ 60fps</span> locally with zero
                watermark.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenInStudio}
                  className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#004BA3]"
                >
                  Open this script in Studio
                  <ArrowRight className="h-4 w-4" />
                </button>
                <span className="font-mono-tech text-xs font-semibold text-[#5A5C64]">
                  1080p/4K · 60fps · Zero watermark
                </span>
              </div>
            </div>
          </div>

          {/* Right Recessed Live Preview */}
          <aside className="flex flex-col items-center justify-center bg-[#14161B] px-6 py-9 sm:px-8">
            <div className="w-full max-w-[306px]">
              <div className="overflow-hidden rounded-[22px] border-2 border-white/[0.16] bg-black shadow-[0_24px_56px_rgba(0,0,0,0.65)]">
                <canvas
                  ref={canvasRef}
                  width={540}
                  height={960}
                  className="block aspect-[9/16] w-full bg-[#06070a]"
                  aria-label="Live interactive KlipChat 9:16 preview"
                />
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] font-semibold text-[#A3AAB6] tabular-nums">
                  TC {timeText} · LIVE PREVIEW
                </span>
                <button
                  type="button"
                  onClick={() => setRestartNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded border border-white/[0.18] px-2.5 py-1 text-xs font-semibold text-[#D1D5DB] transition-colors hover:border-white/40 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Replay
                </button>
              </div>
            </div>
          </aside>
        </section>

        {/* AI Script Prompt Template (ChatGPT / Claude / Gemini) */}
        <section className="border-b-2 border-[#111214] px-5 py-8 sm:px-10 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl tracking-[-0.03em] text-[#111214] uppercase sm:text-3xl">
                Prompt for ChatGPT, Claude & Gemini
              </h2>
              <p className="mt-2 text-sm text-[#484A52]">
                Paste this prompt into any AI to get ready-to-import scripts with instant hooks, multi-chat cuts, typing
                dots, and cliffhangers — then paste straight into KlipChat.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
            >
              {copiedPrompt ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedPrompt ? 'Copied AI Prompt' : 'Copy AI Prompt'}
            </button>
          </div>

          <pre className="font-mono-tech mt-4 overflow-x-auto rounded-md border-2 border-[#111214] bg-white p-4 text-xs leading-relaxed whitespace-pre-wrap text-[#111214]">
            {KLIPCHAT_AI_SCRIPT_PROMPT}
          </pre>
        </section>

        {/* Anchored Dark Studio Close */}
        <footer className="border-b-[5px] border-[#F4F2EC] bg-[#171920] px-6 py-8 text-[#F4F2EC] sm:px-9">
          <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <KlipChatLogo size={24} surface="dark" />
              <p className="text-xs font-medium text-[#A3AAB6]">
                Local 60fps browser texting-story studio · Built for Shorts, TikTok & Reels
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenInStudio}
              className="inline-flex items-center gap-2 rounded border border-white/15 bg-[#0060CC] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
            >
              Launch Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
