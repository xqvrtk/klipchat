import { ArrowRight, Check, ChevronDown, Play } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CREDIT_PACKS, getActivePaymentProvider } from '../lib/payments';
import type { CreditPack } from '../types/klipchat';
import { FeaturePollSection } from './FeaturePollSection';
import { HERO_DEMO_CUES, HeroCanvasPreview } from './HeroCanvasPreview';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface LandingPageProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const FAQS = [
  {
    q: 'How do ElevenLabs AI voices work?',
    a: 'Paste your own ElevenLabs API key inside Studio → Voice & Audio and click Load voices. Your key stays strictly in your browser and goes straight to ElevenLabs with zero markup — cached per line in IndexedDB, with Eleven v3 automatically shouting ALL-CAPS lines.',
  },
  {
    q: 'Do I need to pay a monthly subscription?',
    a: 'Never. Credit packs are one-time purchases that never expire, and a credit is only deducted after a finished video file is created.',
  },
  {
    q: 'How do I use a 1-hour Minecraft parkour clip without repeating the same jump?',
    a: 'Pick from the built-in 60fps parkour clips or upload your own long video in Studio → Background, then click Randomize Start to jump straight to a fresh biome for every Short.',
  },
  {
    q: 'Does exporting work on macOS, Windows, Linux, and low-RAM laptops?',
    a: 'Yes. Exports run locally inside your browser with zero uploads: choose 720p · 30fps for ultra-fast low-RAM rendering, 1080p · 30/60fps for crisp HD, or 4K · 60fps on desktop and Apple Silicon.',
  },
  {
    q: 'How does the 20% partner referral link work?',
    a: 'Every account gets a personal ?ref=CODE link on the Partners page. Referred signups and pack purchases automatically record 20% commission to your ledger in Supabase.',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { purchasePack } = useAuth();
  const [seekSignal, setSeekSignal] = useState<{ timeSec: number; nonce: number } | null>(null);
  const [activeCueMsgId, setActiveCueMsgId] = useState<string>('c1');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [checkoutToast, setCheckoutToast] = useState<string | null>(null);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);

  const provider = getActivePaymentProvider();
  const providerLabel: Record<string, string> = {
    creem: 'Creem',
    polar: 'Polar',
    stripe: 'Stripe',
    lemonsqueezy: 'Lemon Squeezy',
    paystack: 'Paystack',
  };

  const handleBuy = async (pack: CreditPack) => {
    setCheckoutToast(null);
    setBuyingPackId(pack.id);
    const res = await purchasePack(pack);
    setBuyingPackId(null);
    if (res.message) setCheckoutToast(res.message);
  };

  return (
    <div className="mx-auto max-w-[1220px] space-y-8 px-4 pt-6 pb-16 sm:space-y-10 sm:px-6 sm:pt-9">
      {/* Subtle Verified Spec Ribbon */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface)] font-mono-tech text-[11px] lg:grid-cols-4">
        <div className="flex flex-col items-start gap-0.5 border-r border-b border-[var(--kc-border)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-4 lg:border-b-0">
          <span className="text-[var(--kc-muted)]">FORMAT</span>
          <span className="font-semibold text-[var(--kc-ink)]">9:16 Vertical</span>
        </div>
        <div className="flex flex-col items-start gap-0.5 border-b border-[var(--kc-border)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-4 lg:border-r lg:border-b-0">
          <span className="text-[var(--kc-muted)]">EXPORT</span>
          <span className="font-semibold text-[var(--kc-ink)] tabular-nums">720p · 1080p · 4K</span>
        </div>
        <div className="flex flex-col items-start gap-0.5 border-r border-[var(--kc-border)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-4">
          <span className="text-[var(--kc-muted)]">VOICES</span>
          <span className="font-semibold text-[var(--kc-ink)]">Eleven v3 · BYOK</span>
        </div>
        <div className="flex flex-col items-start gap-0.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-4">
          <span className="text-[var(--kc-muted)]">WATERMARK</span>
          <span className="font-semibold text-[var(--kc-ok-text)]">None · Clean</span>
        </div>
      </div>

      {/* HERO WORKSPACE CARD + RECESSED 9:16 MONITOR */}
      <section className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] shadow-[var(--kc-shadow-card)]">
        <div className="grid grid-cols-1 lg:grid-cols-[1.22fr_0.78fr]">
          {/* Left Content */}
          <div className="flex flex-col justify-between border-b border-[var(--kc-border)] p-6 sm:p-10 lg:border-r lg:border-b-0">
            <div>
              <h1 className="font-display text-4xl leading-[1.04] tracking-[-0.035em] text-[var(--kc-ink)] sm:text-5xl xl:text-[58px]">
                Texting Shorts,
                <br />
                rendered in 60 seconds.
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--kc-body)] sm:mt-5 sm:text-base">
                Paste a raw dialogue script, switch between iMessage, WhatsApp, Instagram, and Snapchat, pair with
                Eleven v3 shouting voices, viral SFX, and real 60fps parkour clips — export locally right in your
                browser.
              </p>

              {/* Interactive Live Cue Panel */}
              <div className="mt-6 overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)]">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--kc-border)] px-4 py-2.5 text-xs">
                  <span className="font-semibold text-[var(--kc-ink)]">Click any line to jump the preview</span>
                  <span className="font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums">
                    01:00 sample
                  </span>
                </div>
                <div className="divide-y divide-[var(--kc-border)]">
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
                        className={`grid w-full grid-cols-[68px_1fr_auto] items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors sm:grid-cols-[82px_1fr_56px] sm:gap-3 sm:px-4 ${
                          active
                            ? 'bg-[var(--kc-accent-soft)]'
                            : 'hover:bg-[var(--kc-surface-3)]/70'
                        }`}
                      >
                        <span
                          className={`font-mono-tech text-[11px] font-semibold ${
                            row.role === 'sender' ? 'text-[var(--kc-accent-text)]' : 'text-[var(--kc-muted)]'
                          }`}
                        >
                          {row.speakerTag}
                        </span>
                        <span className="truncate text-xs font-medium text-[var(--kc-ink)] sm:text-sm">
                          {row.text}
                        </span>
                        <span className="text-right font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums">
                          {row.timeLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-7">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <button
                  id="primary-cta"
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="kc-btn-primary group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-3 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current transition-transform duration-200 group-hover:scale-110" />
                  Open Studio — Free
                </button>
                <a
                  href="#poll"
                  className="kc-btn-secondary group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-5 py-3 text-sm font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] sm:w-auto"
                >
                  Vote for +1 Free Credit
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </a>
              </div>

              <p className="mt-3.5 text-xs text-[var(--kc-muted)]">
                1 free export on signup · credits deduct only after render finishes · no monthly subscription
              </p>
            </div>
          </div>

          {/* Right Recessed Calibrated Dark Monitor Bay */}
          <aside className="flex flex-col items-center justify-center bg-[var(--kc-monitor-bg)] px-6 py-9 sm:px-8">
            <HeroCanvasPreview seekSignal={seekSignal} onActiveCueId={setActiveCueMsgId} />
          </aside>
        </div>
      </section>

      {/* CONNECTED 3-STAGE WORKFLOW STRIP */}
      <section className="grid grid-cols-1 divide-y divide-[var(--kc-border)] overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="flex flex-col justify-between p-6 sm:p-7">
          <div>
            <h2 className="text-base font-semibold text-[var(--kc-ink)]">01. Script & multi-chat cuts</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
              Paste raw ChatGPT or Claude scripts with{' '}
              <code className="font-mono-tech text-xs text-[var(--kc-ink)]">[CHAT: Mom]</code> cuts and{' '}
              <code className="font-mono-tech text-xs text-[var(--kc-ink)]">[IMG: photo.jpg]</code> drops, or click
              bubbles directly to edit.
            </p>
          </div>
          <p className="mt-5 border-t border-[var(--kc-border)] pt-3 font-mono-tech text-[11px] text-[var(--kc-muted)]">
            A:/B: · [CHAT:] · [TONE: shout] · [SFX:]
          </p>
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-7">
          <div>
            <h2 className="text-base font-semibold text-[var(--kc-ink)]">02. Eleven v3 voices, SFX & parkour</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
              Connect your own ElevenLabs API key directly in your browser for expressive ALL-CAPS shouting, layer
              messenger pops and Vine Booms, and pick a real 60fps parkour clip.
            </p>
          </div>
          <p className="mt-5 border-t border-[var(--kc-border)] pt-3 font-mono-tech text-[11px] text-[var(--kc-muted)]">
            BYOK ElevenLabs · IndexedDB cache
          </p>
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-7">
          <div>
            <h2 className="text-base font-semibold text-[var(--kc-ink)]">03. Fast local browser export</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--kc-body)]">
              Hardware-friendly WebCodecs rendering with{' '}
              <code className="font-mono-tech text-xs text-[var(--kc-ink)]">OfflineAudioContext</code> mixing outputs
              crisp 720p, 1080p, or 4K videos straight on your device.
            </p>
          </div>
          <p className="mt-5 border-t border-[var(--kc-border)] pt-3 font-mono-tech text-[11px] text-[var(--kc-muted)]">
            macOS · Windows · Linux · No uploads
          </p>
        </div>
      </section>

      {/* ROADMAP BALLOT (+1 FREE CREDIT) */}
      <FeaturePollSection />

      {/* ONE-TIME CREDIT PACKS (#pricing) */}
      <section
        id="pricing"
        className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)] sm:p-9"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl tracking-[-0.025em] text-[var(--kc-ink)] sm:text-3xl">
              One-time credit packs. No subscriptions.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--kc-body)]">
              Start with 1 free export on signup plus 1 bonus credit from the poll above. Credits never expire and
              exports ship clean with no watermark.
            </p>
          </div>
          <span className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-1.5 font-mono-tech text-[11px] font-medium text-[var(--kc-body)]">
            {provider === 'demo' ? 'One-time USD packs' : `Secured by ${providerLabel[provider] ?? provider}`}
          </span>
        </div>

        {checkoutToast && (
          <div className="mt-5 rounded-xl border border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--kc-accent-text)]">
            {checkoutToast}
          </div>
        )}

        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
          {CREDIT_PACKS.map((pack) => {
            const featured = Boolean(pack.badge);
            return (
              <div
                key={pack.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
                  featured
                    ? 'border-[var(--kc-accent-border)] bg-[var(--kc-surface-2)]'
                    : 'border-[var(--kc-border)] bg-[var(--kc-bg-elevated)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[var(--kc-ink)]">{pack.name}</h3>
                    {pack.badge ? (
                      <span className="rounded-full bg-[var(--kc-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--kc-accent-text)]">
                        {pack.badge}
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--kc-muted)]">One-time</span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline gap-2.5 tabular-nums">
                    <span className="font-display text-4xl tracking-[-0.03em] text-[var(--kc-ink)]">
                      ${pack.priceUsd.toFixed(2)}
                    </span>
                    <span className="font-mono-tech text-xs text-[var(--kc-muted)]">{pack.perExportLabel}</span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--kc-body)]">{pack.description}</p>

                  <div className="my-5 border-t border-[var(--kc-border)]" />

                  <ul className="space-y-2.5 text-xs text-[var(--kc-body)]">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[var(--kc-accent-text)]" />
                      <span className="tabular-nums">
                        <strong className="text-[var(--kc-ink)]">{pack.credits} export credits</strong> — never expire
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[var(--kc-accent-text)]" />
                      720p, 1080p & 4K local browser export
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[var(--kc-accent-text)]" />
                      All 5 messenger themes + Eleven v3 & SFX
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={buyingPackId === pack.id}
                  onClick={() => handleBuy(pack)}
                  className={`mt-7 w-full rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                    featured
                      ? 'kc-btn-primary bg-[var(--kc-accent)] text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]'
                      : 'kc-btn-secondary border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]'
                  }`}
                >
                  {buyingPackId === pack.id ? 'Opening checkout…' : `Get ${pack.credits} credits`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Partner callout bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-5 py-4">
          <p className="text-sm text-[var(--kc-body)]">
            Post Shorts daily? Share your{' '}
            <code className="font-mono-tech text-xs font-semibold text-[var(--kc-accent-text)]">?ref=CODE</code> link
            and earn <strong className="text-[var(--kc-ink)]">20% commission</strong> on every pack sold.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('partner')}
            className="kc-btn-secondary group inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] px-4 py-2 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]"
          >
            Partner Portal
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </section>

      {/* FAQ */}
      <section
        id="faq"
        className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.62fr_1.38fr]">
          <div>
            <h2 className="font-display text-2xl tracking-[-0.025em] text-[var(--kc-ink)] sm:text-3xl">
              Questions & specs
            </h2>
            <p className="mt-2 text-sm text-[var(--kc-body)]">
              Straight answers on local browser rendering, ElevenLabs BYOK voices, parkour clips, and credit billing.
            </p>
          </div>

          <div className="divide-y divide-[var(--kc-border)] border-y border-[var(--kc-border)]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-[var(--kc-ink)] sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--kc-muted)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && <p className="pb-4 text-sm leading-relaxed text-[var(--kc-body)]">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
