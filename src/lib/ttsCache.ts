import type { ComputedTimeline, StudioProject } from '../types/klipchat';

const DB_NAME = 'klipchat_tts_cache_v3';
const STORE_NAME = 'audio_blobs';

const rawMemoryCache = new Map<string, ArrayBuffer>();
const decodedBufferCache = new Map<string, AudioBuffer>();
const inflightRequests = new Map<string, Promise<ArrayBuffer | null>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let activeProviderTag = 'auto';
let providerCheckPromise: Promise<string> | null = null;

async function getActiveProviderTag(): Promise<string> {
  if (providerCheckPromise) return providerCheckPromise;
  providerCheckPromise = fetch(getTtsEndpointUrl(), { method: 'GET' })
    .then((r) => (r.ok ? (r.json() as Promise<{ provider?: string }>) : { provider: 'auto' }))
    .then((data) => {
      activeProviderTag = data.provider || 'auto';
      return activeProviderTag;
    })
    .catch(() => activeProviderTag);
  return providerCheckPromise;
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

export async function getActiveTtsProvider(): Promise<string> {
  return getActiveProviderTag();
}

export function getTtsCacheKey(
  voiceId: string,
  text: string,
  rate = 1.0,
  provider = activeProviderTag,
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): string {
  const normRate = rate.toFixed(2);
  const normText = text.trim();
  return `${provider}:${modelId}:${voiceStyle}:${voiceId}:${normRate}:${normText}`;
}

export function getTtsEndpointUrl(): string {
  const custom = (import.meta.env.VITE_TTS_API_ENDPOINT as string | undefined)?.trim();
  return custom || '/api/tts';
}

/**
 * Fetches MP3 bytes for (voiceId, text, rate) via `/api/tts` with 3-tier caching:
 * 1. In-memory ArrayBuffer cache (instant)
 * 2. IndexedDB persistent cache (instant across reloads)
 * 3. Deduplicated POST to /api/tts (zero-setup Edge Neural TTS)
 */
export async function fetchVoiceBytes(
  text: string,
  voiceId: string,
  rate = 1.0,
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): Promise<ArrayBuffer | null> {
  const clean = text.trim();
  if (!clean) return null;

  const provider = await getActiveProviderTag();
  const key = getTtsCacheKey(voiceId, clean, rate, provider, modelId, voiceStyle);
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

    try {
      const res = await fetch(getTtsEndpointUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean.slice(0, 400),
          voiceId,
          rate,
          modelId,
          voiceStyle,
        }),
      });
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 256) return null;
      rawMemoryCache.set(key, buf);
      void idbSet(key, buf);
      return buf;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, task);
  return task;
}

/**
 * Returns a decoded Web Audio `AudioBuffer` for a voice line.
 */
export async function getVoiceAudioBuffer(
  text: string,
  voiceId: string,
  rate = 1.0,
  audioCtx?: BaseAudioContext,
  modelId = 'eleven_multilingual_v2',
  voiceStyle = 'dramatic',
): Promise<AudioBuffer | null> {
  const clean = text.trim();
  if (!clean) return null;

  const provider = await getActiveProviderTag();
  const key = getTtsCacheKey(voiceId, clean, rate, provider, modelId, voiceStyle);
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
    decodedBufferCache.set(getTtsCacheKey(voiceId, clean, rate, activeProviderTag, modelId, voiceStyle), decoded);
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

/**
 * Prefetches and decodes all neural TTS lines for a project (bounded concurrency = 3),
 * returning both a `Map<msgId, AudioBuffer>` and measured durations `Record<msgId, seconds>`
 * so preview and offline export timelines stay 100% synced to spoken voice lengths!
 */
export async function prefetchProjectVoices(
  project: StudioProject,
  timeline: ComputedTimeline,
  audioCtx?: BaseAudioContext,
  onProgress?: (done: number, total: number) => void,
): Promise<{ buffers: Map<string, AudioBuffer>; durations: Record<string, number> }> {
  const buffers = new Map<string, AudioBuffer>();
  const durations: Record<string, number> = {};

  if (!project.audio.voicesEnabled) {
    return { buffers, durations };
  }

  const jobs = timeline.events.filter((ev) => ev.message.text.trim().length > 0);
  const total = jobs.length;
  let completed = 0;

  // Bounded concurrency (3) keeps Edge TTS fast without rate-limit spikes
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
