import type { IncomingMessage, ServerResponse } from 'node:http';

const ALLOWED_BUILTIN_VOICES = new Set([
  'pNInz6obpgDQGcFmaJgB', // Adam
  'cgSgspJ2msm6clMCkdW9', // Jessica
  'CUvmi6RSy4BQr6vnMyEw', // Amir #1
  'r1KmysJdVYZjJCm4mL3b', // Amir #2
  'cjVigY5qzO86Huf0OWal', // Eric
  'iP95p4xoKVk53GoZ742B', // Chris
  'EXAVITQu4vr4xnSDxMaL', // Sarah
  'nPczCjzI2devNBz1zQrb', // Brian
  'FGY2WhTYpPnrIDTdsKH5', // Laura
  'TX3LPaxmHKxFdv7VOQHJ', // Liam
  'XrExE9yKIg1WjnnlVkGX', // Matilda
]);

const ALLOWED_MODELS = new Set([
  'eleven_v3',
  'eleven_multilingual_v2',
  'eleven_turbo_v2_5',
  'eleven_flash_v2_5',
]);

function isAllowedOrigin(req: IncomingMessage): boolean {
  const origin = String(req.headers.origin || req.headers.referer || '');
  if (!origin) return true; // Same-origin requests without Origin header
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return (
      host === 'klipchat.vercel.app' ||
      host.endsWith('.vercel.app') ||
      host === 'klipchat.app' ||
      host.endsWith('.klipchat.app') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  if (!isAllowedOrigin(req)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Forbidden origin' }));
    return;
  }

  const serverKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!serverKey) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'Built-in voice engine is temporarily unavailable. Add your own ElevenLabs key under Voice & Audio.',
      }),
    );
    return;
  }

  let voiceId = '';
  let modelId = 'eleven_v3';
  let text = '';
  let stability = 0.0;
  let rate = 1.0;
  let styleVal = 0.35;
  let similarityBoost = 0.82;

  try {
    if (req.method === 'GET') {
      const url = new URL(req.url || '/api/tts', 'https://klipchat.vercel.app');
      voiceId = (url.searchParams.get('voiceId') || '').trim();
      modelId = (url.searchParams.get('modelId') || 'eleven_v3').trim();
      text = (url.searchParams.get('text') || '').trim();
      stability = Number(url.searchParams.get('stability') ?? '0');
      rate = Number(url.searchParams.get('rate') ?? '1');
      styleVal = Number(url.searchParams.get('style') ?? '0.35');
      similarityBoost = Number(url.searchParams.get('similarity') ?? '0.82');
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      voiceId = String(parsed.voiceId || '').trim();
      modelId = String(parsed.modelId || 'eleven_v3').trim();
      text = String(parsed.text || '').trim();
      stability = Number(parsed.stability ?? 0);
      rate = Number(parsed.rate ?? 1);
      styleVal = Number(parsed.style ?? 0.35);
      similarityBoost = Number(parsed.similarity ?? 0.82);
    }
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid TTS request parameters.' }));
    return;
  }

  if (!text || text.length > 360) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Line must be between 1 and 360 characters.' }));
    return;
  }

  if (!ALLOWED_BUILTIN_VOICES.has(voiceId)) {
    voiceId = 'pNInz6obpgDQGcFmaJgB';
  }
  if (!ALLOWED_MODELS.has(modelId)) {
    modelId = 'eleven_v3';
  }

  const payload =
    modelId === 'eleven_v3'
      ? {
          text,
          model_id: 'eleven_v3',
          voice_settings: {
            stability: stability >= 0.75 ? 1.0 : stability >= 0.25 ? 0.5 : 0.0,
          },
        }
      : {
          text,
          model_id: modelId,
          voice_settings: {
            stability: Math.max(0, Math.min(1, Number.isFinite(stability) ? stability : 0.36)),
            similarity_boost: Math.max(0, Math.min(1, Number.isFinite(similarityBoost) ? similarityBoost : 0.82)),
            style: Math.max(0, Math.min(1, Number.isFinite(styleVal) ? styleVal : 0.35)),
            use_speaker_boost: true,
            speed: Math.max(0.7, Math.min(1.2, Number.isFinite(rate) ? rate : 1.0)),
          },
        };

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': serverKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify(payload),
      },
    );

    if (!upstream.ok) {
      let msg = `Voice engine error (${upstream.status})`;
      try {
        const errJson = (await upstream.json()) as { detail?: { message?: string } | string };
        if (typeof errJson.detail === 'string') msg = errJson.detail;
        else if (errJson.detail?.message) msg = errJson.detail.message;
      } catch {
        // ignore
      }
      res.statusCode = upstream.status === 402 ? 402 : upstream.status === 429 ? 429 : 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: msg }));
      return;
    }

    const audioBytes = Buffer.from(await upstream.arrayBuffer());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBytes.length));
    // Cache at Vercel Edge CDN for 30 days so repeated starter lines cost $0!
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400');
    res.end(audioBytes);
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Could not reach voice provider.' }));
  }
}
