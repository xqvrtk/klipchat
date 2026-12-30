import { CheckCircle2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HowItWorksPage } from './components/HowItWorksPage';
import { LandingPage } from './components/LandingPage';
import { LegalPage } from './components/LegalPage';
import { Navbar, type AppView } from './components/Navbar';
import { PartnerPage } from './components/PartnerPage';
import { StudioPage } from './components/studio/StudioPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SiteThemeProvider } from './context/SiteThemeContext';
import { StudioProvider } from './context/StudioContext';

function resolveViewFromLocation(): AppView {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/studio')) return 'studio';
  if (path.startsWith('/how-it-works')) return 'how-it-works';
  if (path.startsWith('/partner')) return 'partner';
  if (path.startsWith('/terms')) return 'terms';
  if (path.startsWith('/privacy')) return 'privacy';
  if (path.startsWith('/refunds')) return 'refunds';
  return 'landing';
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'KlipChat — Texting-Story Video Generator for Shorts, TikTok & Reels',
  studio: 'Studio — KlipChat',
  'how-it-works': 'How It Works — KlipChat',
  partner: '20% Partner Program — KlipChat',
  terms: 'Terms of Service — KlipChat',
  privacy: 'Privacy Policy — KlipChat',
  refunds: 'Refund & Credit Policy — KlipChat',
};

function AppShell() {
  const { refreshProfile } = useAuth();
  const [view, setView] = useState<AppView>(resolveViewFromLocation);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  useEffect(() => {
    document.title = VIEW_TITLES[view];
  }, [view]);

  useEffect(() => {
    const onPop = () => setView(resolveViewFromLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Handle return from Stripe / LemonSqueezy / Paystack checkout (?checkout=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'success') {
      setCheckoutBanner('Payment received — refreshing your export credit balance now!');
      void refreshProfile();
      params.delete('checkout');
      params.delete('pack');
      const cleanQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [refreshProfile]);

  const navigate = useCallback((nextView: AppView, hash?: string) => {
    setView(nextView);
    const pathMap: Record<AppView, string> = {
      landing: '/',
      studio: '/studio',
      'how-it-works': '/how-it-works',
      partner: '/partner',
      terms: '/terms',
      privacy: '/privacy',
      refunds: '/refunds',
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
    <div className="table-surface min-h-screen text-white">
      <Navbar view={view} onNavigate={navigate} />

      {checkoutBanner && (
        <div className="mx-auto max-w-[1380px] px-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 border-x-2 border-b-2 border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-5 py-3 text-xs font-bold text-[var(--kc-ok-text)]">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {checkoutBanner}
            </span>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              aria-label="Dismiss payment confirmation"
              className="rounded p-1 hover:opacity-75"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {view === 'landing' && <LandingPage onNavigate={navigate} />}
      {view === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
      {view === 'studio' && <StudioPage onGoToPricing={() => navigate('landing', '#pricing')} />}
      {view === 'partner' && <PartnerPage onNavigate={navigate} />}
      {(view === 'terms' || view === 'privacy' || view === 'refunds') && (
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
