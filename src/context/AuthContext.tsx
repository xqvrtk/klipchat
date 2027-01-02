import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { FEATURE_POLL_OPTIONS } from '../data/presets';
import { launchPackCheckout, type CheckoutResult } from '../lib/payments';
import {
  captureReferralFromUrl,
  getStoredReferralCode,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import type { CreditPack, ReferralStats, UserProfile } from '../types/klipchat';

const DEMO_PROFILE_KEY = 'klipchat_demo_profile_v1';
const DEMO_POLL_KEY = 'klipchat_demo_poll_totals_v1';

interface AuthContextValue {
  profile: UserProfile | null;
  isLoading: boolean;
  isDemoMode: boolean;
  capturedRefCode: string | null;
  authError: string | null;
  clearAuthError: () => void;
  pollTotals: Record<string, number>;
  referralStats: ReferralStats | null;
  authModalOpen: boolean;
  authModalReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string, name?: string) => Promise<{ error?: string }>;
  signInDemoAccount: (email?: string) => void;
  signOut: () => Promise<void>;
  voteFeature: (featureKey: string) => Promise<{ ok: boolean; alreadyVoted?: boolean; error?: string }>;
  consumeExportCredit: (projectTitle: string) => Promise<{ ok: boolean; error?: string }>;
  purchasePack: (pack: CreditPack) => Promise<CheckoutResult>;
  updatePayoutEmail: (email: string) => Promise<{ ok: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function emptyPollTotals(): Record<string, number> {
  const base: Record<string, number> = {};
  for (const opt of FEATURE_POLL_OPTIONS) {
    base[opt.key] = 0;
  }
  return base;
}

function initialPollTotals(): Record<string, number> {
  const base = emptyPollTotals();
  if (isSupabaseConfigured) return base;
  try {
    const saved = localStorage.getItem(DEMO_POLL_KEY);
    if (saved) return { ...base, ...(JSON.parse(saved) as Record<string, number>) };
  } catch {
    // ignore storage errors
  }
  return base;
}

function makeDemoCode(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return `KC${hash.toString(36).toUpperCase().padStart(6, 'X').slice(0, 6)}`;
}

function buildReferralLink(code: string): string {
  if (typeof window === 'undefined') return `https://klipchat.app/?ref=${code}`;
  return `${window.location.origin}/?ref=${code}`;
}

function consumeOAuthUrlError(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
  const hashParams = new URLSearchParams(hashRaw);

  const errCode = searchParams.get('error') || hashParams.get('error');
  const errDesc =
    searchParams.get('error_description') || hashParams.get('error_description');

  if (!errCode && !errDesc) return null;

  // Strip OAuth error params from the URL so reload doesn't repeat the alert
  searchParams.delete('error');
  searchParams.delete('error_code');
  searchParams.delete('error_description');
  const cleanSearch = searchParams.toString();
  const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
  window.history.replaceState({}, '', cleanUrl);

  const readable = (errDesc || errCode || 'Sign-in could not be completed.').replace(/\+/g, ' ');
  return `Sign-in failed: ${readable}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [capturedRefCode, setCapturedRefCode] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pollTotals, setPollTotals] = useState<Record<string, number>>(initialPollTotals);
  const [referralStats, setReferralStats] = useState<ReferralStats | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);

  const isDemoMode = !isSupabaseConfigured;
  const clearAuthError = useCallback(() => setAuthError(null), []);

  const syncDemoProfile = useCallback((next: UserProfile | null) => {
    setProfile(next);
    if (next) {
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
      setReferralStats({
        referralCode: next.referralCode,
        referralLink: buildReferralLink(next.referralCode),
        signupsCount: 0,
        conversionsCount: 0,
        totalEarnedCents: 0,
        pendingCents: 0,
        recentReferrals: [],
      });
    } else {
      localStorage.removeItem(DEMO_PROFILE_KEY);
      setReferralStats(null);
    }
  }, []);

  const loadLiveProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    const client = supabase;

    const fetchBundle = async () =>
      Promise.all([
        client.from('profiles').select('*').eq('id', userId).maybeSingle(),
        client.from('poll_votes').select('feature_key').eq('user_id', userId).maybeSingle(),
        client
          .from('referrals')
          .select('id, status, created_at')
          .eq('referrer_id', userId)
          .order('created_at', { ascending: false })
          .limit(15),
        client
          .from('referral_commissions')
          .select('referral_id, commission_amount_cents, status')
          .eq('referrer_id', userId),
      ]);

    let [{ data: prof }, { data: voteRow }, { data: refs }, { data: comms }] = await fetchBundle();

    // Handle rare post-signup trigger propagation delay with one clean retry
    if (!prof) {
      await new Promise((r) => window.setTimeout(r, 650));
      [{ data: prof }, { data: voteRow }, { data: refs }, { data: comms }] = await fetchBundle();
    }

    if (!prof) {
      setAuthError('Your account signed in, but your profile row could not be loaded. Please try signing in again.');
      return;
    }

    // Attribute ?ref=CODE after Google OAuth sign-in if not already attributed
    const storedRef = getStoredReferralCode();
    if (!prof.referred_by && storedRef && storedRef !== prof.referral_code) {
      void client.rpc('claim_referral_code', { p_code: storedRef }).then(() => {});
    }

    setAuthError(null);
    const mapped: UserProfile = {
      id: prof.id,
      email: prof.email,
      displayName: prof.display_name || prof.email.split('@')[0],
      payoutEmail: prof.payout_email ?? null,
      credits: prof.credits ?? 1,
      hasPurchased: Boolean(prof.has_purchased),
      referralCode: prof.referral_code,
      referredBy: prof.referred_by ?? null,
      votedFeatureKey: voteRow?.feature_key ?? null,
    };
    setProfile(mapped);

    const commByRef = new Map<string, number>();
    let totalEarned = 0;
    let pending = 0;
    for (const c of comms ?? []) {
      const amt = Number(c.commission_amount_cents ?? 0);
      totalEarned += amt;
      if (c.status === 'pending' || c.status === 'approved') pending += amt;
      commByRef.set(c.referral_id, (commByRef.get(c.referral_id) ?? 0) + amt);
    }

    const refList = refs ?? [];
    setReferralStats({
      referralCode: mapped.referralCode,
      referralLink: buildReferralLink(mapped.referralCode),
      signupsCount: refList.length,
      conversionsCount: refList.filter((r) => r.status === 'converted').length,
      totalEarnedCents: totalEarned,
      pendingCents: pending,
      recentReferrals: refList.map((r) => ({
        id: r.id,
        status: r.status,
        createdAt: r.created_at,
        commissionCents: commByRef.get(r.id) ?? 0,
      })),
    });
  }, []);

  const loadPollTotals = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('poll_vote_totals').select('feature_key, votes');
    if (data) {
      const next = emptyPollTotals();
      for (const row of data) {
        next[row.feature_key] = Number(row.votes ?? 0);
      }
      setPollTotals(next);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await loadLiveProfile(data.user.id);
    }
  }, [loadLiveProfile]);

  useEffect(() => {
    const ref = captureReferralFromUrl();
    setCapturedRefCode(ref);

    const oauthErr = consumeOAuthUrlError();
    if (oauthErr) {
      setAuthError(oauthErr);
    }

    if (!supabase) {
      // Load persisted local studio profile if user previously signed in
      try {
        const saved = localStorage.getItem(DEMO_PROFILE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as UserProfile;
          syncDemoProfile(parsed);
        }
      } catch {
        // ignore
      }
      setIsLoading(false);
      return;
    }

    loadPollTotals();

    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        await loadLiveProfile(data.session.user.id);
      }
      setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        await loadLiveProfile(session.user.id);
        setAuthModalOpen(false);
      } else {
        setProfile(null);
        setReferralStats(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [loadLiveProfile, loadPollTotals, syncDemoProfile]);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthModalReason(reason ?? null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const signInDemoAccount = useCallback(
    (email = 'creator@klipchat.local') => {
      const cleanEmail = email.trim() || 'creator@klipchat.local';
      const demo: UserProfile = {
        id: 'local-creator-1',
        email: cleanEmail,
        displayName: cleanEmail.split('@')[0],
        payoutEmail: null,
        credits: 1,
        hasPurchased: false,
        referralCode: makeDemoCode(cleanEmail),
        referredBy: getStoredReferralCode(),
        votedFeatureKey: null,
      };
      syncDemoProfile(demo);
      setAuthModalOpen(false);
      setAuthModalReason(null);
    },
    [syncDemoProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      signInDemoAccount('google-creator@klipchat.local');
      return {};
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    return error ? { error: error.message } : {};
  }, [signInDemoAccount]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        signInDemoAccount(email);
        return {};
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? { error: error.message } : {};
    },
    [signInDemoAccount],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, name?: string) => {
      if (!supabase) {
        signInDemoAccount(email);
        return {};
      }
      const ref = getStoredReferralCode();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name || email.split('@')[0],
            referred_by_code: ref ?? undefined,
          },
        },
      });
      return error ? { error: error.message } : {};
    },
    [signInDemoAccount],
  );

  const signOut = useCallback(async () => {
    if (!supabase) {
      syncDemoProfile(null);
      return;
    }
    await supabase.auth.signOut();
    setProfile(null);
    setReferralStats(null);
  }, [syncDemoProfile]);

  const voteFeature = useCallback(
    async (featureKey: string) => {
      if (!profile) {
        openAuthModal('Sign in to claim your +1 free export credit for voting.');
        return { ok: false, error: 'Sign in required' };
      }
      if (profile.votedFeatureKey) {
        return { ok: false, alreadyVoted: true };
      }

      if (!supabase) {
        const updated: UserProfile = {
          ...profile,
          credits: profile.credits + 1,
          votedFeatureKey: featureKey,
        };
        syncDemoProfile(updated);
        setPollTotals((prev) => {
          const next = { ...prev, [featureKey]: (prev[featureKey] ?? 0) + 1 };
          localStorage.setItem(DEMO_POLL_KEY, JSON.stringify(next));
          return next;
        });
        return { ok: true, alreadyVoted: false };
      }

      const { data, error } = await supabase.rpc('vote_feature_and_claim_credit', {
        p_feature_key: featureKey,
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      const payload = data as { already_voted?: boolean; credits?: number };
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              credits: payload.credits ?? prev.credits,
              votedFeatureKey: featureKey,
            }
          : prev,
      );
      if (!payload.already_voted) {
        setPollTotals((prev) => ({ ...prev, [featureKey]: (prev[featureKey] ?? 0) + 1 }));
      }
      return { ok: true, alreadyVoted: Boolean(payload.already_voted) };
    },
    [openAuthModal, profile, syncDemoProfile],
  );

  const consumeExportCredit = useCallback(
    async (projectTitle: string) => {
      if (!profile) {
        // Allow seamless local testing in demo mode without blocking export
        if (isDemoMode) return { ok: true };
        openAuthModal('Sign in to export your 60fps video (you start with 1 free credit).');
        return { ok: false, error: 'Sign in required' };
      }
      if (profile.credits < 1) {
        return { ok: false, error: 'No export credits remaining. Grab a credit pack or vote in the poll for +1 free credit.' };
      }

      if (!supabase) {
        syncDemoProfile({ ...profile, credits: Math.max(0, profile.credits - 1) });
        return { ok: true };
      }

      const { data, error } = await supabase.rpc('consume_export_credit', {
        p_project_title: projectTitle,
      });
      if (error) return { ok: false, error: error.message };
      const res = data as { ok: boolean; credits?: number; error?: string };
      if (!res.ok) return { ok: false, error: res.error || 'Insufficient credits' };
      setProfile((prev) => (prev ? { ...prev, credits: res.credits ?? prev.credits - 1 } : prev));
      return { ok: true };
    },
    [isDemoMode, openAuthModal, profile, syncDemoProfile],
  );

  const purchasePack = useCallback(
    async (pack: CreditPack): Promise<CheckoutResult> => {
      const targetUser = profile;
      if (!targetUser) {
        openAuthModal(`Sign in to purchase the ${pack.name} (${pack.credits} credits).`);
        return { mode: 'error', message: 'Sign in required before checkout.' };
      }

      return launchPackCheckout({
        pack,
        userId: targetUser.id,
        userEmail: targetUser.email,
        onDemoGrant: (granted) => {
          syncDemoProfile({
            ...targetUser,
            credits: targetUser.credits + granted.credits,
            hasPurchased: true,
          });
        },
      });
    },
    [openAuthModal, profile, syncDemoProfile],
  );

  const updatePayoutEmail = useCallback(
    async (rawEmail: string): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'Sign in required' };
      const clean = rawEmail.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        return { ok: false, error: 'Enter a valid payout email address.' };
      }

      if (!supabase) {
        syncDemoProfile({ ...profile, payoutEmail: clean });
        return { ok: true };
      }

      const { error } = await supabase
        .from('profiles')
        .update({ payout_email: clean })
        .eq('id', profile.id);
      if (error) return { ok: false, error: error.message };

      setProfile((prev) => (prev ? { ...prev, payoutEmail: clean } : prev));
      return { ok: true };
    },
    [profile, syncDemoProfile],
  );

  return (
    <AuthContext.Provider
      value={{
        profile,
        isLoading,
        isDemoMode,
        capturedRefCode,
        authError,
        clearAuthError,
        pollTotals,
        referralStats,
        authModalOpen,
        authModalReason,
        openAuthModal,
        closeAuthModal,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInDemoAccount,
        signOut,
        voteFeature,
        consumeExportCredit,
        purchasePack,
        updatePayoutEmail,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
