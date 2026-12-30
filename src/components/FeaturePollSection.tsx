import { BookmarkPlus, Check, Gift } from 'lucide-react';
import React, { useState } from 'react';
import { FEATURE_POLL_OPTIONS } from '../data/presets';
import { useAuth } from '../context/AuthContext';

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
      setFeedback('Ballot counted — +1 free export credit added to your account.');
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
    <section id="poll" className="border-b-2 border-[#111214] bg-[#F4F2EC] text-[#111214]">
      <div className="grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr]">
        {/* Left ballot instructions & submit panel */}
        <div className="flex flex-col justify-between border-b-2 border-[#111214] p-6 sm:p-9 lg:border-r-2 lg:border-b-0">
          <div>
            <h2 className="font-display text-3xl leading-[0.98] tracking-[-0.03em] text-[#111214] uppercase sm:text-4xl">
              Decide what ships next, get +1 free export.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#484A52] sm:text-base">
              Pick the upgrade that saves you the most time making daily Shorts. Every account gets one verified vote
              and immediately unlocks an extra export credit.
            </p>
          </div>

          <div className="mt-8 space-y-5">
            {userVote ? (
              <div className="flex items-center gap-3 rounded-md border-2 border-[#111214] bg-[#ECE9E0] px-4 py-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0060CC] text-white">
                  <Check className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold tracking-[0.03em] text-[#111214] uppercase">
                    Ballot Recorded · +1 Credit Unlocked
                  </p>
                  <p className="text-xs text-[#484A52]">
                    You voted for{' '}
                    <strong className="text-[#111214]">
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-3.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(0,96,204,0.26)] transition-colors hover:bg-[#004BA3] disabled:opacity-50 sm:w-auto"
                >
                  <Check className="h-4 w-4" />
                  {busy ? 'Recording ballot…' : 'Cast Ballot & Unlock +1 Credit'}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded border border-[#111214]/35 bg-[#ECE9E0] px-2.5 py-1.5 text-xs font-semibold text-[#111214]">
                  <Gift className="h-3.5 w-3.5 text-[#0060CC]" />
                  One-time reward per account
                </span>
              </div>
            )}

            {feedback && (
              <p className="text-xs font-semibold text-[#0060CC]">{feedback}</p>
            )}

            {/* Honest local-storage feature note input */}
            <form onSubmit={handleSuggestion} className="border-t border-[#111214]/20 pt-5">
              <label
                htmlFor="feature-suggestion"
                className="block text-xs font-semibold text-[#484A52]"
              >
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
                  className="min-w-0 flex-1 rounded border border-[#111214]/35 bg-white px-3 py-2 text-xs text-[#111214] placeholder-[#5A5C64]"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#111214] bg-[#111214] px-3.5 py-2 text-xs font-bold text-[#F4F2EC] transition-colors hover:border-[#0060CC] hover:bg-[#0060CC]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save note
                </button>
              </div>
              {suggestionSaved && (
                <p className="mt-1.5 text-xs font-semibold text-[#0060CC]">
                  Saved locally on this device.
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Right ballot rows */}
        <div className="divide-y divide-[#111214]/20" role="radiogroup" aria-label="Next feature ballot">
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
                    ? 'bg-[#ECE9E0]'
                    : userVote
                      ? 'bg-[#F4F2EC] opacity-80'
                      : 'bg-[#F4F2EC] hover:bg-[#ECE9E0]/70'
                }`}
              >
                {/* Live translucent vote fill bar */}
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                    isPicked ? 'bg-[#0060CC]/14' : 'bg-[#111214]/[0.04]'
                  }`}
                  style={{ width: `${pct}%` }}
                />

                <div className="relative flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    {/* Tactile square punch-box */}
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border-2 transition-colors ${
                        isPicked
                          ? 'border-[#111214] bg-[#0060CC] text-white'
                          : 'border-[#111214]/45 bg-[#F4F2EC]'
                      }`}
                    >
                      {isPicked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-[11px] font-bold text-[#484A52]">
                          {opt.code}
                        </span>
                        <span className="text-sm font-bold text-[#111214]">{opt.label}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#484A52]">{opt.description}</p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono-tech tabular-nums">
                    <span className="block text-sm font-bold text-[#111214]">{pct}%</span>
                    <span className="block text-[11px] text-[#484A52]">{count}</span>
                  </div>
                </div>
              </button>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#ECE9E0] px-5 py-2.5 text-xs text-[#484A52] sm:px-7">
            <span className="font-mono-tech font-semibold text-[#111214] tabular-nums">
              {totalVotes} total ballots
            </span>
            <span>{isDemoMode ? 'Synthetic local preview counts · live in Supabase' : 'Live verified tally'}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
