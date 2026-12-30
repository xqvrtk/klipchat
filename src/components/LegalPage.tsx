import { ArrowLeft } from 'lucide-react';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface LegalPageProps {
  doc: 'terms' | 'privacy' | 'refunds';
  onNavigate: (view: AppView, hash?: string) => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';
const UPDATED_DATE = 'December 30, 2026';

export function LegalPage({ doc, onNavigate }: LegalPageProps) {
  return (
    <div className="mx-auto max-w-[1160px] space-y-6 px-4 pt-6 pb-16 sm:px-6 sm:pt-9">
      <main className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] shadow-[var(--kc-shadow-card)]">
        {/* Header & Doc Switcher */}
        <section className="border-b border-[var(--kc-border)] px-6 py-7 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to KlipChat
            </button>

            <div className="inline-flex flex-wrap gap-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-input)] p-1">
              {(
                [
                  { id: 'terms', label: 'Terms of Service' },
                  { id: 'privacy', label: 'Privacy Policy' },
                  { id: 'refunds', label: 'Refund Policy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    doc === tab.id
                      ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                      : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <h1 className="font-display mt-6 text-3xl tracking-[-0.03em] text-[var(--kc-ink)] sm:text-4xl">
            {doc === 'terms'
              ? 'Terms of Service'
              : doc === 'privacy'
                ? 'Privacy Policy'
                : 'Refund & Credit Policy'}
          </h1>
          <p className="font-mono-tech mt-2 text-xs text-[var(--kc-muted)]">
            Last updated: {UPDATED_DATE} · Contact: {SUPPORT_EMAIL}
          </p>
        </section>

        {/* Body */}
        <article className="max-w-3xl space-y-6 px-6 py-8 text-sm leading-relaxed text-[var(--kc-body)] sm:px-10 sm:py-10">
          {doc === 'terms' && (
            <>
              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">1. Use of KlipChat</h2>
                <p>
                  KlipChat is a browser-based 2D canvas texting-story video editor for creating short-form vertical
                  videos for YouTube Shorts, TikTok, Instagram Reels, and similar platforms. By creating an account or
                  exporting videos, you agree to these Terms.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">2. Content Ownership & Rights</h2>
                <p>
                  You retain 100% ownership and full commercial rights to every script you write and every video you
                  export with KlipChat, including monetized channels. You are solely responsible for ensuring your
                  scripts, uploaded images, background gameplay clips, and audio comply with applicable copyright laws
                  and platform guidelines.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">3. Acceptable Use</h2>
                <p>
                  You may not use KlipChat to impersonate real individuals maliciously, fabricate defamatory evidence,
                  harass others, or violate third-party intellectual property rights. Fictional storytelling content
                  should follow the disclosure and content rules of the platform where you publish it.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">4. Credits & Third-Party APIs</h2>
                <p>
                  Export credits are purchased as one-time packs with no recurring subscription and never expire. Voice
                  synthesis is powered by your own ElevenLabs API key directly from your browser; usage of ElevenLabs
                  is governed by your agreement with ElevenLabs.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">5. Partner & Affiliate Program</h2>
                <p>
                  Registered partners earn a 20% commission on qualifying credit pack purchases made through their
                  personal referral link. Self-referrals, fraudulent chargebacks, or spam distribution void pending
                  commissions.
                </p>
              </section>
            </>
          )}

          {doc === 'privacy' && (
            <>
              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">1. Local-First Processing</h2>
                <p>
                  Your scripts, uploaded photos, custom background clips, and exported videos are rendered locally
                  inside your web browser on your device (macOS, Windows, Linux, or mobile). KlipChat does not upload
                  your raw media files or finished exports to our servers.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">2. Your ElevenLabs API Key</h2>
                <p>
                  If you enter an ElevenLabs API key in Studio, it is stored exclusively in your browser&apos;s{' '}
                  <code className="font-mono-tech text-xs text-[var(--kc-ink)]">localStorage</code> and sent directly
                  from your browser to{' '}
                  <code className="font-mono-tech text-xs text-[var(--kc-ink)]">api.elevenlabs.io</code>. Your API key
                  is never transmitted to or stored on KlipChat&apos;s servers.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">3. Account, Billing & Referrals</h2>
                <p>
                  When you sign in, we store your email address, display name, credit balance, feature poll vote, and
                  referral code in our database (Supabase) solely to run your account. Payment details are handled
                  exclusively by our Merchant of Record / payment processor (Creem, Stripe, or Paystack) — KlipChat
                  never sees or stores card numbers.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">4. Data Deletion & Contact</h2>
                <p>
                  You can clear local drafts and your API key anytime by clearing site storage in your browser. To
                  request permanent deletion of your account data, email{' '}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-semibold text-[var(--kc-accent-text)] hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </>
          )}

          {doc === 'refunds' && (
            <>
              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">1. Non-Expiring One-Time Credits</h2>
                <p>
                  KlipChat uses one-time credit packs — never recurring monthly subscriptions. Credits remain in your
                  account indefinitely until used.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">2. Zero Charges on Failed Renders</h2>
                <p>
                  An export credit is only deducted once your browser finishes encoding and prepares your downloadable
                  video file. Cancelled or interrupted exports do not consume credits.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">3. 7-Day Refund Window</h2>
                <p>
                  If you purchased a credit pack within the last 7 days and have not used any credits from that pack (or
                  experienced a verified technical export issue on a supported browser), email{' '}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-semibold text-[var(--kc-accent-text)] hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>{' '}
                  with your order receipt email for a full refund.
                </p>
              </section>
            </>
          )}
        </article>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
