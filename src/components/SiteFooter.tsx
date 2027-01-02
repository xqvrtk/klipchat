import { ArrowRight } from 'lucide-react';
import { useSiteTheme } from '../context/SiteThemeContext';
import { KlipChatLogo } from './KlipChatLogo';
import type { AppView } from './Navbar';

interface SiteFooterProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  const { siteTheme } = useSiteTheme();

  return (
    <footer className="rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] px-6 py-8 sm:px-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.45fr_0.8fr_0.85fr_auto] md:items-start">
        <div className="space-y-3">
          <KlipChatLogo size={24} surface={siteTheme === 'dark' ? 'dark' : 'paper'} />
          <p className="max-w-xs text-xs leading-relaxed text-[var(--kc-body)]">
            Browser-based 2D chat-overlay video editor for YouTube Shorts, TikTok & Reels. Independent product — not
            affiliated with ElevenLabs, Apple, Meta, or Snap.
          </p>
          <p className="font-mono-tech text-[11px] text-[var(--kc-muted)]">
            © {new Date().getFullYear()} KlipChat · klipchat.app
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <span className="block font-semibold text-[var(--kc-ink)]">Product</span>
          <div className="flex flex-col items-start gap-2 text-[var(--kc-body)]">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Studio Editor
            </button>
            <button
              type="button"
              onClick={() => onNavigate('how-it-works')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing', '#pricing')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing', '#faq')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              FAQ & Specs
            </button>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <span className="block font-semibold text-[var(--kc-ink)]">Legal & Support</span>
          <div className="flex flex-col items-start gap-2 text-[var(--kc-body)]">
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('acceptable-use')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Acceptable Use Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('refunds')}
              className="transition-colors hover:text-[var(--kc-ink)]"
            >
              Refund & Credit Policy
            </button>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-mono-tech text-[11px] transition-colors hover:text-[var(--kc-ink)]"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        <div className="flex md:justify-end">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="kc-btn-primary group inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
          >
            Launch Studio
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
