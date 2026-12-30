import { Lock, Mail, Sparkles, X } from 'lucide-react';
import React, { useState } from 'react';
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

  if (!authModalOpen) return null;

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="kc-sheet relative w-full max-w-md overflow-hidden border-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[0_28px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/20">
        <div className="clapper-strip h-3 w-full border-b-2 border-[#111214]" />

        <div className="p-6">
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="absolute top-6 right-4 rounded border border-[#111214]/30 p-1.5 text-[#484A52] transition-colors hover:border-[#111214] hover:bg-[#ECE9E0] hover:text-[#111214]"
          >
            <X className="h-4 w-4" />
          </button>

          <h2 id="auth-modal-title" className="font-display pr-8 text-2xl tracking-[-0.02em] text-[#111214] uppercase">
            {mode === 'signup' ? 'Create account' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-[#484A52]">
            {authModalReason || 'Start with 1 free export credit and unlock +1 more by voting in the feature poll.'}
          </p>

          {capturedRefCode && (
            <div className="mt-3 rounded border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3 py-2 text-xs text-[var(--kc-ok-text)]">
              Referral code <strong className="font-mono-tech font-bold">{capturedRefCode}</strong> applied.
            </div>
          )}

          {isDemoMode && (
            <div className="mt-3 rounded border border-[#111214]/30 bg-[#ECE9E0] px-3 py-2.5 text-xs leading-relaxed text-[#484A52]">
              Create a quick <strong className="text-[#111214]">Creator Session</strong> saved in this browser to
              track your exports, vote in the roadmap ballot, and copy your partner link.
            </div>
          )}

          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-md border-2 border-[#111214] bg-[#ECE9E0] px-4 py-2.5 text-sm font-bold text-[#111214] transition-colors hover:bg-white"
          >
            <Sparkles className="h-4 w-4 text-[#0060CC]" />
            {isDemoMode ? 'Continue Instantly (Guest Creator)' : 'Continue with Google'}
          </button>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#111214]/20" />
            <span className="text-xs font-semibold text-[#5A5C64]">or with email</span>
            <div className="h-px flex-1 bg-[#111214]/20" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && !isDemoMode && (
              <div>
                <label htmlFor="auth-name" className="mb-1 block text-xs font-bold text-[#484A52]">
                  Creator Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  className="w-full rounded border-2 border-[#111214]/35 bg-white px-3.5 py-2 text-sm text-[#111214] placeholder-[#5A5C64]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-bold text-[#484A52]">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5A5C64]" />
                <input
                  id="auth-email"
                  type="email"
                  required={!isDemoMode}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@channel.com"
                  className="w-full rounded border-2 border-[#111214]/35 bg-white py-2 pr-3.5 pl-10 text-sm text-[#111214] placeholder-[#5A5C64]"
                />
              </div>
            </div>

            {!isDemoMode && (
              <div>
                <label htmlFor="auth-password" className="mb-1 block text-xs font-bold text-[#484A52]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5A5C64]" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded border-2 border-[#111214]/35 bg-white py-2 pr-3.5 pl-10 text-sm text-[#111214] placeholder-[#5A5C64]"
                  />
                </div>
              </div>
            )}

            {error && <p className="text-xs font-semibold text-[var(--kc-err-text)]">{error}</p>}
            {notice && <p className="text-xs font-semibold text-[var(--kc-ok-text)]">{notice}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md border-2 border-[#111214] bg-[#0060CC] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#004BA3] disabled:opacity-50"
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
            <p className="mt-4 text-center text-xs text-[#484A52]">
              {mode === 'signup' ? 'Already have an account?' : 'New to KlipChat?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'signin' : 'signup');
                  setError(null);
                }}
                className="font-bold text-[#0060CC] hover:underline"
              >
                {mode === 'signup' ? 'Sign in' : 'Create one'}
              </button>
            </p>
          )}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-[#5A5C64]">
            By continuing, you agree to our{' '}
            <button
              type="button"
              onClick={() => {
                closeAuthModal();
                onNavigate?.('terms');
              }}
              className="font-semibold text-[#111214] underline"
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
              className="font-semibold text-[#111214] underline"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
