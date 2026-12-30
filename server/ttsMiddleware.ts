import type { IncomingMessage, ServerResponse } from 'node:http';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

interface VoicePresetConfig {
  edgeVoice: string;
  edgeFallback: string;
  edgePitch: string;
  elevenLabsId: string;
  openAiVoice: string;
  /** True for voices (like Amir Indian accent) not included in ElevenLabs' free premade catalog */
  useEdgeUnlessCustomElevenId?: boolean;
}

// 9 live-verified ElevenLabs voices + 2 native Indian English Amir voices
const VOICE_PRESETS: Record<string, VoicePresetConfig> = {
  adam: {
    edgeVoice: 'en-US-GuyNeural',
    edgeFallback: 'en-US-ChristopherNeural',
    edgePitch: '-7Hz',
    elevenLabsId: 'pNInz6obpgDQGcFmaJgB', // ElevenLabs Adam (iconic viral Shorts male)
    openAiVoice: 'onyx',
  },
  jessica: {
    edgeVoice: 'en-US-JennyNeural',
    edgeFallback: 'en-US-AriaNeural',
    edgePitch: '+3Hz',
    elevenLabsId: 'cgSgspJ2msm6clMCkdW9', // ElevenLabs Jessica (expressive female)
    openAiVoice: 'shimmer',
  },
  amir: {
    edgeVoice: 'en-IN-PrabhatNeural',
    edgeFallback: 'en-IN-PrabhatNeural',
    edgePitch: '+0Hz',
    elevenLabsId: 'CUvmi6RSy4BQr6vnMyEw', // User-selected ElevenLabs Voice Library Amir #1 (requires Starter+)
    openAiVoice: 'onyx',
    useEdgeUnlessCustomElevenId: true,
  },
  'amir-hyped': {
    edgeVoice: 'en-IN-PrabhatNeural',
    edgeFallback: 'en-IN-PrabhatNeural',
    edgePitch: '+10Hz',
    elevenLabsId: 'r1KmysJdVYZjJCm4mL3b', // User-selected ElevenLabs Voice Library Amir #2 (requires Starter+)
    openAiVoice: 'onyx',
    useEdgeUnlessCustomElevenId: true,
  },
  sarah: {
    edgeVoice: 'en-US-AvaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+2Hz',
    elevenLabsId: 'EXAVITQu4vr4xnSDxMaL', // ElevenLabs Sarah (viral Shorts female)
    openAiVoice: 'nova',
  },
  eric: {
    edgeVoice: 'en-US-GuyNeural',
    edgeFallback: 'en-US-BrianNeural',
    edgePitch: '-3Hz',
    elevenLabsId: 'cjVigY5qzO86Huf0OWal', // ElevenLabs Eric (smooth, trustworthy male)
    openAiVoice: 'echo',
  },
  chris: {
    edgeVoice: 'en-US-BrianNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-2Hz',
    elevenLabsId: 'iP95p4xoKVk53GoZ742B', // ElevenLabs Chris (casual guy)
    openAiVoice: 'echo',
  },
  brian: {
    edgeVoice: 'en-US-ChristopherNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-4Hz',
    elevenLabsId: 'nPczCjzI2devNBz1zQrb', // ElevenLabs Brian (deep dramatic narrator)
    openAiVoice: 'onyx',
  },
  laura: {
    edgeVoice: 'en-US-AriaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+2Hz',
    elevenLabsId: 'FGY2WhTYpPnrIDTdsKH5', // ElevenLabs Laura (upbeat sassy female)
    openAiVoice: 'nova',
  },
  liam: {
    edgeVoice: 'en-US-AndrewMultilingualNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-2Hz',
    elevenLabsId: 'TX3LPaxmHKxFdv7VOQHJ', // ElevenLabs Liam (energetic young male)
    openAiVoice: 'fable',
  },
  matilda: {
    edgeVoice: 'en-US-EmmaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+0Hz',
    elevenLabsId: 'XrExE9yKIg1WjnnlVkGX', // ElevenLabs Matilda (warm clear female)
    openAiVoice: 'alloy',
  },
};

const LEGACY_VOICE_ALIAS: Record<string, string> = {
  rachel: 'sarah',
  josh: 'chris',
  emma: 'matilda',
  'en-US-AndrewNeural': 'adam',
  'en-US-AndrewMultilingualNeural': 'liam',
  'en-US-GuyNeural': 'adam',
  'en-US-ChristopherNeural': 'brian',
  'en-US-BrianNeural': 'chris',
  'en-US-AvaNeural': 'sarah',
  'en-US-JennyNeural': 'jessica',
  'en-US-AriaNeural': 'laura',
  'en-US-EmmaNeural': 'matilda',
};

const serverAudioCache = new Map<string, Buffer>();
const rateWindow = new Map<string, { count: number; resetAt: number }>();

function resolveVoicePreset(rawVoiceId: string): { key: string; config: VoicePresetConfig } {
  const mapped = LEGACY_VOICE_ALIAS[rawVoiceId] ?? rawVoiceId.toLowerCase();
  const key = VOICE_PRESETS[mapped] ? mapped : 'adam';
  return { key, config: VOICE_PRESETS[key] };
}

export function resolveActiveTtsProvider(env: Record<string, string | undefined> = process.env): 'elevenlabs' | 'openai' | 'edge' {
  const preferred = (env.TTS_PROVIDER || '').toLowerCase();
  if (preferred === 'elevenlabs' && env.ELEVENLABS_API_KEY) return 'elevenlabs';
  if (preferred === 'openai' && env.OPENAI_API_KEY) return 'openai';
  if (!preferred && env.ELEVENLABS_API_KEY) return 'elevenlabs';
  if (!preferred && env.OPENAI_API_KEY) return 'openai';
  return 'edge';
}

function sanitizeForSpeech(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F]/gu, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function rateToPercent(rate: number): string {
  const clamped = Math.max(0.75, Math.min(1.5, Number.isFinite(rate) ? rate : 1.0));
  const pct = Math.round((clamped - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

async function synthesizeEdgeOnce(
  text: string,
  edgeVoice: string,
  rate: number,
  pitch: string,
): Promise<Buffer> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 20000 });
  try {
    await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), {
      rate: rateToPercent(rate),
      pitch,
      volume: '+0%',
    });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const audio = Buffer.concat(chunks);
    if (audio.byteLength < 128) {
      throw new Error('Edge TTS returned an empty audio stream');
    }
    return audio;
  } finally {
    tts.close();
  }
}

async function synthesizeEdgeTts(text: string, preset: VoicePresetConfig, rate: number): Promise<Buffer> {
  const attempts: Array<{ voice: string; pitch: string }> = [
    { voice: preset.edgeVoice, pitch: preset.edgePitch },
    { voice: preset.edgeVoice, pitch: preset.edgePitch },
    { voice: preset.edgeFallback, pitch: '+0Hz' },
  ];
  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    try {
      return await synthesizeEdgeOnce(text, attempts[i].voice, rate, attempts[i].pitch);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 180 * (i + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Edge TTS synthesis failed');
}

async function synthesizeOpenAiTts(
  text: string,
  preset: VoicePresetConfig,
  rate: number,
  apiKey: string,
): Promise<Buffer> {
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'tts-1',
      voice: preset.openAiVoice,
      input: text,
      speed: Math.max(0.75, Math.min(1.5, rate)),
      response_format: 'mp3',
    }),
  });
  if (!res.ok) throw new Error(`OpenAI TTS error ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const ALLOWED_ELEVEN_MODELS = new Set([
  'eleven_multilingual_v2',
  'eleven_turbo_v2_5',
  'eleven_flash_v2_5',
]);

function resolveVoiceSettings(style?: string, rate = 1.0) {
  const speed = Math.max(0.7, Math.min(1.2, Number.isFinite(rate) ? rate : 1.0));
  if (style === 'calm') {
    return { stability: 0.72, similarity_boost: 0.76, style: 0.0, use_speaker_boost: true, speed };
  }
  if (style === 'natural') {
    return { stability: 0.5, similarity_boost: 0.78, style: 0.16, use_speaker_boost: true, speed };
  }
  // dramatic (default for viral texting Shorts)
  return { stability: 0.36, similarity_boost: 0.82, style: 0.35, use_speaker_boost: true, speed };
}

async function synthesizeElevenLabsTts(
  text: string,
  preset: VoicePresetConfig,
  rate: number,
  apiKey: string,
  rawModelId?: string,
  rawStyle?: string,
): Promise<Buffer> {
  const modelId = rawModelId && ALLOWED_ELEVEN_MODELS.has(rawModelId) ? rawModelId : 'eleven_multilingual_v2';
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(preset.elevenLabsId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: resolveVoiceSettings(rawStyle, rate),
      }),
    },
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`ElevenLabs TTS error ${res.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Shared server-side TTS synthesis (strict — no silent fallback to another provider).
 */
export async function generateTtsMp3(
  rawText: string,
  rawVoiceId: string,
  rawRate = 1.0,
  env: Record<string, string | undefined> = process.env,
  rawModelId?: string,
  rawStyle?: string,
): Promise<{ audio: Buffer; provider: 'elevenlabs' | 'openai' | 'edge' }> {
  const text = sanitizeForSpeech(rawText);
  if (!text) throw new Error('Empty text');

  const { key, config } = resolveVoicePreset(rawVoiceId);
  const rate = Math.max(0.75, Math.min(1.5, Number(rawRate) || 1.0));
  const modelId = rawModelId && ALLOWED_ELEVEN_MODELS.has(rawModelId) ? rawModelId : 'eleven_multilingual_v2';
  const styleKey = rawStyle === 'calm' || rawStyle === 'natural' ? rawStyle : 'dramatic';
  const desiredProvider = resolveActiveTtsProvider(env);

  if ((env.TTS_PROVIDER || '').toLowerCase() === 'elevenlabs' && !env.ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const paidLibraryEnabled = (env.ELEVENLABS_PAID_LIBRARY || '').toLowerCase() === 'true';
  const customAmirElevenId = (env.ELEVENLABS_AMIR_VOICE_ID || '').trim();
  const canUseElevenForLibraryVoice = Boolean(
    desiredProvider === 'elevenlabs' &&
      env.ELEVENLABS_API_KEY &&
      (paidLibraryEnabled || customAmirElevenId),
  );
  const isAmirEdgeVoice = Boolean(config.useEdgeUnlessCustomElevenId && !canUseElevenForLibraryVoice);
  const effectiveProvider: 'elevenlabs' | 'openai' | 'edge' = isAmirEdgeVoice ? 'edge' : desiredProvider;

  const cacheKey = `${effectiveProvider}:${modelId}:${styleKey}:${key}:${rate.toFixed(2)}:${text}`;
  const cached = serverAudioCache.get(cacheKey);
  if (cached) return { audio: cached, provider: effectiveProvider };

  let audio: Buffer;
  if (isAmirEdgeVoice) {
    const amirRate = key === 'amir-hyped' ? Math.min(1.5, rate * 1.08) : rate;
    audio = await synthesizeEdgeTts(text, config, amirRate);
  } else if (desiredProvider === 'elevenlabs' && env.ELEVENLABS_API_KEY) {
    const effectiveConfig =
      config.useEdgeUnlessCustomElevenId && customAmirElevenId && key === 'amir'
        ? { ...config, elevenLabsId: customAmirElevenId }
        : config;
    audio = await synthesizeElevenLabsTts(text, effectiveConfig, rate, env.ELEVENLABS_API_KEY, modelId, styleKey);
  } else if (desiredProvider === 'openai' && env.OPENAI_API_KEY) {
    audio = await synthesizeOpenAiTts(text, config, rate, env.OPENAI_API_KEY);
  } else {
    audio = await synthesizeEdgeTts(text, config, rate);
  }

  if (serverAudioCache.size >= 250) {
    const firstKey = serverAudioCache.keys().next().value;
    if (firstKey) serverAudioCache.delete(firstKey);
  }
  serverAudioCache.set(cacheKey, audio);
  return { audio, provider: effectiveProvider };
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateWindow.get(ip);
  if (!entry || now > entry.resetAt) {
    rateWindow.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 90) return false;
  entry.count += 1;
  return true;
}

export function createTtsMiddleware(env: Record<string, string | undefined>) {
  return async function ttsMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): Promise<void> {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/api/tts') {
      next();
      return;
    }

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ provider: resolveActiveTtsProvider(env) }));
      return;
    }

    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Method Not Allowed' }));
      return;
    }

    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local');
    if (!checkRateLimit(ip)) {
      res.statusCode = 429;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Rate limit exceeded. Try again in a minute.' }));
      return;
    }

    try {
      const bodyChunks: Buffer[] = [];
      let totalSize = 0;
      for await (const chunk of req) {
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalSize += b.length;
        if (totalSize > 16_384) {
          res.statusCode = 413;
          res.end(JSON.stringify({ error: 'Payload too large' }));
          return;
        }
        bodyChunks.push(b);
      }

      const payload = JSON.parse(Buffer.concat(bodyChunks).toString('utf8')) as {
        text?: string;
        voiceId?: string;
        rate?: number;
        modelId?: string;
        voiceStyle?: string;
      };

      const { audio, provider } = await generateTtsMp3(
        payload.text ?? '',
        payload.voiceId ?? 'adam',
        payload.rate ?? 1.0,
        env,
        payload.modelId,
        payload.voiceStyle,
      );

      res.statusCode = 200;
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-TTS-Provider', provider);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Content-Length', String(audio.byteLength));
      res.end(audio);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: message }));
    }
  };
}
