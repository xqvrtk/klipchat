import { ArrowRight, Check, Copy, DollarSign, Link2, Lock, Mail, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface PartnerPageProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const MIN_PAYOUT_USD = 20;
const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';

export function PartnerPage({ onNavigate }: PartnerPageProps) {
  const { profile, referralStats, openAuthModal, updatePayoutEmail } = useAuth();
  const [copied, setCopied] = useState(false);
  const [payoutInput, setPayoutInput] = useState(profile?.payoutEmail ?? profile?.email ?? '');
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutMsg, setPayoutMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setPayoutInput(profile.payoutEmail ?? profile.email ?? '');
    }
  }, [profile]);

  const isUnlocked = Boolean(profile?.hasPurchased);
  const refLink =
    referralStats?.referralLink ??
    (typeof window !== 'undefined' && profile
      ? `${window.location.origin}/?ref=${profile.referralCode}`
      : '');

  const earnedUsd = (referralStats?.totalEarnedCents ?? 0) / 100;
  const pendingUsd = (referralStats?.pendingCents ?? 0) / 100;
  const payoutProgressPct = Math.min(100, Math.round((pendingUsd / MIN_PAYOUT_USD) * 100));
  const canRequestPayout = pendingUsd >= MIN_PAYOUT_USD && Boolean(profile?.payoutEmail);

  const copyLink = async () => {
    if (!refLink) return;
    await navigator.clipboard.writeText(refLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSavePayoutEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutMsg(null);
    setSavingPayout(true);
    const res = await updatePayoutEmail(payoutInput);
    setSavingPayout(false);
    if (res.ok) {
      setPayoutMsg({ ok: true, text: 'Payout email saved.' });
    } else {
      setPayoutMsg({ ok: false, text: res.error || 'Could not save payout email.' });
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 px-4 pt-6 pb-16 sm:space-y-8 sm:px-6 sm:pt-9">
      {!isUnlocked ? (
        /* Locked View — Buyers-Only Gate */
        <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)] sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] text-[var(--kc-accent-text)]">
              <Lock className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-1 font-mono-tech text-xs font-semibold text-[var(--kc-body)]">
              Customers only · 20% commission
            </span>
          </div>

          <h1 className="font-display mt-5 text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-4xl">
            Partner Program unlocks after your first credit pack.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--kc-body)] sm:text-base">
            We keep our affiliate program restricted to real KlipChat creators who actually use the tool. Buy any
            one-time pack (starting at $4.99) to unlock your personal referral link and earn{' '}
            <strong className="text-[var(--kc-ink)]">20%</strong> on every pack bought through it.
          </p>

          <div className="mt-7 grid grid-cols-1 divide-y divide-[var(--kc-border)] overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-accent-text)]">01 · Unlock</span>
              <p className="mt-1.5 text-sm font-semibold text-[var(--kc-ink)]">Buy any credit pack</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--kc-body)]">
                Your personal <code className="font-mono-tech text-[var(--kc-ink)]">?ref=CODE</code> link activates
                automatically right after checkout.
              </p>
            </div>
            <div className="p-5">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-accent-text)]">02 · Share</span>
              <p className="mt-1.5 text-sm font-semibold text-[var(--kc-ink)]">Earn 20% per pack</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--kc-body)]">
                Every referred buyer who purchases credits adds 20% to your balance automatically via webhook.
              </p>
            </div>
            <div className="p-5">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-accent-text)]">03 · Payout</span>
              <p className="mt-1.5 text-sm font-semibold text-[var(--kc-ink)]">$20 minimum payout</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--kc-body)]">
                Save your PayPal, Wise, or bank payout email and request withdrawal once your balance hits $20 USD.
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onNavigate('landing', '#pricing')}
              className="kc-btn-primary group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] sm:w-auto"
            >
              View Credit Packs (from $4.99)
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            {!profile ? (
              <button
                type="button"
                onClick={() => openAuthModal('Sign in to check your Partner Program access.')}
                className="kc-btn-secondary inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-5 py-2.5 text-sm font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] sm:w-auto"
              >
                Already bought a pack? Sign in
              </button>
            ) : (
              <span className="text-xs text-[var(--kc-muted)]">
                Signed in as <strong className="font-mono-tech text-[var(--kc-ink)]">{profile.email}</strong> · no
                pack purchased yet
              </span>
            )}
          </div>
        </section>
      ) : (
        /* Unlocked Customer Partner Desk */
        <>
          <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)] sm:p-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h1 className="font-display text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-4xl">
                  Partner Desk
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--kc-body)] sm:text-base">
                  Share your personal link in your Shorts bio or pinned comments. Every pack bought through it credits{' '}
                  <strong className="text-[var(--kc-ink)]">20%</strong> to your payout balance automatically.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3.5 py-1.5 font-mono-tech text-xs font-semibold text-[var(--kc-ok-text)]">
                <Check className="h-3.5 w-3.5" />
                Unlocked · 20% rate
              </span>
            </div>

            <div className="mt-7 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--kc-ink)]">
                <Link2 className="h-4 w-4 text-[var(--kc-accent-text)]" />
                <span>Your Personal Referral Link</span>
              </div>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={refLink}
                  aria-label="Your affiliate referral URL"
                  className="flex-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-input)] px-4 py-2.5 font-mono-tech text-xs text-[var(--kc-ink)]"
                />
                <button
                  type="button"
                  onClick={copyLink}
                  className="kc-btn-primary inline-flex items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              <p className="mt-2.5 text-xs text-[var(--kc-muted)]">
                Active code: <strong className="font-mono-tech text-[var(--kc-ink)]">{profile?.referralCode}</strong>
              </p>
            </div>
          </section>

          {/* Connected 3-Column Metrics Strip */}
          <section className="grid grid-cols-1 divide-y divide-[var(--kc-border)] overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-6 sm:p-7">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--kc-muted)]">
                <span>Referred Signups</span>
                <Users className="h-4 w-4 text-[var(--kc-accent-text)]" />
              </div>
              <p className="mt-3 font-display text-4xl text-[var(--kc-ink)] tabular-nums">
                {referralStats?.signupsCount ?? 0}
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--kc-muted)]">
                <span>Paid Conversions</span>
                <Check className="h-4 w-4 text-[var(--kc-ok-text)]" />
              </div>
              <p className="mt-3 font-display text-4xl text-[var(--kc-ink)] tabular-nums">
                {referralStats?.conversionsCount ?? 0}
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--kc-muted)]">
                <span>Total Earned</span>
                <DollarSign className="h-4 w-4 text-[var(--kc-accent-text)]" />
              </div>
              <p className="mt-3 font-display text-4xl text-[var(--kc-accent-text)] tabular-nums">
                ${earnedUsd.toFixed(2)}
              </p>
            </div>
          </section>

          {/* Payout Email & $20 Minimum Threshold */}
          <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[var(--kc-ink)]">Payout settings</h2>
                <p className="mt-1 text-sm text-[var(--kc-body)]">
                  Minimum payout is <strong className="text-[var(--kc-ink)]">$20.00 USD</strong> via PayPal or Wise.
                  Save the email where you want payouts sent.
                </p>
              </div>
              <span className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-1 font-mono-tech text-xs font-semibold text-[var(--kc-ink)] tabular-nums">
                ${pendingUsd.toFixed(2)} / ${MIN_PAYOUT_USD.toFixed(2)}
              </span>
            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--kc-input)]">
              <div
                className="h-full rounded-full bg-[var(--kc-accent)] transition-all duration-300"
                style={{ width: `${payoutProgressPct}%` }}
              />
            </div>

            <form onSubmit={handleSavePayoutEmail} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--kc-muted)]" />
                <input
                  type="email"
                  required
                  value={payoutInput}
                  onChange={(e) => setPayoutInput(e.target.value)}
                  placeholder="your-paypal-or-wise@email.com"
                  aria-label="Payout email address"
                  className="w-full rounded-full border border-[var(--kc-border)] bg-[var(--kc-input)] py-2.5 pr-4 pl-10 text-xs text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingPayout}
                className="kc-btn-secondary inline-flex items-center justify-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-5 py-2.5 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] disabled:opacity-50"
              >
                {savingPayout ? 'Saving…' : 'Save Payout Email'}
              </button>
              {canRequestPayout && (
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                    `KlipChat Partner Payout Request (${profile?.referralCode})`,
                  )}&body=${encodeURIComponent(
                    `Account email: ${profile?.email}\nReferral code: ${profile?.referralCode}\nPayout email: ${profile?.payoutEmail}\nPending balance: $${pendingUsd.toFixed(2)} USD`,
                  )}`}
                  className="kc-btn-primary inline-flex items-center justify-center rounded-full bg-[var(--kc-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                >
                  Request Payout
                </a>
              )}
            </form>

            {payoutMsg && (
              <p
                className={`mt-2.5 text-xs font-semibold ${
                  payoutMsg.ok ? 'text-[var(--kc-ok-text)]' : 'text-[var(--kc-err-text)]'
                }`}
              >
                {payoutMsg.text}
              </p>
            )}
          </section>

          {/* Referral Ledger */}
          <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
            <h2 className="text-lg font-semibold text-[var(--kc-ink)]">Referral Ledger</h2>
            {!referralStats || referralStats.recentReferrals.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--kc-body)]">
                No referrals recorded yet. Share your link to start tracking signups and 20% commissions here.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--kc-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kc-border)] bg-[var(--kc-input)] font-mono-tech text-[var(--kc-ink)] tabular-nums">
                    {referralStats.recentReferrals.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 text-[var(--kc-body)]">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 font-sans capitalize">{r.status.replace('_', ' ')}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[var(--kc-accent-text)]">
                          ${(r.commissionCents / 100).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
