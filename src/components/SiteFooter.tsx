import { ArrowRight } from 'lucide-react';
import { KlipChatLogo } from './KlipChatLogo';
import type { AppView } from './Navbar';

interface SiteFooterProps {
  onNavigate: (view: AppView, hash?: string) => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app';

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer className="border-b-[5px] border-[#F4F2EC] bg-[#171920] px-6 py-8 text-[#F4F2EC] sm:px-9">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto] md:items-start">
        <div className="space-y-2.5">
          <KlipChatLogo size={24} surface="dark" />
          <p className="max-w-xs text-xs leading-relaxed font-medium text-[#A3AAB6]">
            Local 60fps browser texting-story studio built for YouTube Shorts, TikTok & Instagram Reels. Works on
            macOS, Windows, and Linux.
          </p>
          <p className="font-mono-tech text-[11px] text-[#8E96A4]">
            © {new Date().getFullYear()} KlipChat · All rights reserved
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <span className="font-display block text-[11px] tracking-[0.04em] text-[#F4F2EC] uppercase">
            Product
          </span>
          <div className="flex flex-col items-start gap-1.5 text-[#A3AAB6]">
            <button type="button" onClick={() => onNavigate('studio')} className="hover:text-white">
              Studio Editor
            </button>
            <button type="button" onClick={() => onNavigate('how-it-works')} className="hover:text-white">
              How it works
            </button>
            <button type="button" onClick={() => onNavigate('landing', '#pricing')} className="hover:text-white">
              Credit Slips
            </button>
            <button type="button" onClick={() => onNavigate('partner')} className="hover:text-white">
              Partner Program (20%)
            </button>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <span className="font-display block text-[11px] tracking-[0.04em] text-[#F4F2EC] uppercase">
            Legal & Support
          </span>
          <div className="flex flex-col items-start gap-1.5 text-[#A3AAB6]">
            <button type="button" onClick={() => onNavigate('terms')} className="hover:text-white">
              Terms of Service
            </button>
            <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-white">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onNavigate('refunds')} className="hover:text-white">
              Refund & Credit Policy
            </button>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-mono-tech text-[11px] hover:text-white">
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        <div className="flex md:justify-end">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-2 rounded border border-white/15 bg-[#0060CC] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
          >
            Launch Studio
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
