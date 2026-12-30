import { Lock, Mail, Sparkles, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from './Navbar';

interface AuthModalProps {
  onNavigate?: (view: AppView) => void;
}

export function AuthModal({ onNavigate }: AuthModalProps) {
  const {
    authModalOpen,
    authModalReason,
    closeAuthModal,
    isDemoMode,
    capturedRefCode,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInDemoAccount,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) setError(res.error);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (isDemoMode) {
      signInDemoAccount(email || 'creator@klipchat.local');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'signup'
          ? await signUpWithEmail(email, password, name)
          : await signInWithEmail(email, password);
      if (res.error) {
        setError(res.error);
      } else if (mode === 'signup') {
        setNotice('Account created. Check your inbox if email confirmation is enabled.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
      className="kc-modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="kc-modal-panel pb-safe relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] p-5 text-[var(--kc-ink)] shadow-[var(--kc-shadow-modal)] sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[var(--kc-border-strong)] sm:hidden" />
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          className="absolute top-5 right-5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-1.5 text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 id="auth-modal-title" className="font-display pr-9 text-2xl tracking-[-0.025em] text-[var(--kc-ink)]">
          {mode === 'signup' ? 'Create account' : 'Welcome back'}
        </h2>
        <p className="mt-1.5 text-sm text-[var(--kc-body)]">
          {authModalReason || 'Start with 1 free export credit and unlock +1 more by voting in the roadmap poll.'}
        </p>

        {capturedRefCode && (
          <div className="mt-3.5 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3.5 py-2 text-xs text-[var(--kc-ok-text)]">
            Referral code <strong className="font-mono-tech font-bold">{capturedRefCode}</strong> applied.
          </div>
        )}

        {isDemoMode && (
          <div className="mt-3.5 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--kc-body)]">
            Create a quick <strong className="text-[var(--kc-ink)]">Creator Session</strong> saved in this browser to
            track your exports, vote in the poll, and copy your partner link.
          </div>
        )}

        <button
          type="button"
          disabled={googleLoading || submitting}
          onClick={handleGoogle}
          className="kc-btn-secondary mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-4 py-2.5 text-sm font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4 text-[var(--kc-accent-text)]" />
          {googleLoading
            ? 'Redirecting to Google…'
            : isDemoMode
              ? 'Continue Instantly (Guest Creator)'
              : 'Continue with Google'}
        </button>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--kc-border)]" />
          <span className="text-xs text-[var(--kc-muted)]">or with email</span>
          <div className="h-px flex-1 bg-[var(--kc-border)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && !isDemoMode && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-[var(--kc-body)]">
                Creator Name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex"
                className="w-full rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)] px-3.5 py-2 text-sm text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[var(--kc-body)]">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--kc-muted)]" />
              <input
                id="auth-email"
                type="email"
                required={!isDemoMode}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@channel.com"
                className="w-full rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)] py-2 pr-3.5 pl-10 text-sm text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
              />
            </div>
          </div>

          {!isDemoMode && (
            <div>
              <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-[var(--kc-body)]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--kc-muted)]" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)] py-2 pr-3.5 pl-10 text-sm text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs font-semibold text-[var(--kc-err-text)]">{error}</p>}
          {notice && <p className="text-xs font-semibold text-[var(--kc-ok-text)]">{notice}</p>}

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="kc-btn-primary w-full rounded-full bg-[var(--kc-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] disabled:opacity-50"
          >
            {submitting
              ? 'Please wait…'
              : isDemoMode
                ? 'Start Creator Session'
                : mode === 'signup'
                  ? 'Create account & get 1 free credit'
                  : 'Sign in'}
          </button>
        </form>

        {!isDemoMode && (
          <p className="mt-4 text-center text-xs text-[var(--kc-body)]">
            {mode === 'signup' ? 'Already have an account?' : 'New to KlipChat?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signup' ? 'signin' : 'signup');
                setError(null);
              }}
              className="font-semibold text-[var(--kc-accent-text)] hover:underline"
            >
              {mode === 'signup' ? 'Sign in' : 'Create one'}
            </button>
          </p>
        )}

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--kc-muted)]">
          By continuing, you agree to our{' '}
          <button
            type="button"
            onClick={() => {
              closeAuthModal();
              onNavigate?.('terms');
            }}
            className="font-medium text-[var(--kc-ink)] underline"
          >
            Terms
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => {
              closeAuthModal();
              onNavigate?.('privacy');
            }}
            className="font-medium text-[var(--kc-ink)] underline"
          >
            Privacy Policy
          </button>
          .
        </p>
      </div>
    </div>
  );
}
