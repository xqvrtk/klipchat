import { Check, Copy, DollarSign, Link2, Users } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface PartnerPageProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

export function PartnerPage({ onNavigate }: PartnerPageProps) {
  const { profile, referralStats, openAuthModal } = useAuth();
  const [copied, setCopied] = useState(false);
  const [monthlyBuyers, setMonthlyBuyers] = useState(120);

  const avgPackUsd = 9.99;
  const estMonthlyCommission = monthlyBuyers * avgPackUsd * 0.2;

  const refLink =
    referralStats?.referralLink ??
    (typeof window !== 'undefined' ? `${window.location.origin}/?ref=YOURCODE` : 'https://klipchat.app/?ref=YOURCODE');

  const copyLink = async () => {
    if (!profile) {
      openAuthModal('Sign in to generate your unique 20% affiliate referral link.');
      return;
    }
    await navigator.clipboard.writeText(refLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-[1220px] space-y-6 px-4 pt-6 pb-16 sm:space-y-8 sm:px-6 sm:pt-9">
      {/* Header & Referral Link Card */}
      <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 shadow-[var(--kc-shadow-card)] sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-4xl">
              20% Partner Program
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--kc-body)] sm:text-base">
              Drop your personal <code className="font-mono-tech text-xs text-[var(--kc-ink)]">?ref=CODE</code> link in
              your Shorts bio or pinned comment. Every pack purchased through your link pays{' '}
              <strong className="text-[var(--kc-ink)]">20% commission</strong>, tracked automatically in Supabase.
            </p>
          </div>
          <span className="rounded-full border border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] px-3.5 py-1.5 font-mono-tech text-xs font-semibold text-[var(--kc-accent-text)]">
            20% flat commission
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
              value={profile ? refLink : 'Sign in to generate your personal ?ref=CODE link'}
              aria-label="Your affiliate referral URL"
              className="flex-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-input)] px-4 py-2.5 font-mono-tech text-xs text-[var(--kc-ink)]"
            />
            <button
              type="button"
              onClick={copyLink}
              className="kc-btn-primary inline-flex items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {!profile ? 'Get My Link' : copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>

          {profile && (
            <p className="mt-2.5 text-xs text-[var(--kc-muted)]">
              Active code: <strong className="font-mono-tech text-[var(--kc-ink)]">{profile.referralCode}</strong>
            </p>
          )}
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
            ${((referralStats?.totalEarnedCents ?? 0) / 100).toFixed(2)}
          </p>
        </div>
      </section>

      {/* Payout Calculator */}
      <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[var(--kc-ink)]">20% Payout Calculator</h2>
            <p className="mt-1 text-sm text-[var(--kc-body)]">
              Based on the $9.99 Creator Pack average order ($2.00 commission per buyer).
            </p>
          </div>
          <div className="text-right tabular-nums">
            <span className="block font-display text-4xl text-[var(--kc-accent-text)]">
              ${estMonthlyCommission.toFixed(0)}/mo
            </span>
            <span className="text-xs text-[var(--kc-muted)]">{monthlyBuyers} referred pack purchases</span>
          </div>
        </div>

        <div className="mt-5">
          <input
            type="range"
            min={10}
            max={1000}
            step={10}
            value={monthlyBuyers}
            onChange={(e) => setMonthlyBuyers(Number(e.target.value))}
            aria-label="Estimated monthly referred purchases"
            className="w-full"
          />
          <div className="mt-2 flex justify-between font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums">
            <span>10 sales ($20)</span>
            <span className="hidden sm:inline">250 sales ($500)</span>
            <span className="hidden sm:inline">500 sales ($1,000)</span>
            <span>1,000 sales ($2,000)</span>
          </div>
        </div>
      </section>

      {/* Referral Ledger */}
      <section className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] p-6 sm:p-9">
        <h2 className="text-lg font-semibold text-[var(--kc-ink)]">Referral Ledger</h2>
        {!referralStats || referralStats.recentReferrals.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--kc-body)]">
            No referrals recorded yet. Share your link in your texting stories to start tracking signups and 20%
            commissions here.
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

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
