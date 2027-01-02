import type {
  ComputedTimeline,
  MascotMood,
  ResolvedMascotMood,
  SenderRole,
  StudioProject,
} from '../types/klipchat';

export const MASCOT_MOOD_OPTIONS: Array<{
  id: MascotMood;
  label: string;
  shortLabel: string;
}> = [
  { id: 'auto', label: 'Auto (from text & emoji)', shortLabel: 'Auto' },
  { id: 'smug', label: 'Smug / Grinning', shortLabel: 'Smug' },
  { id: 'cool', label: 'Cool / Sunglasses', shortLabel: 'Cool' },
  { id: 'happy', label: 'Calm / Smiling', shortLabel: 'Calm' },
  { id: 'angry', label: 'Angry / Furious Red', shortLabel: 'Angry' },
  { id: 'shocked', label: 'Shocked / Gasp', shortLabel: 'Shocked' },
  { id: 'worried', label: 'Sweating / Nervous', shortLabel: 'Sweating' },
  { id: 'crying', label: 'Crying / Panicking', shortLabel: 'Crying' },
  { id: 'skeptical', label: 'Skeptical / Side-eye', shortLabel: 'Skeptical' },
  { id: 'sad', label: 'Sad / Pity', shortLabel: 'Sad' },
  { id: 'eyeroll', label: 'Eye-roll / Unimpressed', shortLabel: 'Eye-roll' },
];

/**
 * Resolves the reactive speech-bubble character face for a chat message using
 * explicit manual overrides first, then emoji + ALL-CAPS + keyword analysis.
 */
export function detectMessageMood(
  rawText: string,
  override?: MascotMood,
  role: SenderRole = 'receiver',
): ResolvedMascotMood {
  if (override && override !== 'auto') return override;

  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Direct emoji signals (highest precision — matches how viral texting scripts cue faces)
  if (/[\u{1F60E}\u{1F576}]/u.test(text)) return 'cool';
  if (/[\u{1F62D}\u{1F622}\u{1F63F}\u{1F494}]/u.test(text)) return 'crying';
  if (/[\u{1F621}\u{1F92C}\u{1F624}\u{1F4A2}\u{1F620}]/u.test(text)) return 'angry';
  if (/[\u{1F628}\u{1F630}\u{1F633}\u{1F605}\u{1F4A6}\u{1FAE3}]/u.test(text)) return 'worried';
  if (/[\u{1F480}\u{1F631}\u{1F92F}\u{1F632}\u{1F62E}\u{1F62F}]/u.test(text)) return 'shocked';
  if (/[\u{1F644}]/u.test(text)) return 'eyeroll';
  if (/[\u{1F928}\u{1F9D0}\u{1F914}]/u.test(text)) return 'skeptical';
  if (/[\u{1F641}\u{1F61E}\u{1F614}\u{1F97A}\u{2639}]/u.test(text)) return 'sad';
  if (/[\u{1F608}\u{1F60F}\u{1F602}\u{1F923}\u{1F63C}]/u.test(text)) return 'smug';
  if (/[\u{1F44D}\u{1F91D}\u{1F60A}\u{1F642}\u{1F64F}\u{2764}]/u.test(text)) return 'happy';

  // 2. Typography & punctuation escalation (ALL-CAPS yelling vs shocked disbelief)
  const letters = text.match(/[A-Za-z]/g) ?? [];
  const upperLetters = text.match(/[A-Z]/g) ?? [];
  const upperRatio = letters.length > 0 ? upperLetters.length / letters.length : 0;
  const isAllCaps = letters.length >= 4 && upperRatio >= 0.6;
  const hasUrgentCapsWord = /\b[A-Z]{4,}\b/.test(text);

  if (isAllCaps && /\?/.test(text)) return 'shocked';
  if (isAllCaps || /!!/.test(text) || hasUrgentCapsWord) return 'angry';

  // 3. Natural conversational phrase cues
  if (/\b(oh no|wait\.{2,}|maybe\?|bro stop|hold on|uh oh|scared)\b/.test(lower)) return 'worried';
  if (/\b(whatever|don'?t care|idc|nothing crazy)\b/.test(lower)) return 'eyeroll';
  if (/\b(why not|how'?d|what kind|really\?|you sure|huh)\b/.test(lower) || /\?\?/.test(text)) return 'skeptical';
  if (/\b(aw|sorry|miss|poor|rip)\b/.test(lower)) return 'sad';
  if (/\b(lol|lmao|haha|deal|fair|welcome|nice)\b/.test(lower)) return 'smug';

  return role === 'sender' ? 'happy' : 'smug';
}

/**
 * Picks surgical, rate-limited Vine Boom punchline beats across a timeline when Auto-Boom
 * is enabled (calibrated to viral ~6.5–7.5s comedic spacing, ~12 booms per 90s, hitting
 * both panicked twists AND dry deadpan punchlines like "a bomb would be fine" or "and oven mitts 💀").
 */
export function resolveAutoBoomEventIds(
  timeline: ComputedTimeline,
  project: StudioProject,
): Set<string> {
  const result = new Set<string>();
  if (!project.audio.sfxEnabled || !project.audio.autoBoom) return result;

  const MIN_GAP_SEC = 6.5;
  let lastBoomSec = -99;

  for (let i = 0; i < timeline.events.length; i++) {
    const ev = timeline.events[i];
    const msg = ev.message;

    // Respect manual stinger timings when spacing auto-booms
    if (msg.sfxStinger && msg.sfxStinger !== 'none') {
      lastBoomSec = ev.appearSec;
      continue;
    }

    if (i === 0) continue; // Keep 0:00 hook clean unless user attaches a manual stinger
    if (ev.appearSec - lastBoomSec < MIN_GAP_SEC) continue;

    const text = msg.text.trim();
    const prevMsg = i > 0 ? timeline.events[i - 1].message : undefined;
    const mood = detectMessageMood(text, msg.mood, msg.role);
    const hasPhoto = Boolean(msg.imageUrl);
    const hasPunchPunctuation = /(?:!!|!\?|\?!)/.test(text);
    const hasDeadpanPunchEmoji = /[\u{1F480}\u{1F937}\u{1F60E}\u{1F91D}]/u.test(text);
    const hasMoneyOrTwistCue =
      /\$\d[\d,]*|\b(oh no|deal|would be fine|remember her|for the first hour|tingly|with my nose|fair and square|oven mitts)\b/i.test(
        text,
      );
    const isShortAnswerAfterQuestion =
      Boolean(prevMsg && prevMsg.role !== msg.role && prevMsg.text.trim().endsWith('?')) &&
      text.length > 0 &&
      text.length <= 36 &&
      (hasDeadpanPunchEmoji || hasMoneyOrTwistCue);
    const letters = text.match(/[A-Za-z]/g) ?? [];
    const upperRatio =
      letters.length > 0 ? (text.match(/[A-Z]/g)?.length ?? 0) / letters.length : 0;
    const isShout = (letters.length >= 5 && upperRatio >= 0.65) || msg.voiceTone === 'shout';
    const isPeakMood =
      mood === 'shocked' || mood === 'crying' || (mood === 'worried' && /\b(oh no|maybe)\b/i.test(text));
    const isFinalPunchline = i === timeline.events.length - 1;

    if (
      hasPhoto ||
      isShout ||
      hasPunchPunctuation ||
      isPeakMood ||
      hasDeadpanPunchEmoji ||
      hasMoneyOrTwistCue ||
      isShortAnswerAfterQuestion ||
      isFinalPunchline
    ) {
      result.add(msg.id);
      lastBoomSec = ev.appearSec;
    }
  }

  return result;
}
