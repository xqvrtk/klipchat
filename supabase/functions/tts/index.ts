/**
 * KlipChat Production TTS Endpoint — Supabase Edge Function (Deno)
 * - Strict ElevenLabs (or OpenAI) TTS for English premade voices (zero silent fallback).
 * - Dedicated Indian English neural voice (`en-IN-PrabhatNeural`) for `amir` / `amir-hyped`
 *   unless `ELEVENLABS_AMIR_VOICE_ID` is configured in Supabase secrets.
 *
 * Deploy:
 *   supabase functions deploy tts --no-verify-jwt
 * Secrets:
 *   supabase secrets set TTS_PROVIDER=elevenlabs ELEVENLABS_API_KEY=sk_...
 */

import { MsEdgeTTS, OUTPUT_FORMAT } from 'npm:msedge-tts@2.1.1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-TTS-Provider',
};

interface VoicePresetConfig {
  elevenLabsId: string;
  openAiVoice: string;
  edgeVoice?: string;
  edgePitch?: string;
  useEdgeUnlessCustomElevenId?: boolean;
}

const VOICE_PRESETS: Record<string, VoicePresetConfig> = {
  adam: { elevenLabsId: 'pNInz6obpgDQGcFmaJgB', openAiVoice: 'onyx' },
  jessica: { elevenLabsId: 'cgSgspJ2msm6clMCkdW9', openAiVoice: 'shimmer' },
  amir: {
    elevenLabsId: 'CUvmi6RSy4BQr6vnMyEw',
    openAiVoice: 'onyx',
    edgeVoice: 'en-IN-PrabhatNeural',
    edgePitch: '+0Hz',
    useEdgeUnlessCustomElevenId: true,
  },
  'amir-hyped': {
    elevenLabsId: 'r1KmysJdVYZjJCm4mL3b',
    openAiVoice: 'onyx',
    edgeVoice: 'en-IN-PrabhatNeural',
    edgePitch: '+10Hz',
    useEdgeUnlessCustomElevenId: true,
  },
  eric: { elevenLabsId: 'cjVigY5qzO86Huf0OWal', openAiVoice: 'echo' },
  chris: { elevenLabsId: 'iP95p4xoKVk53GoZ742B', openAiVoice: 'echo' },
  sarah: { elevenLabsId: 'EXAVITQu4vr4xnSDxMaL', openAiVoice: 'nova' },
  brian: { elevenLabsId: 'nPczCjzI2devNBz1zQrb', openAiVoice: 'onyx' },
  laura: { elevenLabsId: 'FGY2WhTYpPnrIDTdsKH5', openAiVoice: 'nova' },
  liam: { elevenLabsId: 'TX3LPaxmHKxFdv7VOQHJ', openAiVoice: 'fable' },
  matilda: { elevenLabsId: 'XrExE9yKIg1WjnnlVkGX', openAiVoice: 'alloy' },
};

const LEGACY_VOICE_ALIAS: Record<string, string> = {
  rachel: 'jessica',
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

const ALLOWED_ELEVEN_MODELS = new Set([
  'eleven_multilingual_v2',
  'eleven_turbo_v2_5',
  'eleven_flash_v2_5',
]);

function resolvePreset(raw: string): { key: string; config: VoicePresetConfig } {
  const mapped = LEGACY_VOICE_ALIAS[raw] ?? raw.toLowerCase();
  const key = VOICE_PRESETS[mapped] ? mapped : 'adam';
  return { key, config: VOICE_PRESETS[key] };
}

function resolveProvider(): 'elevenlabs' | 'openai' | 'unconfigured' {
  const preferred = (Deno.env.get('TTS_PROVIDER') ?? '').toLowerCase();
  const elevenKey = Deno.env.get('ELEVENLABS_API_KEY');
  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  if (preferred === 'openai' && openAiKey) return 'openai';
  if (elevenKey) return 'elevenlabs';
  if (openAiKey) return 'openai';
  return 'unconfigured';
}

function sanitize(input: string): string {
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

async function synthesizeIndianEdgeVoice(
  text: string,
  edgeVoice: string,
  rate: number,
  pitch: string,
): Promise<Uint8Array> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 25000 });
  try {
    await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), {
      rate: rateToPercent(rate),
      pitch,
      volume: '+0%',
    });
    const parts: Uint8Array[] = [];
    for await (const chunk of audioStream) {
      parts.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    }
    const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.byteLength;
    }
    return out;
  } finally {
    tts.close();
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method === 'GET') {
    return Response.json({ provider: resolveProvider() }, { status: 200, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method Not Allowed' }, { status: 405, headers: CORS_HEADERS });
  }

  try {
    const body = (await req.json()) as {
      text?: string;
      voiceId?: string;
      rate?: number;
      modelId?: string;
      voiceStyle?: string;
    };
    const text = sanitize(body.text ?? '');
    if (!text) {
      return Response.json({ error: 'Missing text' }, { status: 400, headers: CORS_HEADERS });
    }

    const { key, config } = resolvePreset(body.voiceId ?? 'adam');
    const rate = Math.max(0.75, Math.min(1.5, Number(body.rate) || 1.0));
    const modelId =
      body.modelId && ALLOWED_ELEVEN_MODELS.has(body.modelId) ? body.modelId : 'eleven_multilingual_v2';
    const voiceStyle = body.voiceStyle;
    const paidLibraryEnabled = (Deno.env.get('ELEVENLABS_PAID_LIBRARY') ?? '').toLowerCase() === 'true';
    const customAmirId = (Deno.env.get('ELEVENLABS_AMIR_VOICE_ID') ?? '').trim();
    const provider = resolveProvider();
    const canUseElevenForLibrary = Boolean(provider === 'elevenlabs' && (paidLibraryEnabled || customAmirId));
    const isAmirEdge = Boolean(config.useEdgeUnlessCustomElevenId && !canUseElevenForLibrary);

    if (!isAmirEdge && provider === 'unconfigured') {
      return Response.json(
        { error: 'ELEVENLABS_API_KEY is not configured in Supabase secrets (strict mode, no fallback).' },
        { status: 500, headers: CORS_HEADERS },
      );
    }

    let audioBytes: Uint8Array;
    let headerProvider = provider;

    if (isAmirEdge) {
      const amirRate = key === 'amir-hyped' ? Math.min(1.5, rate * 1.08) : rate;
      audioBytes = await synthesizeIndianEdgeVoice(
        text,
        config.edgeVoice || 'en-IN-PrabhatNeural',
        amirRate,
        config.edgePitch || '+0Hz',
      );
      headerProvider = 'edge' as typeof provider;
    } else if (provider === 'elevenlabs') {
      const elevenKey = Deno.env.get('ELEVENLABS_API_KEY')!;
      const targetVoiceId =
        config.useEdgeUnlessCustomElevenId && customAmirId && key === 'amir' ? customAmirId : config.elevenLabsId;
      const speed = Math.max(0.7, Math.min(1.2, rate));
      const voiceSettings =
        voiceStyle === 'calm'
          ? { stability: 0.72, similarity_boost: 0.76, style: 0.0, use_speaker_boost: true, speed }
          : voiceStyle === 'natural'
            ? { stability: 0.5, similarity_boost: 0.78, style: 0.16, use_speaker_boost: true, speed }
            : { stability: 0.36, similarity_boost: 0.82, style: 0.35, use_speaker_boost: true, speed };

      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${targetVoiceId}`, {
        method: 'POST',
        headers: {
          'xi-api-key': elevenKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: voiceSettings,
        }),
      });
      if (!r.ok) {
        const detail = await r.text().catch(() => '');
        throw new Error(`ElevenLabs error ${r.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`);
      }
      audioBytes = new Uint8Array(await r.arrayBuffer());
    } else {
      const openAiKey = Deno.env.get('OPENAI_API_KEY')!;
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'tts-1',
          voice: config.openAiVoice,
          input: text,
          speed: rate,
          response_format: 'mp3',
        }),
      });
      if (!r.ok) throw new Error(`OpenAI TTS error ${r.status}`);
      audioBytes = new Uint8Array(await r.arrayBuffer());
    }

    return new Response(audioBytes, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'audio/mpeg',
        'X-TTS-Provider': headerProvider,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS failed';
    return Response.json({ error: message }, { status: 500, headers: CORS_HEADERS });
  }
});
