import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

interface VoicePresetConfig {
  edgeVoice: string;
  edgeFallback: string;
  edgePitch: string;
  elevenLabsId: string;
  openAiVoice: string;
  useEdgeUnlessCustomElevenId?: boolean;
}

const VOICE_PRESETS: Record<string, VoicePresetConfig> = {
  adam: {
    edgeVoice: 'en-US-GuyNeural',
    edgeFallback: 'en-US-ChristopherNeural',
    edgePitch: '-7Hz',
    elevenLabsId: 'pNInz6obpgDQGcFmaJgB',
    openAiVoice: 'onyx',
  },
  jessica: {
    edgeVoice: 'en-US-JennyNeural',
    edgeFallback: 'en-US-AriaNeural',
    edgePitch: '+3Hz',
    elevenLabsId: 'cgSgspJ2msm6clMCkdW9',
    openAiVoice: 'shimmer',
  },
  amir: {
    edgeVoice: 'en-IN-PrabhatNeural',
    edgeFallback: 'en-IN-PrabhatNeural',
    edgePitch: '+0Hz',
    elevenLabsId: 'CUvmi6RSy4BQr6vnMyEw',
    openAiVoice: 'onyx',
    useEdgeUnlessCustomElevenId: true,
  },
  'amir-hyped': {
    edgeVoice: 'en-IN-PrabhatNeural',
    edgeFallback: 'en-IN-PrabhatNeural',
    edgePitch: '+10Hz',
    elevenLabsId: 'r1KmysJdVYZjJCm4mL3b',
    openAiVoice: 'onyx',
    useEdgeUnlessCustomElevenId: true,
  },
  eric: {
    edgeVoice: 'en-US-GuyNeural',
    edgeFallback: 'en-US-BrianNeural',
    edgePitch: '-3Hz',
    elevenLabsId: 'cjVigY5qzO86Huf0OWal',
    openAiVoice: 'echo',
  },
  chris: {
    edgeVoice: 'en-US-BrianNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-2Hz',
    elevenLabsId: 'iP95p4xoKVk53GoZ742B',
    openAiVoice: 'echo',
  },
  sarah: {
    edgeVoice: 'en-US-AvaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+2Hz',
    elevenLabsId: 'EXAVITQu4vr4xnSDxMaL',
    openAiVoice: 'nova',
  },
  brian: {
    edgeVoice: 'en-US-ChristopherNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-4Hz',
    elevenLabsId: 'nPczCjzI2devNBz1zQrb',
    openAiVoice: 'onyx',
  },
  laura: {
    edgeVoice: 'en-US-AriaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+2Hz',
    elevenLabsId: 'FGY2WhTYpPnrIDTdsKH5',
    openAiVoice: 'nova',
  },
  liam: {
    edgeVoice: 'en-US-AndrewMultilingualNeural',
    edgeFallback: 'en-US-GuyNeural',
    edgePitch: '-2Hz',
    elevenLabsId: 'TX3LPaxmHKxFdv7VOQHJ',
    openAiVoice: 'fable',
  },
  matilda: {
    edgeVoice: 'en-US-EmmaNeural',
    edgeFallback: 'en-US-JennyNeural',
    edgePitch: '+0Hz',
    elevenLabsId: 'XrExE9yKIg1WjnnlVkGX',
    openAiVoice: 'alloy',
  },
};

const LEGACY_ALIAS: Record<string, string> = {
  rachel: 'jessica',
  josh: 'chris',
  emma: 'matilda',
};

const ALLOWED_MODELS = new Set([
  'eleven_multilingual_v2',
  'eleven_turbo_v2_5',
  'eleven_flash_v2_5',
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'X-TTS-Provider',
};

function resolveProvider(): 'elevenlabs' | 'openai' | 'unconfigured' {
  const preferred = (process.env.TTS_PROVIDER || '').toLowerCase();
  const elevenKey = process.env.ELEVENLABS_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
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

async function synthesizeEdgeIndian(text: string, voice: string, rate: number, pitch: string): Promise<Uint8Array> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 22000 });
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), {
      rate: rateToPercent(rate),
      pitch,
      volume: '+0%',
    });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (buf.byteLength < 128) throw new Error('Indian neural voice returned empty stream');
    return new Uint8Array(buf);
  } finally {
    tts.close();
  }
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function GET(): Response {
  return Response.json({ provider: resolveProvider() }, { status: 200, headers: CORS_HEADERS });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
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

    const rawVoice = (body.voiceId ?? 'adam').toLowerCase();
    const mapped = LEGACY_ALIAS[rawVoice] ?? rawVoice;
    const key = VOICE_PRESETS[mapped] ? mapped : 'adam';
    const preset = VOICE_PRESETS[key];

    const rate = Math.max(0.75, Math.min(1.5, Number(body.rate) || 1.0));
    const modelId = body.modelId && ALLOWED_MODELS.has(body.modelId) ? body.modelId : 'eleven_multilingual_v2';
    const style = body.voiceStyle;

    const provider = resolveProvider();
    const paidLibrary = (process.env.ELEVENLABS_PAID_LIBRARY || '').toLowerCase() === 'true';
    const customAmirId = (process.env.ELEVENLABS_AMIR_VOICE_ID || '').trim();
    const canUseElevenForLibrary = Boolean(provider === 'elevenlabs' && (paidLibrary || customAmirId));
    const isAmirEdge = Boolean(preset.useEdgeUnlessCustomElevenId && !canUseElevenForLibrary);

    if (!isAmirEdge && provider === 'unconfigured') {
      return Response.json(
        { error: 'ELEVENLABS_API_KEY is not configured in Vercel Environment Variables (strict mode, no fallback).' },
        { status: 500, headers: CORS_HEADERS },
      );
    }

    let audioBytes: Uint8Array;
    let headerProvider: string = provider;

    if (isAmirEdge) {
      const amirRate = key === 'amir-hyped' ? Math.min(1.5, rate * 1.08) : rate;
      audioBytes = await synthesizeEdgeIndian(text, preset.edgeVoice, amirRate, preset.edgePitch);
      headerProvider = 'edge';
    } else if (provider === 'elevenlabs') {
      const elevenKey = process.env.ELEVENLABS_API_KEY!;
      const targetVoiceId =
        preset.useEdgeUnlessCustomElevenId && customAmirId && key === 'amir' ? customAmirId : preset.elevenLabsId;
      const speed = Math.max(0.7, Math.min(1.2, rate));
      const voiceSettings =
        style === 'calm'
          ? { stability: 0.72, similarity_boost: 0.76, style: 0.0, use_speaker_boost: true, speed }
          : style === 'natural'
            ? { stability: 0.5, similarity_boost: 0.78, style: 0.16, use_speaker_boost: true, speed }
            : { stability: 0.36, similarity_boost: 0.82, style: 0.35, use_speaker_boost: true, speed };

      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetVoiceId)}`, {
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
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`ElevenLabs error ${res.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`);
      }
      audioBytes = new Uint8Array(await res.arrayBuffer());
    } else {
      const openAiKey = process.env.OPENAI_API_KEY!;
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice: preset.openAiVoice,
          input: text,
          speed: rate,
          response_format: 'mp3',
        }),
      });
      if (!res.ok) throw new Error(`OpenAI TTS error ${res.status}`);
      audioBytes = new Uint8Array(await res.arrayBuffer());
    }

    return new Response(new Uint8Array(audioBytes), {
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
}
