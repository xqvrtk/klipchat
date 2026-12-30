import { CURATED_VOICES, type CuratedVoice } from '../data/presets';
import type { ComputedTimeline, StudioProject, VoiceToneOverride } from '../types/klipchat';

const DB_NAME = 'klipchat_tts_cache_v5';
const STORE_NAME = 'audio_blobs';
const API_KEY_STORAGE = 'klipchat_elevenlabs_api_key_v1';
const USER_VOICES_STORAGE = 'klipchat_elevenlabs_user_voices_v1';

const COMMON_ACRONYMS = new Set([
  'OK',
  'AM',
  'PM',
  'TV',
  'US',
  'UK',
  'ID',
  'DM',
  'AI',
  'PC',
  'HR',
  'PR',
  'GPS',
  'ATM',
  'PDF',
  'MP4',
  'URL',
  'VIP',
  'DIY',
  'ETA',
  'FYI',
  'BTW',
  'TBH',
  'IMO',
  'SMH',
  'IRL',
  'BRB',
  'NVM',
  'RN',
  'POV',
  'CEO',
  'FBI',
  'CIA',
  'NYC',
  'USA',
  'IMG',
  'SFX',
  'FPS',
]);

export type EffectiveVoiceTone = 'shout' | 'whisper' | 'normal';

export interface AnalyzedVoiceLine {
  tone: EffectiveVoiceTone;
  hasEmphaticCaps: boolean;
  isAutoDetected: boolean;
}

export interface VoiceFetchOptions {
  voiceTone?: VoiceToneOverride;
  previousText?: string;
  nextText?: string;
}

function isEmphaticCapsWord(token: string): boolean {
  const letters = token.replace(/[^A-Za-z]/g, '');
  if (letters.length < 3) return false;
  if (letters !== letters.toUpperCase()) return false;
  return !COMMON_ACRONYMS.has(letters);
}

/**
 * Inspects a chat message and optional per-bubble tone override to determine whether the line
 * should be shouted, whispered, or have inline emphasis on ALL-CAPS words.
 */
export function analyzeVoiceLine(
  text: string,
  override?: VoiceToneOverride,
): AnalyzedVoiceLine {
  const clean = text.trim();
  if (override === 'shout') {
    return { tone: 'shout', hasEmphaticCaps: true, isAutoDetected: false };
  }
  if (override === 'whisper') {
    return { tone: 'whisper', hasEmphaticCaps: false, isAutoDetected: false };
  }
  if (override === 'normal') {
    return { tone: 'normal', hasEmphaticCaps: false, isAutoDetected: false };
  }

  const letters = clean.match(/[A-Za-z]/g) ?? [];
  const upperLetters = clean.match(/[A-Z]/g) ?? [];
  const upperRatio = letters.length > 0 ? upperLetters.length / letters.length : 0;

  const words = clean.split(/\s+/).filter(Boolean);
  const emphaticCapsCount = words.filter(isEmphaticCapsWord).length;
  const hasDoubleExclaim = /(?:!!|!\?|\?!)\s*$/.test(clean);

  const isWholeShout =
    (letters.length >= 4 && upperRatio >= 0.55) ||
    emphaticCapsCount >= 2 ||
    hasDoubleExclaim;

  if (isWholeShout) {
    return { tone: 'shout', hasEmphaticCaps: true, isAutoDetected: true };
  }

  return {
    tone: 'normal',
    hasEmphaticCaps: emphaticCapsCount >= 1,
    isAutoDetected: emphaticCapsCount >= 1,
  };
}

/**
 * Subtle mix volume curve so shouted lines punch slightly louder and whispers feel intimate
 * in both live preview and offline MP4/WebM export.
 */
export function getToneGainMultiplier(tone: EffectiveVoiceTone): number {
  if (tone === 'shout') return 1.14;
  if (tone === 'whisper') return 0.84;
  return 1.0;
}

const rawMemoryCache = new Map<string, ArrayBuffer>();
const decodedBufferCache = new Map<string, AudioBuffer>();
const inflightRequests = new Map<string, Promise<ArrayBuffer | null>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastTtsError: string | null = null;

const PRESET_TO_ELEVEN_ID: Record<string, string> = Object.fromEntries(
  CURATED_VOICES.map((v) => [v.id, v.elevenLabsId]),
);

const LEGACY_ALIASES: Record<string, string> = {
  rachel: 'jessica',
  josh: 'chris',
  emma: 'matilda',
};

export function getLastTtsError(): string | null {
  return lastTtsError;
}

export function clearLastTtsError(): void {
  lastTtsError = null;
}

export function getUserElevenLabsApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(API_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setUserElevenLabsApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = key.trim();
  try {
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

export function getLoadedUserVoices(): CuratedVoice[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(USER_VOICES_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CuratedVoice[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLoadedUserVoices(voices: CuratedVoice[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(USER_VOICES_STORAGE, JSON.stringify(voices));
  } catch {
    // ignore
  }
}

/**
 * Resolves either a KlipChat preset key ('adam', 'amir', ...) or a raw ElevenLabs voice_id
 * loaded from the user's account into the exact ElevenLabs voice_id.
 */
export function resolveElevenLabsVoiceId(voiceIdOrPreset: string): string {
  const clean = (voiceIdOrPreset || 'adam').trim();
  const lower = clean.toLowerCase();
  const mapped = LEGACY_ALIASES[lower] ?? lower;
  if (PRESET_TO_ELEVEN_ID[mapped]) return PRESET_TO_ELEVEN_ID[mapped];
  // Raw ElevenLabs voice ID (typically 20 alphanumeric characters)
  if (/^[A-Za-z0-9]{15,32}$/.test(clean)) return clean;
  return PRESET_TO_ELEVEN_ID.adam;
}

/**
 * Calls ElevenLabs `GET /v1/voices` directly from the browser using the user's own API key
 * so all voices in their account (including custom clones & Voice Library Amir voices) appear in Studio.
 */
export async function loadElevenLabsAccountVoices(apiKeyInput: string): Promise<{
  ok: boolean;
  voices: CuratedVoice[];
  note: string;
  error?: string;
}> {
  const apiKey = apiKeyInput.trim();
  if (!apiKey) {
    return { ok: false, voices: [], note: '', error: 'Paste your ElevenLabs API key first.' };
  }
  setUserElevenLabsApiKey(apiKey);
  lastTtsError = null;

  try {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      method: 'GET',
      headers: { 'xi-api-key': apiKey },
    });

    if (res.status === 401) {
      const detail = await res.text().catch(() => '');
      if (detail.toLowerCase().includes('missing_permissions') || detail.toLowerCase().includes('voices_read')) {
        return {
          ok: true,
          voices: [],
          note: 'Key saved! Using built-in premade voices (enable Voices: Read on your key to also import custom library voices).',
        };
      }
      return {
        ok: false,
        voices: [],
        note: '',
        error: 'ElevenLabs rejected this key (401). Double-check your API key in ElevenLabs → Profile → API Keys.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        voices: [],
        note: '',
        error: `ElevenLabs returned ${res.status} while loading voices.`,
      };
    }

    const data = (await res.json()) as {
      voices?: Array<{
        voice_id: string;
        name: string;
        category?: string;
        labels?: { gender?: string; accent?: string; description?: string };
      }>;
    };

    const rawList = data.voices ?? [];
    const mapped: CuratedVoice[] = rawList.map((v) => {
      const g = (v.labels?.gender || '').toLowerCase();
      const gender: CuratedVoice['gender'] = g === 'female' ? 'Female' : g === 'male' ? 'Male' : 'Neutral';
      const accent = v.labels?.accent ? ` · ${v.labels.accent}` : '';
      return {
        id: v.voice_id,
        elevenLabsId: v.voice_id,
        label: `${v.name}${accent}`,
        gender,
        style: v.labels?.description || v.category || 'ElevenLabs',
      };
    });

    saveLoadedUserVoices(mapped);
    return {
      ok: true,
      voices: mapped,
      note: `Loaded ${mapped.length} voices directly from your ElevenLabs account.`,
    };
  } catch {
    return {
      ok: false,
      voices: [],
      note: '',
      error: 'Could not reach api.elevenlabs.io — check your internet connection.',
    };
  }
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet(key: string): Promise<ArrayBuffer | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as ArrayBuffer | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: ArrayBuffer): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function getTtsCacheKey(
  voiceId: string,
  text: string,
  rate = 1.0,
  modelId = 'eleven_v3',
  voiceStyle = 'dramatic',
  voiceTone: VoiceToneOverride = 'auto',
): string {
  const resolved = resolveElevenLabsVoiceId(voiceId);
  const normRate = modelId === 'eleven_v3' ? 'auto' : rate.toFixed(2);
  const normText = text.trim();
  const analyzed = analyzeVoiceLine(normText, voiceTone);
  const toneTag = `${analyzed.tone}${analyzed.hasEmphaticCaps ? '+caps' : ''}`;
  return `elevenlabs:${modelId}:${voiceStyle}:${toneTag}:${resolved}:${normRate}:${normText}`;
}

function sanitizeForSpeech(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F]/gu, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

/**
 * Formats the text payload strictly for ElevenLabs TTS (never alters the on-screen chat bubble).
 * - On `eleven_v3`: injects native `[shouting]` / `[whispering]` Audio Tags so ALL-CAPS lines
 *   and emphatic capped words are genuinely shouted!
 * - On v2/v2.5 models: NEVER sends bracket tags (they would be spoken aloud); adds subtle `!`
 *   on shouted lines to heighten vocal projection.
 */
function formatSpeechText(
  cleanText: string,
  modelId: string,
  analyzed: AnalyzedVoiceLine,
): string {
  const isV3 = modelId === 'eleven_v3';

  if (analyzed.tone === 'whisper') {
    if (isV3) {
      return `[whispering] ${cleanText}`;
    }
    return cleanText;
  }

  if (analyzed.tone === 'shout') {
    const punctuated = /[!?.]$/.test(cleanText) ? cleanText : `${cleanText}!`;
    if (isV3) {
      return `[shouting] ${punctuated}`;
    }
    return punctuated;
  }

  if (isV3 && analyzed.hasEmphaticCaps) {
    // Inject [shouting] right before the start of the first emphatic ALL-CAPS phrase
    const tokens = cleanText.split(' ');
    let firstCapsIdx = tokens.findIndex(isEmphaticCapsWord);
    while (firstCapsIdx > 0) {
      const prevLetters = tokens[firstCapsIdx - 1].replace(/[^A-Za-z]/g, '');
      if (prevLetters.length >= 1 && prevLetters === prevLetters.toUpperCase()) {
        firstCapsIdx -= 1;
      } else {
        break;
      }
    }
    if (firstCapsIdx >= 0) {
      tokens.splice(firstCapsIdx, 0, '[shouting]');
      return tokens.join(' ');
    }
  }

  return cleanText;
}

function buildRequestBody(
  cleanText: string,
  modelId: string,
  voiceStyle: string,
  rate: number,
  analyzed: AnalyzedVoiceLine,
  previousText?: string,
  nextText?: string,
): Record<string, unknown> {
  const resolvedModel = modelId || 'eleven_v3';
  const speechText = formatSpeechText(cleanText, resolvedModel, analyzed);

  if (resolvedModel === 'eleven_v3') {
    // Eleven v3 requires discrete stability strictly in {0.0, 0.5, 1.0} and rejects speed / previous_text
    let stability = 0.0;
    if (analyzed.tone === 'shout' || analyzed.tone === 'whisper' || analyzed.hasEmphaticCaps) {
      stability = 0.0; // Creative: full vocal range for [shouting] / [whispering]
    } else if (voiceStyle === 'calm') {
      stability = 1.0; // Robust
    } else if (voiceStyle === 'natural') {
      stability = 0.5; // Natural
    } else {
      stability = 0.0; // Dramatic -> Creative
    }
    return {
      text: speechText,
      model_id: 'eleven_v3',
      voice_settings: { stability },
    };
  }

  const baseSpeed = Math.max(0.7, Math.min(1.2, Number.isFinite(rate) ? rate : 1.0));
  let voiceSettings: Record<string, number | boolean>;

  if (analyzed.tone === 'shout') {
    voiceSettings = {
      stability: 0.22,
      similarity_boost: 0.85,
      style: 0.68,
      use_speaker_boost: true,
      speed: Math.min(1.18, Number((baseSpeed * 1.04).toFixed(2))),
    };
  } else if (analyzed.tone === 'whisper') {
    voiceSettings = {
      stability: 0.46,
      similarity_boost: 0.8,
      style: 0.25,
      use_speaker_boost: true,
      speed: Math.max(0.82, Number((baseSpeed * 0.92).toFixed(2))),
    };
  } else if (analyzed.hasEmphaticCaps) {
    voiceSettings = {
      stability: 0.28,
      similarity_boost: 0.84,
      style: 0.52,
      use_speaker_boost: true,
      speed: baseSpeed,
    };
  } else if (voiceStyle === 'calm') {
    voiceSettings = {
      stability: 0.72,
      similarity_boost: 0.76,
      style: 0.0,
      use_speaker_boost: true,
      speed: baseSpeed,
    };
  } else if (voiceStyle === 'natural') {
    voiceSettings = {
      stability: 0.5,
      similarity_boost: 0.78,
      style: 0.16,
      use_speaker_boost: true,
      speed: baseSpeed,
    };
  } else {
    voiceSettings = {
      stability: 0.36,
      similarity_boost: 0.82,
      style: 0.35,
      use_speaker_boost: true,
      speed: baseSpeed,
    };
  }

  const body: Record<string, unknown> = {
    text: speechText,
    model_id: resolvedModel,
    voice_settings: voiceSettings,
  };

  const cleanPrev = previousText ? sanitizeForSpeech(previousText) : '';
  const cleanNext = nextText ? sanitizeForSpeech(nextText) : '';
  if (cleanPrev) body.previous_text = cleanPrev;
  if (cleanNext) body.next_text = cleanNext;

  return body;
}

/**
 * Fetches MP3 bytes straight from ElevenLabs using the user's browser-stored API key,
 * with 3-tier caching (memory -> IndexedDB -> direct ElevenLabs API).
 */
export async function fetchVoiceBytes(
  text: string,
  voiceId: string,
  rate = 1.0,
  modelId = 'eleven_v3',
  voiceStyle = 'dramatic',
  options?: VoiceFetchOptions,
): Promise<ArrayBuffer | null> {
  const clean = sanitizeForSpeech(text);
  if (!clean) return null;

  const voiceTone = options?.voiceTone ?? 'auto';
  const analyzed = analyzeVoiceLine(clean, voiceTone);
  const key = getTtsCacheKey(voiceId, clean, rate, modelId, voiceStyle, voiceTone);
  const memHit = rawMemoryCache.get(key);
  if (memHit) return memHit;

  const pending = inflightRequests.get(key);
  if (pending) return pending;

  const task = (async (): Promise<ArrayBuffer | null> => {
    const idbHit = await idbGet(key);
    if (idbHit && idbHit.byteLength > 256) {
      rawMemoryCache.set(key, idbHit);
      return idbHit;
    }

    const apiKey = getUserElevenLabsApiKey();
    if (!apiKey) {
      lastTtsError = 'Add your ElevenLabs API key in Studio → Voice & Audio to generate AI voices.';
      return null;
    }

    const elevenVoiceId = resolveElevenLabsVoiceId(voiceId);

    try {
      const payload = buildRequestBody(
        clean,
        modelId || 'eleven_v3',
        voiceStyle,
        rate,
        analyzed,
        options?.previousText,
        options?.nextText,
      );

      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoiceId)}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify(payload),
        },
      );

      if (!res.ok) {
        let msg = `ElevenLabs error (${res.status})`;
        try {
          const errJson = (await res.json()) as { detail?: { message?: string; code?: string } | string };
          if (typeof errJson.detail === 'string') {
            msg = errJson.detail;
          } else if (errJson.detail?.message) {
            msg = errJson.detail.message;
          }
        } catch {
          // ignore json parse error
        }
        if (res.status === 401) {
          msg = 'Invalid ElevenLabs API key (401). Check your key in Voice & Audio.';
        } else if (res.status === 402) {
          msg = 'This Voice Library voice requires an ElevenLabs Starter+ plan (402). Pick a premade voice like Adam/Jessica or upgrade.';
        }
        lastTtsError = msg;
        return null;
      }

      const buf = await res.arrayBuffer();
      if (buf.byteLength < 256) return null;
      lastTtsError = null;
      rawMemoryCache.set(key, buf);
      void idbSet(key, buf);
      return buf;
    } catch {
      lastTtsError = 'Network error reaching ElevenLabs API.';
      return null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, task);
  return task;
}

export async function getVoiceAudioBuffer(
  text: string,
  voiceId: string,
  rate = 1.0,
  audioCtx?: BaseAudioContext,
  modelId = 'eleven_v3',
  voiceStyle = 'dramatic',
  options?: VoiceFetchOptions,
): Promise<AudioBuffer | null> {
  const clean = sanitizeForSpeech(text);
  if (!clean) return null;

  const voiceTone = options?.voiceTone ?? 'auto';
  const key = getTtsCacheKey(voiceId, clean, rate, modelId, voiceStyle, voiceTone);
  const decodedHit = decodedBufferCache.get(key);
  if (decodedHit) return decodedHit;

  const bytes = await fetchVoiceBytes(clean, voiceId, rate, modelId, voiceStyle, options);
  if (!bytes) return null;

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = audioCtx ?? new AudioCtx();
  const shouldClose = !audioCtx;

  try {
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    decodedBufferCache.set(key, decoded);
    return decoded;
  } catch {
    return null;
  } finally {
    if (shouldClose && ctx instanceof AudioContext) {
      ctx.close().catch(() => {});
    }
  }
}

export function getCachedVoiceDuration(
  voiceId: string,
  text: string,
  rate = 1.0,
  modelId = 'eleven_v3',
  voiceStyle = 'dramatic',
  voiceTone: VoiceToneOverride = 'auto',
): number | undefined {
  const hit = decodedBufferCache.get(getTtsCacheKey(voiceId, text, rate, modelId, voiceStyle, voiceTone));
  return hit?.duration;
}

export async function prefetchProjectVoices(
  project: StudioProject,
  timeline: ComputedTimeline,
  audioCtx?: BaseAudioContext,
  onProgress?: (done: number, total: number) => void,
): Promise<{ buffers: Map<string, AudioBuffer>; durations: Record<string, number> }> {
  const buffers = new Map<string, AudioBuffer>();
  const durations: Record<string, number> = {};

  if (!project.audio.voicesEnabled || !getUserElevenLabsApiKey()) {
    return { buffers, durations };
  }

  const jobs = timeline.events
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => ev.message.text.trim().length > 0);
  const total = jobs.length;
  let completed = 0;

  const concurrency = 3;
  let cursor = 0;

  const worker = async () => {
    while (cursor < jobs.length) {
      const { ev, idx } = jobs[cursor++];
      const threadVoice = project.threads[ev.threadIndex]?.voiceId;
      const voiceId =
        ev.message.voiceId ||
        (ev.message.role === 'sender'
          ? project.audio.senderVoice
          : threadVoice || project.audio.receiverVoice);

      const prevEv = idx > 0 ? timeline.events[idx - 1] : undefined;
      const nextEv = idx + 1 < timeline.events.length ? timeline.events[idx + 1] : undefined;
      const previousText =
        prevEv && prevEv.threadIndex === ev.threadIndex ? prevEv.message.text : undefined;
      const nextText =
        nextEv && nextEv.threadIndex === ev.threadIndex ? nextEv.message.text : undefined;

      const buf = await getVoiceAudioBuffer(
        ev.message.text,
        voiceId,
        project.audio.voiceRate,
        audioCtx,
        project.audio.voiceModel || 'eleven_v3',
        project.audio.voiceStyle || 'dramatic',
        {
          voiceTone: ev.message.voiceTone,
          previousText,
          nextText,
        },
      );
      if (buf) {
        buffers.set(ev.message.id, buf);
        durations[ev.message.id] = buf.duration;
      }
      completed += 1;
      onProgress?.(completed, total);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, () => worker()));
  return { buffers, durations };
}
