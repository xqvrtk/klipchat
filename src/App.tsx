import { AlertCircle, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HowItWorksPage } from './components/HowItWorksPage';
import { LandingPage } from './components/LandingPage';
import { LegalPage } from './components/LegalPage';
import { Navbar, type AppView } from './components/Navbar';
import { PartnerPage } from './components/PartnerPage';
import { ThankYouPage } from './components/ThankYouPage';
import { StudioPage } from './components/studio/StudioPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SiteThemeProvider } from './context/SiteThemeContext';
import { StudioProvider } from './context/StudioContext';

function resolveViewFromLocation(): { view: AppView; packId: string | null } {
  const params = new URLSearchParams(window.location.search);
  const pack = params.get('pack');
  const path = window.location.pathname.toLowerCase();

  if (params.get('checkout') === 'success' || path.startsWith('/thank-you')) {
    return { view: 'thank-you', packId: pack };
  }
  if (path.startsWith('/studio')) return { view: 'studio', packId: null };
  if (path.startsWith('/how-it-works')) return { view: 'how-it-works', packId: null };
  if (path.startsWith('/partner')) return { view: 'partner', packId: null };
  if (path.startsWith('/terms')) return { view: 'terms', packId: null };
  if (path.startsWith('/privacy')) return { view: 'privacy', packId: null };
  if (path.startsWith('/refunds')) return { view: 'refunds', packId: null };
  if (path.startsWith('/acceptable-use')) return { view: 'acceptable-use', packId: null };
  return { view: 'landing', packId: null };
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'KlipChat — Texting-Story Video Studio for Shorts, TikTok & Reels',
  studio: 'Studio — KlipChat',
  'how-it-works': 'How It Works — KlipChat',
  partner: '20% Partner Program — KlipChat',
  'thank-you': 'Thank You for Your Purchase — KlipChat',
  terms: 'Terms of Service — KlipChat',
  privacy: 'Privacy Policy — KlipChat',
  refunds: 'Refund & Credit Policy — KlipChat',
  'acceptable-use': 'Acceptable Use Policy — KlipChat',
};

function AppShell() {
  const { authError, clearAuthError, openAuthModal } = useAuth();
  const initial = resolveViewFromLocation();
  const [view, setView] = useState<AppView>(initial.view);
  const [purchasedPackId, setPurchasedPackId] = useState<string | null>(initial.packId);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (!window.location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      const hash = window.location.hash;
      setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: 'auto' });
      }, 60);
    }
  }, []);

  useEffect(() => {
    document.title = VIEW_TITLES[view];
  }, [view]);

  useEffect(() => {
    const onPop = () => {
      const next = resolveViewFromLocation();
      setView(next.view);
      if (next.packId) setPurchasedPackId(next.packId);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Normalize /?checkout=success&pack=... into clean /thank-you URL while keeping pack info
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'success') {
      const pack = params.get('pack');
      if (pack) setPurchasedPackId(pack);
      setView('thank-you');
      const nextUrl = pack ? `/thank-you?pack=${encodeURIComponent(pack)}` : '/thank-you';
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const navigate = useCallback((nextView: AppView, hash?: string) => {
    setView(nextView);
    const pathMap: Record<AppView, string> = {
      landing: '/',
      studio: '/studio',
      'how-it-works': '/how-it-works',
      partner: '/partner',
      'thank-you': '/thank-you',
      terms: '/terms',
      privacy: '/privacy',
      refunds: '/refunds',
      'acceptable-use': '/acceptable-use',
    };
    const nextPath = pathMap[nextView];
    const url = hash ? `${nextPath}${hash}` : nextPath;
    window.history.pushState({}, '', url);

    if (hash) {
      setTimeout(() => {
        const el = document.querySelector(hash);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return (
    <div className="studio-ground min-h-screen text-[var(--kc-ink)]">
      <Navbar view={view} onNavigate={navigate} />

      {authError && (
        <div
          role="alert"
          className="mx-auto max-w-[1220px] px-4 pt-4 sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-4 py-3 text-xs text-[var(--kc-err-text)]">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="font-medium">{authError}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  openAuthModal();
                }}
                className="rounded-full bg-[var(--kc-accent)] px-3.5 py-1 text-xs font-semibold text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)]"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss sign-in error"
                className="rounded-full p-1 text-[var(--kc-err-text)] transition-opacity hover:opacity-75"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {view === 'landing' && <LandingPage onNavigate={navigate} />}
      {view === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
      {view === 'studio' && <StudioPage onGoToPricing={() => navigate('landing', '#pricing')} />}
      {view === 'partner' && <PartnerPage onNavigate={navigate} />}
      {view === 'thank-you' && <ThankYouPage packId={purchasedPackId} onNavigate={navigate} />}
      {(view === 'terms' || view === 'privacy' || view === 'refunds' || view === 'acceptable-use') && (
        <LegalPage doc={view} onNavigate={navigate} />
      )}

      <AuthModal onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SiteThemeProvider>
        <AuthProvider>
          <StudioProvider>
            <AppShell />
          </StudioProvider>
        </AuthProvider>
      </SiteThemeProvider>
    </ErrorBoundary>
  );
}
