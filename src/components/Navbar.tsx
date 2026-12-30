import { ArrowRight, Coins, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSiteTheme } from '../context/SiteThemeContext';
import { KlipChatLogo } from './KlipChatLogo';

export type AppView = 'landing' | 'how-it-works' | 'studio' | 'partner' | 'terms' | 'privacy' | 'refunds';

interface NavbarProps {
  view: AppView;
  onNavigate: (view: AppView, hash?: string) => void;
}

export function Navbar({ view, onNavigate }: NavbarProps) {
  const { profile, openAuthModal, signOut } = useAuth();
  const { siteTheme, toggleSiteTheme } = useSiteTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navClick = (target: AppView, hash?: string) => {
    setMobileOpen(false);
    onNavigate(target, hash);
  };

  const linkClass = (active: boolean) =>
    `text-sm font-semibold transition-colors ${
      active
        ? 'text-[#0060CC] underline decoration-2 underline-offset-4'
        : 'text-[#484A52] hover:text-[#111214]'
    }`;

  return (
    <div
      className={`mx-auto px-3 pt-3 sm:px-6 sm:pt-5 ${
        view === 'studio' ? 'max-w-[1580px]' : 'max-w-[1380px]'
      }`}
    >
      <header className="kc-sheet overflow-hidden border-x-2 border-t-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[-1px_0_0_rgba(255,255,255,0.22),1px_0_0_rgba(255,255,255,0.22),0_-1px_0_rgba(255,255,255,0.22)]">
        <div className="clapper-strip h-5 w-full border-b-2 border-[#111214]" />

        <div className="flex h-16 items-center justify-between border-b-2 border-[#111214] px-4 sm:px-7">
          <button
            type="button"
            onClick={() => navClick('landing')}
            className="flex items-center rounded py-1 transition-opacity hover:opacity-85"
          >
            <KlipChatLogo size={28} surface={siteTheme === 'dark' ? 'dark' : 'paper'} />
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            <button type="button" onClick={() => navClick('studio')} className={linkClass(view === 'studio')}>
              Studio
            </button>
            <button
              type="button"
              onClick={() => navClick('how-it-works')}
              className={linkClass(view === 'how-it-works')}
            >
              How it works
            </button>
            <button type="button" onClick={() => navClick('landing', '#poll')} className={linkClass(false)}>
              Feature Ballot
            </button>
            <button type="button" onClick={() => navClick('landing', '#pricing')} className={linkClass(false)}>
              Credit Slips
            </button>
            <button type="button" onClick={() => navClick('partner')} className={linkClass(view === 'partner')}>
              Partners (20%)
            </button>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {/* Site Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleSiteTheme}
              aria-label={`Switch site to ${siteTheme === 'dark' ? 'light' : 'dark'} mode`}
              title={siteTheme === 'dark' ? 'Switch to Light Call Sheet' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 rounded border border-[#111214]/35 bg-[#ECE9E0] px-2.5 py-2 text-xs font-bold text-[#111214] transition-colors hover:border-[#111214] hover:bg-white"
            >
              {siteTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{siteTheme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            {profile ? (
              <>
                <button
                  type="button"
                  onClick={() => navClick('landing', '#pricing')}
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded border border-[#111214]/25 bg-[#ECE9E0] px-2.5 py-1.5 text-[11px] font-semibold text-[#111214] tabular-nums hover:border-[#111214]"
                >
                  <Coins className="h-3.5 w-3.5 text-[#0060CC]" />
                  {profile.credits} {profile.credits === 1 ? 'credit' : 'credits'}
                </button>
                <button
                  type="button"
                  onClick={() => signOut()}
                  aria-label="Sign out"
                  className="rounded p-1.5 text-[#484A52] hover:bg-[#111214]/10 hover:text-[#111214]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="rounded border border-[#111214]/35 px-3.5 py-2 text-xs font-bold text-[#111214] transition-colors hover:border-[#111214] hover:bg-[#ECE9E0]"
              >
                Sign in
              </button>
            )}

            {view !== 'studio' && (
              <button
                type="button"
                onClick={() => navClick('studio')}
                className="inline-flex items-center gap-2 rounded bg-[#0060CC] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
              >
                Open Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={toggleSiteTheme}
              aria-label={`Switch site to ${siteTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded border border-[#111214]/30 bg-[#ECE9E0] p-1.5 text-[#111214]"
            >
              {siteTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {view !== 'studio' && (
              <button
                type="button"
                onClick={() => navClick('studio')}
                className="rounded bg-[#0060CC] px-3 py-1.5 text-xs font-bold text-white"
              >
                Studio
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="rounded border border-[#111214]/30 p-1.5 text-[#111214]"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-b-2 border-[#111214] bg-[#ECE9E0] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => navClick('studio')}
                className="rounded px-3 py-2 text-left text-sm font-semibold text-[#111214] hover:bg-[#111214]/10"
              >
                Open Studio Editor
              </button>
              <button
                type="button"
                onClick={() => navClick('how-it-works')}
                className="rounded px-3 py-2 text-left text-sm font-semibold text-[#484A52] hover:bg-[#111214]/10"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => navClick('landing', '#poll')}
                className="rounded px-3 py-2 text-left text-sm font-semibold text-[#484A52] hover:bg-[#111214]/10"
              >
                Feature Ballot (+1 Credit)
              </button>
              <button
                type="button"
                onClick={() => navClick('landing', '#pricing')}
                className="rounded px-3 py-2 text-left text-sm font-semibold text-[#484A52] hover:bg-[#111214]/10"
              >
                Credit Slips
              </button>
              <button
                type="button"
                onClick={() => navClick('partner')}
                className="rounded px-3 py-2 text-left text-sm font-semibold text-[#484A52] hover:bg-[#111214]/10"
              >
                Partners (20%)
              </button>
              <div className="mt-2 border-t border-[#111214]/15 pt-2">
                {profile ? (
                  <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                    <span className="text-[#111214] tabular-nums">
                      {profile.displayName} ·{' '}
                      <strong className="font-mono-tech">{profile.credits} cr</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        signOut();
                      }}
                      className="font-semibold text-red-700"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal();
                    }}
                    className="w-full rounded border border-[#111214] px-3 py-2 text-xs font-bold text-[#111214]"
                  >
                    Sign in
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
