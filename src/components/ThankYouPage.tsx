import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Film,
  Loader2,
  Mail,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CREDIT_PACKS } from '../lib/payments';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface ThankYouPageProps {
  packId: string | null;
  onNavigate: (view: AppView, hash?: string) => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';

export function ThankYouPage({ packId, onNavigate }: ThankYouPageProps) {
  const { profile, referralStats, refreshProfile, openAuthModal } = useAuth();

  const pack = CREDIT_PACKS.find((p) => p.id === packId) ?? null;
  const initialCreditsRef = useRef<number | null>(profile ? profile.credits : null);

  const [syncState, setSyncState] = useState<'syncing' | 'ready'>('syncing');
  const [refreshing, setRefreshing] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  // Track initial credits once profile loads, then detect webhook jump live
  useEffect(() => {
    if (profile && initialCreditsRef.current === null) {
      initialCreditsRef.current = profile.credits;
    }
    if (
      profile &&
      initialCreditsRef.current !== null &&
      profile.credits > initialCreditsRef.current
    ) {
      setSyncState('ready');
    }
  }, [profile]);

  // Poll Supabase cleanly for up to 15s while Creem/Stripe webhook settles
  useEffect(() => {
    if (!profile) {
      setSyncState('ready');
      return;
    }
    let active = true;
    let attempts = 0;

    const tick = async () => {
      attempts += 1;
      await refreshProfile();
      if (!active) return;
      if (attempts >= 6) {
        setSyncState('ready');
      }
    };

    void tick();
    const interval = window.setInterval(() => {
      if (attempts >= 6) {
        window.clearInterval(interval);
        return;
      }
      void tick();
    }, 2500);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [profile, refreshProfile]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refreshProfile();
    setRefreshing(false);
    setSyncState('ready');
  };

  const handleCopyPartnerLink = async () => {
    if (!profile || !referralStats) {
      openAuthModal('Sign in to copy your personal 20% partner referral link.');
      return;
    }
    try {
      await navigator.clipboard.writeText(referralStats.referralLink);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      onNavigate('partner');
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      {/* Creem-style Verified Emerald Confirmation Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-4 py-3 text-xs text-[var(--kc-ok-text)] sm:px-5">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="font-semibold">
            Payment received
            {pack ? ` · ${pack.name} (${pack.credits} credits)` : ' · Export credits unlocked'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-ok-border)] bg-[var(--kc-surface)]/50 px-3 py-1 font-mono-tech text-[11px] font-semibold">
          {syncState === 'syncing' ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Syncing balance…
            </>
          ) : (
            <>
              <Check className="h-3 w-3" />
              Ready to export
            </>
          )}
        </span>
      </div>

      {/* Two-Column Creem Details + Sticky Summary Layout */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
        {/* Left Main Card */}
        <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)] sm:p-9">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] text-[var(--kc-ok-text)]">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <h1 className="font-display mt-5 text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-4xl">
            Thank you for your purchase
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--kc-body)] sm:text-base">
            {pack ? (
              <>
                Your <strong className="text-[var(--kc-ink)]">{pack.name}</strong> ({pack.credits} one-time export
                credits) has been confirmed. Your credits never expire and are ready to use immediately inside KlipChat
                Studio.
              </>
            ) : (
              <>
                Your credit pack purchase is confirmed. Your credits never expire and are ready to use immediately
                inside KlipChat Studio.
              </>
            )}
          </p>

          {/* Unlocked Features Panel */}
          <div className="mt-7 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-5">
            <h2 className="text-sm font-semibold text-[var(--kc-ink)]">What’s ready right now</h2>
            <ul className="mt-3.5 space-y-3 text-sm text-[var(--kc-body)]">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--kc-accent-soft)] text-[var(--kc-accent-text)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong className="text-[var(--kc-ink)]">Clean watermark-free exports</strong> in 720p, 1080p, or 4K
                  rendered locally in your browser.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--kc-accent-soft)] text-[var(--kc-accent-text)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong className="text-[var(--kc-ink)]">Zero charge on cancelled renders</strong> — credits deduct
                  strictly after a finished download is generated.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--kc-accent-soft)] text-[var(--kc-accent-text)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong className="text-[var(--kc-ink)]">Eleven v3 expressive shouting voices</strong>, messenger SFX
                  packs, viral stingers, and 60fps Minecraft parkour clips included.
                </span>
              </li>
            </ul>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="kc-btn-primary group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] sm:w-auto"
            >
              <Film className="h-4 w-4" />
              Open Studio & Export
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={handleCopyPartnerLink}
              className="kc-btn-secondary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-4.5 py-2.5 text-sm font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] sm:w-auto"
            >
              {copiedRef ? <Check className="h-4 w-4 text-[var(--kc-ok-text)]" /> : <Copy className="h-4 w-4" />}
              {copiedRef ? 'Partner Link Copied' : 'Copy 20% Partner Link'}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="w-full rounded-full px-3.5 py-2.5 text-center text-sm font-medium text-[var(--kc-body)] transition-colors hover:text-[var(--kc-ink)] sm:w-auto"
            >
              Back to Home
            </button>
          </div>
        </section>

        {/* Right Sticky Creem-style Order Summary Card */}
        <aside className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--kc-ink)]">Order Summary</h2>
            <button
              type="button"
              disabled={refreshing}
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 text-xs font-medium text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="mt-5 divide-y divide-[var(--kc-border)] text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--kc-body)]">Pack</span>
              <span className="font-semibold text-[var(--kc-ink)]">{pack ? pack.name : 'Credit Top-Up'}</span>
            </div>

            {pack && (
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--kc-body)]">Amount paid</span>
                <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
                  ${pack.priceUsd.toFixed(2)} USD
                </span>
              </div>
            )}

            {pack && (
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--kc-body)]">Credits purchased</span>
                <span className="font-mono-tech font-semibold text-[var(--kc-ok-text)] tabular-nums">
                  +{pack.credits} credits
                </span>
              </div>
            )}

            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--kc-body)]">Account</span>
              <span className="max-w-[190px] truncate font-mono-tech text-xs text-[var(--kc-ink)]">
                {profile ? profile.email : 'Sign in to view balance'}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--kc-body)]">Live balance</span>
              {profile ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] px-2.5 py-0.5 font-mono-tech text-xs font-bold text-[var(--kc-accent-text)] tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  {profile.credits} {profile.credits === 1 ? 'credit' : 'credits'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('Sign in with the email you used at checkout to view your credits.')}
                  className="text-xs font-semibold text-[var(--kc-accent-text)] hover:underline"
                >
                  Sign in →
                </button>
              )}
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--kc-body)]">Expiration</span>
              <span className="font-medium text-[var(--kc-ink)]">Never expires</span>
            </div>
          </div>

          {/* Partner Growth Callout inside Summary */}
          <div className="mt-5 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--kc-ink)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
              Earn 20% back as a Partner
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--kc-body)]">
              Drop your personal <code className="font-mono-tech text-[var(--kc-ink)]">?ref=CODE</code> link in your
              Shorts bio and earn 20% on every pack bought through it.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('partner')}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kc-accent-text)] hover:underline"
            >
              <Share2 className="h-3.5 w-3.5" />
              Open Partner Desk
            </button>
          </div>

          {/* Support recovery note */}
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-[var(--kc-muted)]">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Balance taking over 30s to update? Click <strong>Refresh</strong> above or email{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--kc-ink)] underline">
                {SUPPORT_EMAIL}
              </a>{' '}
              with your receipt email.
            </span>
          </p>
        </aside>
      </div>

      <div className="mt-14">
        <SiteFooter onNavigate={onNavigate} />
      </div>
    </div>
  );
}
