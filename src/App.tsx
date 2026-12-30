import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { HowItWorksPage } from './components/HowItWorksPage';
import { LandingPage } from './components/LandingPage';
import { Navbar, type AppView } from './components/Navbar';
import { PartnerPage } from './components/PartnerPage';
import { StudioPage } from './components/studio/StudioPage';
import { AuthProvider } from './context/AuthContext';
import { SiteThemeProvider } from './context/SiteThemeContext';
import { StudioProvider } from './context/StudioContext';

function resolveViewFromLocation(): AppView {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/studio')) return 'studio';
  if (path.startsWith('/how-it-works')) return 'how-it-works';
  if (path.startsWith('/partner')) return 'partner';
  return 'landing';
}

function AppShell() {
  const [view, setView] = useState<AppView>(resolveViewFromLocation);

  useEffect(() => {
    const onPop = () => setView(resolveViewFromLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextView: AppView, hash?: string) => {
    setView(nextView);
    const nextPath =
      nextView === 'studio'
        ? '/studio'
        : nextView === 'how-it-works'
          ? '/how-it-works'
          : nextView === 'partner'
            ? '/partner'
            : '/';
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

      {view === 'landing' && <LandingPage onNavigate={navigate} />}
      {view === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
      {view === 'studio' && <StudioPage onGoToPricing={() => navigate('landing', '#pricing')} />}
      {view === 'partner' && <PartnerPage />}

      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <SiteThemeProvider>
      <AuthProvider>
        <StudioProvider>
          <AppShell />
        </StudioProvider>
      </AuthProvider>
    </SiteThemeProvider>
  );
}
