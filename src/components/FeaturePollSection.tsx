import { BookmarkPlus, Check, Gift } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { FEATURE_POLL_OPTIONS } from '../data/presets';

const SUGGESTION_KEY = 'klipchat_feature_suggestions_v1';

export function FeaturePollSection() {
  const { profile, isDemoMode, pollTotals, voteFeature } = useAuth();
  const [selectedKey, setSelectedKey] = useState<string>(FEATURE_POLL_OPTIONS[0].key);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState('');
  const [suggestionSaved, setSuggestionSaved] = useState(false);

  const totalVotes = Object.values(pollTotals).reduce((sum, n) => sum + n, 0) || 1;
  const userVote = profile?.votedFeatureKey ?? null;

  const handleCastBallot = async () => {
    if (userVote || busy || !selectedKey) return;
    setBusy(true);
    setFeedback(null);
    const res = await voteFeature(selectedKey);
    setBusy(false);
    if (res.ok && !res.alreadyVoted) {
      setFeedback('Vote recorded — +1 free export credit added to your account.');
    } else if (res.error && res.error !== 'Sign in required') {
      setFeedback(res.error);
    }
  };

  const handleSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = suggestion.trim();
    if (!clean) return;
    try {
      const existing = JSON.parse(localStorage.getItem(SUGGESTION_KEY) || '[]') as string[];
      localStorage.setItem(SUGGESTION_KEY, JSON.stringify([...existing, clean]));
    } catch {
      // ignore storage errors
    }
    setSuggestion('');
    setSuggestionSaved(true);
    setTimeout(() => setSuggestionSaved(false), 3500);
  };

  return (
    <section
      id="poll"
      className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] shadow-[var(--kc-shadow-card)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[0.86fr_1.14fr]">
        {/* Left Instructions & Submit */}
        <div className="flex flex-col justify-between border-b border-[var(--kc-border)] p-6 sm:p-9 lg:border-r lg:border-b-0">
          <div>
            <h2 className="font-display text-2xl leading-[1.1] tracking-[-0.025em] text-[var(--kc-ink)] sm:text-3xl">
              Vote on what ships next, unlock +1 free export.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--kc-body)]">
              Pick the upgrade that saves you the most time making daily Shorts. Every account gets one verified vote
              and immediately unlocks an extra credit.
            </p>
          </div>

          <div className="mt-7 space-y-5">
            {userVote ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-4 py-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--kc-ok-text)] text-[#0B0B0E]">
                  <Check className="h-4 w-4 stroke-[2.5]" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--kc-ok-text)]">Vote Recorded · +1 Credit Unlocked</p>
                  <p className="mt-0.5 text-xs text-[var(--kc-body)]">
                    You voted for{' '}
                    <strong className="text-[var(--kc-ink)]">
                      {FEATURE_POLL_OPTIONS.find((o) => o.key === userVote)?.label}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCastBallot}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--kc-accent)] px-5 py-3 text-sm font-semibold text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)] disabled:opacity-50 sm:w-auto"
                >
                  <Check className="h-4 w-4" />
                  {busy ? 'Recording vote…' : 'Submit Vote & Unlock +1 Credit'}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1.5 text-xs text-[var(--kc-body)]">
                  <Gift className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  One-time reward
                </span>
              </div>
            )}

            {feedback && <p className="text-xs font-semibold text-[var(--kc-accent-text)]">{feedback}</p>}

            <form onSubmit={handleSuggestion} className="border-t border-[var(--kc-border)] pt-5">
              <label htmlFor="feature-suggestion" className="block text-xs font-medium text-[var(--kc-body)]">
                Missing an idea? Save a quick note on this device
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="feature-suggestion"
                  type="text"
                  maxLength={120}
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                  placeholder="e.g. Discord DM theme or custom font upload"
                  className="min-w-0 flex-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-3 py-2 text-xs text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3.5 py-2 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
              {suggestionSaved && (
                <p className="mt-1.5 text-xs font-semibold text-[var(--kc-ok-text)]">Saved locally on this device.</p>
              )}
            </form>
          </div>
        </div>

        {/* Right Poll Rows */}
        <div className="divide-y divide-[var(--kc-border)]" role="radiogroup" aria-label="Next feature poll">
          {FEATURE_POLL_OPTIONS.map((opt) => {
            const count = pollTotals[opt.key] ?? opt.seedVotes;
            const pct = Math.round((count / totalVotes) * 100);
            const isPicked = userVote ? userVote === opt.key : selectedKey === opt.key;

            return (
              <button
                key={opt.key}
                type="button"
                role="radio"
                aria-checked={isPicked}
                disabled={Boolean(userVote)}
                onClick={() => setSelectedKey(opt.key)}
                className={`relative block w-full overflow-hidden px-5 py-4 text-left transition-colors sm:px-7 ${
                  isPicked
                    ? 'bg-[var(--kc-surface-2)]'
                    : userVote
                      ? 'opacity-80'
                      : 'hover:bg-[var(--kc-surface-2)]/60'
                }`}
              >
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                    isPicked ? 'bg-[var(--kc-accent-soft)]' : 'bg-[var(--kc-surface-3)]/40'
                  }`}
                  style={{ width: `${pct}%` }}
                />

                <div className="relative flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isPicked
                          ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                          : 'border-[var(--kc-border-strong)] bg-[var(--kc-input)]'
                      }`}
                    >
                      {isPicked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-[11px] font-medium text-[var(--kc-muted)]">
                          {opt.code}
                        </span>
                        <span className="text-sm font-semibold text-[var(--kc-ink)]">{opt.label}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--kc-body)]">{opt.description}</p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono-tech tabular-nums">
                    <span className="block text-sm font-semibold text-[var(--kc-ink)]">{pct}%</span>
                    <span className="block text-[11px] text-[var(--kc-muted)]">{count}</span>
                  </div>
                </div>
              </button>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--kc-surface-2)] px-5 py-3 text-xs text-[var(--kc-muted)] sm:px-7">
            <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
              {totalVotes} total votes
            </span>
            <span>{isDemoMode ? 'Community roadmap tally · 1 vote per account' : 'Live verified tally'}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
