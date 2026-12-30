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
import { AuthProvider } from './context/AuthContext';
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
};

function AppShell() {
  const initial = resolveViewFromLocation();
  const [view, setView] = useState<AppView>(initial.view);
  const [purchasedPackId, setPurchasedPackId] = useState<string | null>(initial.packId);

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

      {view === 'landing' && <LandingPage onNavigate={navigate} />}
      {view === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
      {view === 'studio' && <StudioPage onGoToPricing={() => navigate('landing', '#pricing')} />}
      {view === 'partner' && <PartnerPage onNavigate={navigate} />}
      {view === 'thank-you' && <ThankYouPage packId={purchasedPackId} onNavigate={navigate} />}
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
