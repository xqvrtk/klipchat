import { CURATED_VOICES, type CuratedVoice } from '../data/presets';
import type { ComputedTimeline, StudioProject } from '../types/klipchat';

const DB_NAME = 'klipchat_tts_cache_v4';
const STORE_NAME = 'audio_blobs';
const API_KEY_STORAGE = 'klipchat_elevenlabs_api_key_v1';
const USER_VOICES_STORAGE = 'klipchat_elevenlabs_user_voices_v1';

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
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): string {
  const resolved = resolveElevenLabsVoiceId(voiceId);
  const normRate = rate.toFixed(2);
  const normText = text.trim();
  return `elevenlabs:${modelId}:${voiceStyle}:${resolved}:${normRate}:${normText}`;
}

function sanitizeForSpeech(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F]/gu, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

function buildVoiceSettings(voiceStyle: string, rate: number) {
  const speed = Math.max(0.7, Math.min(1.2, Number.isFinite(rate) ? rate : 1.0));
  if (voiceStyle === 'calm') {
    return { stability: 0.72, similarity_boost: 0.76, style: 0.0, use_speaker_boost: true, speed };
  }
  if (voiceStyle === 'natural') {
    return { stability: 0.5, similarity_boost: 0.78, style: 0.16, use_speaker_boost: true, speed };
  }
  return { stability: 0.36, similarity_boost: 0.82, style: 0.35, use_speaker_boost: true, speed };
}

/**
 * Fetches MP3 bytes straight from ElevenLabs using the user's browser-stored API key,
 * with 3-tier caching (memory -> IndexedDB -> direct ElevenLabs API).
 */
export async function fetchVoiceBytes(
  text: string,
  voiceId: string,
  rate = 1.0,
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): Promise<ArrayBuffer | null> {
  const clean = sanitizeForSpeech(text);
  if (!clean) return null;

  const key = getTtsCacheKey(voiceId, clean, rate, modelId, voiceStyle);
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
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoiceId)}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: clean,
            model_id: modelId || 'eleven_multilingual_v2',
            voice_settings: buildVoiceSettings(voiceStyle, rate),
          }),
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
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): Promise<AudioBuffer | null> {
  const clean = sanitizeForSpeech(text);
  if (!clean) return null;

  const key = getTtsCacheKey(voiceId, clean, rate, modelId, voiceStyle);
  const decodedHit = decodedBufferCache.get(key);
  if (decodedHit) return decodedHit;

  const bytes = await fetchVoiceBytes(clean, voiceId, rate, modelId, voiceStyle);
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

export function getCachedVoiceDuration(voiceId: string, text: string, rate = 1.0): number | undefined {
  const hit = decodedBufferCache.get(getTtsCacheKey(voiceId, text, rate));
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

  const jobs = timeline.events.filter((ev) => ev.message.text.trim().length > 0);
  const total = jobs.length;
  let completed = 0;

  const concurrency = 3;
  let cursor = 0;

  const worker = async () => {
    while (cursor < jobs.length) {
      const ev = jobs[cursor++];
      const threadVoice = project.threads[ev.threadIndex]?.voiceId;
      const voiceId =
        ev.message.voiceId ||
        (ev.message.role === 'sender'
          ? project.audio.senderVoice
          : threadVoice || project.audio.receiverVoice);

      const buf = await getVoiceAudioBuffer(
        ev.message.text,
        voiceId,
        project.audio.voiceRate,
        audioCtx,
        project.audio.voiceModel || 'eleven_multilingual_v2',
        project.audio.voiceStyle || 'dramatic',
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
