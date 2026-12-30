import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type SiteTheme = 'light' | 'dark';

const SITE_THEME_KEY = 'klipchat_site_theme_v1';

interface SiteThemeContextValue {
  siteTheme: SiteTheme;
  toggleSiteTheme: () => void;
  setSiteTheme: (theme: SiteTheme) => void;
}

const SiteThemeContext = createContext<SiteThemeContextValue | null>(null);

function loadInitialSiteTheme(): SiteTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const param = new URLSearchParams(window.location.search).get('theme');
    if (param === 'dark' || param === 'light') return param;
    const saved = localStorage.getItem(SITE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function SiteThemeProvider({ children }: { children: React.ReactNode }) {
  const [siteTheme, setSiteThemeState] = useState<SiteTheme>(loadInitialSiteTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = siteTheme;
    try {
      localStorage.setItem(SITE_THEME_KEY, siteTheme);
    } catch {
      // ignore
    }
  }, [siteTheme]);

  const setSiteTheme = useCallback((t: SiteTheme) => setSiteThemeState(t), []);
  const toggleSiteTheme = useCallback(
    () => setSiteThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    [],
  );

  return (
    <SiteThemeContext.Provider value={{ siteTheme, toggleSiteTheme, setSiteTheme }}>
      {children}
    </SiteThemeContext.Provider>
  );
}

export function useSiteTheme(): SiteThemeContextValue {
  const ctx = useContext(SiteThemeContext);
  if (!ctx) throw new Error('useSiteTheme must be used inside SiteThemeProvider');
  return ctx;
}
