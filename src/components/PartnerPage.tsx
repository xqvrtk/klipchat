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
    <div className="mx-auto max-w-[1380px] px-3 pb-12 sm:px-6">
      <main className="kc-sheet overflow-hidden border-x-2 border-b-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[-1px_0_0_rgba(255,255,255,0.22),1px_0_0_rgba(255,255,255,0.22),0_1px_0_rgba(255,255,255,0.26),0_28px_80px_rgba(0,0,0,0.65)]">
        {/* Header block */}
        <section className="border-b-2 border-[#111214] p-6 sm:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl leading-[0.96] tracking-[-0.03em] text-[#111214] uppercase sm:text-5xl">
                20% Partner Desk
              </h1>
              <p className="mt-3 text-base leading-relaxed text-[#484A52]">
                Drop your personal <code className="font-mono-tech text-xs text-[#111214]">?ref=CODE</code> link in your
                Shorts bio, pinned comment, or early in-chat plug. Every pack bought through your link pays{' '}
                <strong className="text-[#111214]">20% commission</strong>, tracked automatically in Supabase.
              </p>
            </div>
            <span className="rounded border-2 border-[#111214] bg-[#ECE9E0] px-3 py-1.5 text-xs font-bold text-[#111214] uppercase">
              Commission: <span className="font-mono-tech">20%</span> flat
            </span>
          </div>

          {/* Referral Link Bar */}
          <div className="mt-7 rounded-md border-2 border-[#111214] bg-[#ECE9E0] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111214] uppercase">
              <Link2 className="h-4 w-4 text-[#0060CC]" />
              <span>Your Personal Referral Link</span>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                readOnly
                value={profile ? refLink : 'Sign in to generate your personal ?ref=CODE link'}
                aria-label="Your affiliate referral URL"
                className="flex-1 rounded border-2 border-[#111214]/30 bg-white px-4 py-2.5 font-mono-tech text-xs font-medium text-[#111214]"
              />
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center justify-center gap-2 rounded border-2 border-[#111214] bg-[#0060CC] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#004BA3]"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {!profile ? 'Get My Link' : copied ? 'Copied' : 'Copy Link'}
              </button>
            </div>

            {profile && (
              <p className="mt-2.5 text-xs text-[#484A52]">
                Active code:{' '}
                <strong className="font-mono-tech text-[#111214]">{profile.referralCode}</strong>
              </p>
            )}
          </div>
        </section>

        {/* Live 3-Column Ledger Strip */}
        <section className="grid grid-cols-1 divide-y-2 divide-[#111214] border-b-2 border-[#111214] sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between text-xs font-bold text-[#5A5C64] uppercase">
              <span>Referred Signups</span>
              <Users className="h-4 w-4 text-[#0060CC]" />
            </div>
            <p className="mt-3 font-display text-4xl text-[#111214] tabular-nums">
              {referralStats?.signupsCount ?? 0}
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between text-xs font-bold text-[#5A5C64] uppercase">
              <span>Paid Conversions</span>
              <Check className="h-4 w-4 text-[#0060CC]" />
            </div>
            <p className="mt-3 font-display text-4xl text-[#111214] tabular-nums">
              {referralStats?.conversionsCount ?? 0}
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between text-xs font-bold text-[#5A5C64] uppercase">
              <span>Total Earned</span>
              <DollarSign className="h-4 w-4 text-[#0060CC]" />
            </div>
            <p className="mt-3 font-display text-4xl text-[#0060CC] tabular-nums">
              ${((referralStats?.totalEarnedCents ?? 0) / 100).toFixed(2)}
            </p>
          </div>
        </section>

        {/* Interactive 20% Payout Calculator */}
        <section className="border-b-2 border-[#111214] bg-[#ECE9E0] p-6 sm:p-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl tracking-[-0.02em] text-[#111214] uppercase">
                20% Payout Calculator
              </h2>
              <p className="mt-1 text-sm text-[#484A52]">
                Based on the $9.99 Creator Slip average order ($2.00 commission per buyer).
              </p>
            </div>
            <div className="text-right tabular-nums">
              <span className="block font-display text-4xl text-[#0060CC]">
                ${estMonthlyCommission.toFixed(0)}/mo
              </span>
              <span className="text-xs font-medium text-[#484A52]">
                {monthlyBuyers} referred pack purchases
              </span>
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
            <div className="mt-2 flex justify-between font-mono-tech text-[11px] text-[#484A52] tabular-nums">
              <span>10 sales ($20)</span>
              <span>250 sales ($500)</span>
              <span>500 sales ($1,000)</span>
              <span>1,000 sales ($2,000)</span>
            </div>
          </div>
        </section>

        {/* Recent Referrals Ledger */}
        <section className="p-6 sm:p-9">
          <h2 className="font-display text-xl text-[#111214] uppercase">Referral Ledger</h2>
          {!referralStats || referralStats.recentReferrals.length === 0 ? (
            <p className="mt-3 text-sm text-[#484A52]">
              No referrals recorded yet. Share your link in your texting stories to start tracking signups and 20%
              commissions here.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto border-2 border-[#111214]">
              <table className="w-full text-left text-xs">
                <thead className="border-b-2 border-[#111214] bg-[#ECE9E0] uppercase text-[#484A52]">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Date</th>
                    <th className="px-4 py-2.5 font-bold">Status</th>
                    <th className="px-4 py-2.5 text-right font-bold">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111214]/15 bg-white font-mono-tech text-[#111214] tabular-nums">
                  {referralStats.recentReferrals.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 text-[#484A52]">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 font-sans uppercase">{r.status.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-right font-bold text-[#0060CC]">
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
      </main>
    </div>
  );
}
