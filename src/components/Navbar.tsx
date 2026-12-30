import { ArrowRight, Coins, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSiteTheme } from '../context/SiteThemeContext';
import { KlipChatLogo } from './KlipChatLogo';

export type AppView =
  | 'landing'
  | 'how-it-works'
  | 'studio'
  | 'partner'
  | 'thank-you'
  | 'terms'
  | 'privacy'
  | 'refunds';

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
    `rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-[var(--kc-surface-2)] text-[var(--kc-ink)]'
        : 'text-[var(--kc-body)] hover:bg-[var(--kc-surface-2)]/70 hover:text-[var(--kc-ink)]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--kc-border)] bg-[var(--kc-bg)]/88 backdrop-blur-md">
      <div
        className={`mx-auto flex h-16 items-center justify-between px-4 sm:px-6 ${
          view === 'studio' ? 'max-w-[1560px]' : 'max-w-[1220px]'
        }`}
      >
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => navClick('landing')}
            className="flex items-center rounded-lg py-1 transition-opacity hover:opacity-90"
          >
            <KlipChatLogo size={26} surface={siteTheme === 'dark' ? 'dark' : 'paper'} />
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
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
              Roadmap Poll
            </button>
            <button type="button" onClick={() => navClick('landing', '#pricing')} className={linkClass(false)}>
              Pricing
            </button>
            <button type="button" onClick={() => navClick('partner')} className={linkClass(view === 'partner')}>
              Partners (20%)
            </button>
          </nav>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={toggleSiteTheme}
            aria-label={`Switch site to ${siteTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={siteTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]"
          >
            {siteTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {profile ? (
            <>
              <button
                type="button"
                onClick={() => navClick('landing', '#pricing')}
                className="font-mono-tech inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] px-3.5 text-xs font-semibold text-[var(--kc-ink)] tabular-nums transition-colors hover:border-[var(--kc-border-strong)]"
              >
                <Coins className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                {profile.credits} {profile.credits === 1 ? 'credit' : 'credits'}
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="kc-btn-secondary h-9 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] px-4 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-2)]"
            >
              Sign in
            </button>
          )}

          {view !== 'studio' && (
            <button
              type="button"
              onClick={() => navClick('studio')}
              className="kc-btn-primary group inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--kc-accent)] px-4.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
            >
              Open Studio
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          {profile && (
            <button
              type="button"
              onClick={() => navClick('landing', '#pricing')}
              className="font-mono-tech inline-flex h-9 items-center gap-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] px-2.5 text-xs font-semibold text-[var(--kc-ink)] tabular-nums"
              aria-label={`${profile.credits} export credits`}
            >
              <Coins className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
              {profile.credits}
            </button>
          )}
          <button
            type="button"
            onClick={toggleSiteTheme}
            aria-label={`Switch site to ${siteTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)]"
          >
            {siteTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {view !== 'studio' && (
            <button
              type="button"
              onClick={() => navClick('studio')}
              className="kc-btn-primary h-10 rounded-full bg-[var(--kc-accent)] px-4 text-xs font-semibold text-[var(--kc-accent-fg)]"
            >
              Studio
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--kc-border)] bg-[var(--kc-surface)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => navClick('studio')}
              className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-2)]"
            >
              Open Studio Editor
            </button>
            <button
              type="button"
              onClick={() => navClick('how-it-works')}
              className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-body)] hover:bg-[var(--kc-surface-2)] hover:text-[var(--kc-ink)]"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => navClick('landing', '#poll')}
              className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-body)] hover:bg-[var(--kc-surface-2)] hover:text-[var(--kc-ink)]"
            >
              Roadmap Poll (+1 Credit)
            </button>
            <button
              type="button"
              onClick={() => navClick('landing', '#pricing')}
              className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-body)] hover:bg-[var(--kc-surface-2)] hover:text-[var(--kc-ink)]"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => navClick('partner')}
              className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-body)] hover:bg-[var(--kc-surface-2)] hover:text-[var(--kc-ink)]"
            >
              Partners (20%)
            </button>
            <div className="mt-2 border-t border-[var(--kc-border)] pt-2">
              {profile ? (
                <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                  <span className="text-[var(--kc-ink)] tabular-nums">
                    {profile.displayName} ·{' '}
                    <strong className="font-mono-tech text-[var(--kc-accent-text)]">{profile.credits} cr</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      signOut();
                    }}
                    className="font-semibold text-[var(--kc-err-text)]"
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
                  className="w-full rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--kc-ink)]"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
