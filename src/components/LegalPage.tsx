import { ArrowLeft } from 'lucide-react';
import type { AppView } from './Navbar';
import { SiteFooter } from './SiteFooter';

interface LegalPageProps {
  doc: 'terms' | 'privacy' | 'refunds' | 'acceptable-use';
  onNavigate: (view: AppView, hash?: string) => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';
const UPDATED_DATE = 'January 2, 2027';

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
                  { id: 'acceptable-use', label: 'Acceptable Use' },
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
                : doc === 'acceptable-use'
                  ? 'Acceptable Use Policy'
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
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">3. Acceptable Use & Prohibited Content</h2>
                <p>
                  By using KlipChat, you agree to comply with our{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('acceptable-use')}
                    className="font-semibold text-[var(--kc-accent-text)] hover:underline"
                  >
                    Acceptable Use Policy
                  </button>
                  . Creating or exporting NSFW, sexually explicit, sexually suggestive, non-consensual, defamatory,
                  harassing, deceptive, or fraudulent content — including fake legal/financial evidence, deepfakes, or
                  malicious impersonation of real individuals — is strictly prohibited and may result in immediate
                  account termination.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">
                  4. Independent Platform, Credits & Third-Party Audio
                </h2>
                <p>
                  KlipChat is an independent browser-based 2D canvas video editor and is not affiliated with or endorsed
                  by ElevenLabs, Apple, Meta, or Snap. KlipChat does not use generative AI image or video models;
                  optional voice narration is powered through third-party text-to-speech audio (ElevenLabs). Export
                  credits are purchased as one-time packs redeemable strictly for KlipChat exports, never expire, and
                  have no cash value outside KlipChat.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">5. Support</h2>
                <p>
                  For billing questions, technical issues, or content reports, email{' '}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-semibold text-[var(--kc-accent-text)] hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  . We respond to all customer inquiries within 3 business days.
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
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">2. Text-to-Speech Audio Processing</h2>
                <p>
                  When AI voice narration is enabled, only the short dialogue lines you synthesize are sent to our
                  text-to-speech audio endpoint (powered by ElevenLabs) to return spoken audio clips, which are cached
                  locally in your browser&apos;s IndexedDB. If you optionally supply your own ElevenLabs API key, it is
                  stored strictly in your browser&apos;s{' '}
                  <code className="font-mono-tech text-xs text-[var(--kc-ink)]">localStorage</code> and never stored
                  on KlipChat servers.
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

          {doc === 'acceptable-use' && (
            <>
              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">1. Purpose & Permitted Use</h2>
                <p>
                  KlipChat is built for fictional comedic, dramatic, and educational short-form storytelling videos.
                  KlipChat renders deterministic 2D chat overlays locally on your device and does not generate AI images
                  or AI video frames.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">2. Strictly Prohibited Content</h2>
                <p>You may never use KlipChat to create, voice, or export any content involving:</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    NSFW, pornographic, sexually explicit, or sexually suggestive material, or adult/romantic companion
                    roleplay.
                  </li>
                  <li>Child exploitation, abuse, grooming, or any harmful content involving minors.</li>
                  <li>
                    Harassment, hate speech, threats of violence, self-harm encouragement, doxxing, or bullying against
                    any individual or group.
                  </li>
                  <li>
                    Fraudulent or deceptive documents, fake financial receipts, fabricated legal/police evidence, or
                    malicious impersonation of real people, brands, or institutions.
                  </li>
                  <li>
                    Deepfakes, face-swapping, unauthorized voice cloning of real individuals, or infringement of
                    copyrights and trademarks.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-[var(--kc-ink)]">3. Enforcement & Reporting</h2>
                <p>
                  Accounts found violating this Acceptable Use Policy are subject to immediate suspension without
                  refund. To report abuse or suspected policy violations, contact{' '}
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
