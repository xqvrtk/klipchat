import { ArrowRight, Check, ChevronDown, Play } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CREDIT_PACKS, getActivePaymentProvider } from '../lib/payments';
import type { CreditPack } from '../types/klipchat';
import { FeaturePollSection } from './FeaturePollSection';
import { HERO_DEMO_CUES, HeroCanvasPreview } from './HeroCanvasPreview';
import { KlipChatLogo } from './KlipChatLogo';
import type { AppView } from './Navbar';

interface LandingPageProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const FAQS = [
  {
    q: 'How do ElevenLabs AI voices work?',
    a: 'Paste your own ElevenLabs API key inside Studio → Voice & Audio and click Load voices. Your key stays strictly in your browser and is sent straight to ElevenLabs with zero markup — cached per line in IndexedDB so edits never waste credits.',
  },
  {
    q: 'Do I need to pay a monthly subscription?',
    a: 'Never. Credit slips are one-time purchases that never expire, and a credit is only used once a 60fps render finishes cleanly.',
  },
  {
    q: 'How do I use a 1-hour Minecraft parkour clip without repeating the same jump?',
    a: 'Upload your clip in Studio → Background and use the Start Timestamp Scrubber or 1-click Randomize Start button to jump straight to a fresh biome for every Short, or slice it into 65s segments locally.',
  },
  {
    q: 'Does exporting work on Linux, macOS, Windows, and mobile?',
    a: 'Yes. Exports run offline frame-by-frame inside your browser via WebCodecs (H.264/AAC MP4) with an automatic MediaRecorder fallback carrying the same OfflineAudioContext audio mix on Firefox/Zen.',
  },
  {
    q: 'How does the 20% partner referral link work?',
    a: 'Every account gets a personal ?ref=CODE link on the Partners page. Referred signups and credit purchases automatically credit 20% commission to your ledger in Supabase.',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { purchasePack, isDemoMode } = useAuth();
  const [seekSignal, setSeekSignal] = useState<{ timeSec: number; nonce: number } | null>(null);
  const [activeCueMsgId, setActiveCueMsgId] = useState<string>('c1');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [checkoutToast, setCheckoutToast] = useState<string | null>(null);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);

  const provider = getActivePaymentProvider();

  const handleBuy = async (pack: CreditPack) => {
    setCheckoutToast(null);
    setBuyingPackId(pack.id);
    const res = await purchasePack(pack);
    setBuyingPackId(null);
    if (res.message) setCheckoutToast(res.message);
  };

  return (
    <div className="mx-auto max-w-[1380px] px-3 pb-10 sm:px-6 sm:pb-14">
      <main className="kc-sheet overflow-hidden border-x-2 border-b-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[-1px_0_0_rgba(255,255,255,0.22),1px_0_0_rgba(255,255,255,0.22),0_1px_0_rgba(255,255,255,0.26),0_28px_80px_rgba(0,0,0,0.65)]">
        {/* 4-COLUMN PRODUCTION SPEC STRIP */}
        <div className="grid grid-cols-2 border-b-2 border-[#111214] bg-[#F4F2EC] font-mono-tech text-[11px] uppercase lg:grid-cols-4">
          <div className="flex flex-col gap-0.5 border-r border-b border-[#111214] px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-7 sm:py-2.5 lg:border-b-0">
            <span className="text-[#5A5C64]">FORMAT</span>
            <span className="font-bold text-[#111214]">9:16 VERTICAL SHORTS</span>
          </div>
          <div className="flex flex-col gap-0.5 border-b border-[#111214] px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-7 sm:py-2.5 lg:border-r lg:border-b-0">
            <span className="text-[#5A5C64]">EXPORT</span>
            <span className="font-bold text-[#111214] tabular-nums">1080P / 4K · 60FPS</span>
          </div>
          <div className="flex flex-col gap-0.5 border-r border-[#111214] px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-7 sm:py-2.5">
            <span className="text-[#5A5C64]">VOICES</span>
            <span className="font-bold text-[#111214]">ELEVENLABS · BYOK</span>
          </div>
          <div className="flex flex-col gap-0.5 px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-7 sm:py-2.5">
            <span className="text-[#5A5C64]">EXPORTS</span>
            <span className="font-bold text-[#0060CC]">CLEAN · NO WATERMARK</span>
          </div>
        </div>

        {/* FIRST VIEWPORT: PRODUCTION CALL SHEET + RECESSED 9:16 MONITOR */}
        <section className="grid grid-cols-1 border-b-2 border-[#111214] lg:grid-cols-[1.24fr_0.76fr]">
          {/* Left Call Sheet */}
          <div className="flex flex-col justify-between border-b-2 border-[#111214] p-5 sm:p-10 lg:border-r-2 lg:border-b-0">
            <div>
              <h1 className="font-display text-[36px] leading-[0.94] tracking-[-0.035em] text-[#111214] uppercase sm:text-6xl xl:text-[72px]">
                Texting Shorts,
                <br />
                cut in 60s.
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed font-medium text-[#3C3E45] sm:mt-5 sm:text-lg">
                Paste a raw script, switch between iMessage, WhatsApp, Instagram, and Snapchat, pair with your own
                ElevenLabs voices, viral SFX, and parkour clips — render 60fps MP4 locally in your browser.
              </p>

              {/* Interactive Live Cue Sheet (click any line to jump the real 9:16 video) */}
              <div className="mt-5 overflow-hidden rounded border-2 border-[#111214] bg-[#ECE9E0] sm:mt-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111214] bg-[#E3DFD3] px-3.5 py-2 text-xs font-bold text-[#111214] sm:px-4">
                  <span>
                    <span className="font-mono-tech mr-2 text-[11px] uppercase">TAKE 01</span>
                    Click any line to jump video
                  </span>
                  <span className="hidden font-mono-tech text-[11px] font-semibold text-[#484A52] uppercase tabular-nums sm:inline">
                    01:00 · VOICED SAMPLE
                  </span>
                </div>
                <div className="divide-y divide-[#111214]/15">
                  {HERO_DEMO_CUES.map((row) => {
                    const active = activeCueMsgId === row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => {
                          setActiveCueMsgId(row.id);
                          setSeekSignal({ timeSec: row.appearSec, nonce: Date.now() });
                        }}
                        className={`grid w-full grid-cols-[78px_1fr_56px] items-center gap-2 px-3.5 py-2 text-left transition-colors sm:grid-cols-[86px_1fr_64px] sm:gap-3 sm:px-4 sm:py-2.5 ${
                          active ? 'bg-white' : 'hover:bg-white/60'
                        }`}
                      >
                        <span
                          className={`font-mono-tech text-[11px] font-bold ${
                            row.role === 'sender' ? 'text-[#0060CC]' : 'text-[#484A52]'
                          }`}
                        >
                          {row.speakerTag}
                        </span>
                        <span className="truncate text-xs font-medium text-[#111214] sm:text-sm">{row.text}</span>
                        <span className="text-right font-mono-tech text-[11px] text-[#5A5C64] tabular-nums">
                          {row.timeLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 sm:mt-8">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  id="primary-cta"
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(0,96,204,0.28)] transition-colors hover:bg-[#004BA3] sm:px-6 sm:py-3.5"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Open the Studio — Free
                </button>
                <a
                  href="#poll"
                  className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-transparent px-4 py-3 text-sm font-bold text-[#111214] transition-colors hover:bg-[#111214] hover:text-[#F4F2EC] sm:px-5 sm:py-3.5"
                >
                  Vote for +1 Free Credit
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>

              <p className="mt-3 text-xs font-medium text-[#484A52] sm:mt-4">
                1 free export on signup · credits deduct only after render completes · no subscription
              </p>
            </div>
          </div>

          {/* Right Recessed Calibrated Dark Monitor Bay */}
          <aside className="flex flex-col items-center justify-center bg-[#14161B] px-6 py-9 sm:px-8">
            <HeroCanvasPreview
              seekSignal={seekSignal}
              onActiveCueId={setActiveCueMsgId}
            />
          </aside>
        </section>

        {/* CONNECTED 3-STAGE PIPELINE TABLE */}
        <section className="grid grid-cols-1 divide-y-2 divide-[#111214] border-b-2 border-[#111214] md:grid-cols-3 md:divide-x-2 md:divide-y-0">
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase">
                01. Script & Multi-Chat Cuts
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#484A52]">
                Paste ChatGPT or Claude scripts with{' '}
                <code className="font-mono-tech text-xs text-[#111214]">[CHAT: Mom]</code> switches and{' '}
                <code className="font-mono-tech text-xs text-[#111214]">[IMG: photo.jpg]</code> drops, or reorder
                bubbles line by line.
              </p>
            </div>
            <p className="mt-5 border-t border-[#111214]/15 pt-3 font-mono-tech text-[11px] font-semibold text-[#5A5C64]">
              A:/B: · [CHAT:] · [IMG:]
            </p>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase">
                02. ElevenLabs Voices, SFX & Parkour
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#484A52]">
                Plug in your own ElevenLabs API key to load your full voice library (Multilingual v2), layer messenger
                pops, Vine Booms, and ducked music, and pick a real 60fps Minecraft parkour clip.
              </p>
            </div>
            <p className="mt-5 border-t border-[#111214]/15 pt-3 font-mono-tech text-[11px] font-semibold text-[#5A5C64]">
              BYOK ElevenLabs · SFX · IndexedDB
            </p>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <h2 className="font-display text-xl tracking-[-0.02em] text-[#111214] uppercase">
                03. 60fps Local MP4 Export
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#484A52]">
                Deterministic frame-by-frame WebCodecs rendering with{' '}
                <code className="font-mono-tech text-xs text-[#111214]">OfflineAudioContext</code> mixing produces
                stutter-free 1080p or 4K MP4s straight on your device.
              </p>
            </div>
            <p className="mt-5 border-t border-[#111214]/15 pt-3 font-mono-tech text-[11px] font-semibold text-[#5A5C64]">
              1080p/4K · 60fps · WebCodecs
            </p>
          </div>
        </section>

        {/* UPGRADED PRODUCTION BALLOT (FEATURE POLL FOR +1 FREE CREDIT) */}
        <FeaturePollSection />

        {/* PERFORATED PRODUCTION CREDIT SLIPS (#pricing) */}
        <section id="pricing" className="border-b-2 border-[#111214] bg-[#F4F2EC]">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#111214] px-6 py-7 sm:px-9">
            <div>
              <h2 className="font-display text-3xl tracking-[-0.03em] text-[#111214] uppercase sm:text-4xl">
                One-time credit slips. No subscriptions.
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#484A52]">
                Start with 1 free export on signup plus 1 bonus credit from the ballot above. Credits never expire and
                exports are currently clean with no watermark.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#484A52]">
              Checkout:{' '}
              <span className="font-mono-tech text-[11px] font-bold text-[#111214] uppercase">
                {provider === 'demo' && isDemoMode ? 'DEMO SANDBOX' : provider}
              </span>
            </span>
          </div>

          {checkoutToast && (
            <div className="border-b-2 border-[#111214] bg-[#0060CC]/10 px-6 py-3 text-xs font-bold text-[#0060CC] sm:px-9">
              {checkoutToast}
            </div>
          )}

          <div className="grid grid-cols-1 divide-y-2 divide-[#111214] md:grid-cols-3 md:divide-x-2 md:divide-y-0">
            {CREDIT_PACKS.map((pack) => {
              const featured = Boolean(pack.badge);
              return (
                <div
                  key={pack.id}
                  className={`flex flex-col justify-between p-6 sm:p-8 ${
                    featured
                      ? 'bg-[#111214] text-[#F4F2EC] ring-1 ring-inset ring-[#0060CC]/50'
                      : 'bg-[#F4F2EC] text-[#111214]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl uppercase">{pack.name}</h3>
                      {pack.badge ? (
                        <span className="rounded bg-[#0060CC] px-2 py-0.5 text-[11px] font-bold text-white uppercase">
                          {pack.badge}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#5A5C64] uppercase">One-time</span>
                      )}
                    </div>

                    <div className="mt-5 flex items-baseline gap-2.5 tabular-nums">
                      <span className="font-display text-5xl tracking-[-0.03em]">
                        ${pack.priceUsd.toFixed(2)}
                      </span>
                      <span
                        className={`font-mono-tech text-xs ${
                          featured ? 'text-[#A3AAB6]' : 'text-[#484A52]'
                        }`}
                      >
                        {pack.perExportLabel}
                      </span>
                    </div>

                    <p
                      className={`mt-3 text-sm leading-relaxed ${
                        featured ? 'text-[#D1D5DB]' : 'text-[#484A52]'
                      }`}
                    >
                      {pack.description}
                    </p>

                    {/* Perforated ticket divider */}
                    <div
                      className={`my-6 border-t-2 border-dashed ${
                        featured ? 'border-white/20' : 'border-[#111214]/25'
                      }`}
                    />

                    <ul className="space-y-2.5 text-xs font-medium">
                      <li className="flex items-center gap-2">
                        <Check
                          className={`h-4 w-4 shrink-0 ${featured ? 'text-[#0A84FF]' : 'text-[#0060CC]'}`}
                        />
                        <span className="tabular-nums">
                          <strong>{pack.credits} export credits</strong> — never expire
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className={`h-4 w-4 shrink-0 ${featured ? 'text-[#0A84FF]' : 'text-[#0060CC]'}`}
                        />
                        1080p & 4K @ 60fps offline export
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className={`h-4 w-4 shrink-0 ${featured ? 'text-[#0A84FF]' : 'text-[#0060CC]'}`}
                        />
                        All 5 messenger styles + BYOK ElevenLabs & SFX
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={buyingPackId === pack.id}
                    onClick={() => handleBuy(pack)}
                    className={`mt-8 w-full rounded-md border-2 px-4 py-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                      featured
                        ? 'border-[#0060CC] bg-[#0060CC] text-white hover:border-[#004BA3] hover:bg-[#004BA3]'
                        : 'border-[#111214] bg-transparent text-[#111214] hover:bg-[#111214] hover:text-[#F4F2EC]'
                    }`}
                  >
                    {buyingPackId === pack.id ? 'Opening checkout…' : `Get ${pack.credits} credits`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Partner strip ruled into pricing footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#111214] bg-[#ECE9E0] px-6 py-4 sm:px-9">
            <p className="text-sm font-semibold text-[#111214]">
              Post Shorts daily? Share your personal{' '}
              <code className="font-mono-tech text-xs font-bold text-[#0060CC]">?ref=CODE</code> link and earn{' '}
              <strong>20% commission</strong> on every pack sold.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('partner')}
              className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#F4F2EC] px-4 py-2 text-xs font-bold text-[#111214] transition-colors hover:bg-[#111214] hover:text-[#F4F2EC]"
            >
              Partner Portal
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* EDITORIAL FAQ */}
        <section id="faq" className="border-b-2 border-[#111214] bg-[#F4F2EC] px-6 py-10 sm:px-9">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.65fr_1.35fr]">
            <div>
              <h2 className="font-display text-3xl tracking-[-0.03em] text-[#111214] uppercase">
                Questions & specs
              </h2>
              <p className="mt-2 text-sm text-[#484A52]">
                Straight answers on local rendering, neural voices, parkour clips, and credit billing.
              </p>
            </div>

            <div className="divide-y-2 divide-[#111214]/15 border-y-2 border-[#111214]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-bold text-[#111214] sm:text-base"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#484A52] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-[#484A52]">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ANCHORED DARK STUDIO CLOSE (FOOTER) WITH CRISP PHYSICAL SLATE BASE EDGE */}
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
              onClick={() => onNavigate('studio')}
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
