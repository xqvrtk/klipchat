import type {
  ChatTheme,
  ComputedTimeline,
  MessageSfxId,
  MusicTrackId,
  SenderRole,
  SfxPackId,
  StudioProject,
  VoiceToneOverride,
} from '../types/klipchat';
import { computeTimeline } from './timeline';
import { resolveAutoBoomEventIds } from './expressions';
import {
  analyzeVoiceLine,
  getToneGainMultiplier,
  getVoiceAudioBuffer,
  prefetchProjectVoices,
} from './ttsCache';

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic PRNG so offline export & live preview match identically
  let seed = 0x5f3759df;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

function createSoftClipCurve(drive = 16): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

function resolveEffectiveSfxPack(
  pack: SfxPackId | undefined,
  theme: ChatTheme | undefined,
): Exclude<SfxPackId, 'auto'> {
  if (pack && pack !== 'auto') return pack;
  if (theme === 'whatsapp' || theme === 'snapchat') return 'whatsapp';
  if (theme === 'instagram') return 'instagram';
  return 'imessage';
}

/**
 * Synthesizes authentic messenger send/receive SFX into any AudioContext or OfflineAudioContext.
 * Supports iMessage Swoop & Pop, WhatsApp Tick & Pop, Instagram Glass Pluck, and Minimal Tap.
 */
export function scheduleMessageSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  whenSec: number,
  role: SenderRole,
  volume: number,
  pack: SfxPackId = 'auto',
  theme: ChatTheme = 'imessage',
): void {
  if (volume <= 0.001) return;
  const t = Math.max(ctx.currentTime, whenSec);
  const activePack = resolveEffectiveSfxPack(pack, theme);

  if (activePack === 'imessage') {
    if (role === 'sender') {
      // Classic iMessage upward bubble swoop + tiny air whisper
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(380, t);
      osc.frequency.exponentialRampToValueAtTime(1020, t + 0.075);
      harm.frequency.setValueAtTime(760, t);
      harm.frequency.exponentialRampToValueAtTime(1580, t + 0.075);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(volume * 0.22, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);

      const hg = ctx.createGain();
      hg.gain.value = 0.28;

      osc.connect(g);
      harm.connect(hg);
      hg.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.125);
      harm.start(t);
      harm.stop(t + 0.125);

      // Subtle airy swoop tail
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.09);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(2800, t + 0.07);
      bp.Q.value = 2.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(volume * 0.07, t + 0.018);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(destination);
      noise.start(t);
      noise.stop(t + 0.09);
    } else {
      // Iconic warm two-tone iMessage receive pop
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();

      o1.type = 'sine';
      o1.frequency.setValueAtTime(520, t);
      o1.frequency.exponentialRampToValueAtTime(740, t + 0.055);
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(volume * 0.24, t + 0.01);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

      o2.type = 'sine';
      o2.frequency.setValueAtTime(880, t + 0.048);
      o2.frequency.exponentialRampToValueAtTime(1046.5, t + 0.11);
      g2.gain.setValueAtTime(0.0001, t + 0.048);
      g2.gain.linearRampToValueAtTime(volume * 0.2, t + 0.06);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

      o1.connect(g1);
      g1.connect(destination);
      o2.connect(g2);
      g2.connect(destination);
      o1.start(t);
      o1.stop(t + 0.105);
      o2.start(t + 0.048);
      o2.stop(t + 0.19);
    }
    return;
  }

  if (activePack === 'whatsapp') {
    if (role === 'sender') {
      // Tight percussive woody pop-tick
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.045);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(volume * 0.28, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.075);
    } else {
      // Double water-drop pop
      const freqs = [820, 1174];
      freqs.forEach((f, idx) => {
        const start = t + idx * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * 0.92, start);
        osc.frequency.exponentialRampToValueAtTime(f, start + 0.025);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(volume * (idx === 0 ? 0.2 : 0.24), start + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);
        osc.connect(g);
        g.connect(destination);
        osc.start(start);
        osc.stop(start + 0.105);
      });
    }
    return;
  }

  if (activePack === 'instagram') {
    // Glassy marimba-like DM pluck
    const notes = role === 'sender' ? [587.33, 1174.66] : [783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = t + (role === 'receiver' ? idx * 0.05 : 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(volume * (idx === 0 ? 0.22 : 0.11), start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      osc.connect(g);
      g.connect(destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
    return;
  }

  // Minimal clean tap
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(role === 'sender' ? 520 : 720, t);
  osc.frequency.exponentialRampToValueAtTime(role === 'sender' ? 880 : 620, t + 0.05);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume * 0.18, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  osc.connect(g);
  g.connect(destination);
  osc.start(t);
  osc.stop(t + 0.08);
}

/**
 * Schedules viral per-message sound stingers (Vine Boom, Dramatic Hit, Record Scratch,
 * Whoosh, Glitch Zap, Bright Ding) deterministically in both preview and offline MP4 export.
 */
export function scheduleStingerSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  whenSec: number,
  stinger: MessageSfxId | undefined,
  volume: number,
): void {
  if (!stinger || stinger === 'none' || volume <= 0.001) return;
  const t = Math.max(ctx.currentTime, whenSec);

  if (stinger === 'vine-boom') {
    // Authentic viral 50Hz cinematic Vine Boom (calibrated to 45-55Hz sub + 650Hz chest knock + 1.05s clean room tail)
    const shaper = ctx.createWaveShaper();
    shaper.curve = createSoftClipCurve(3.4);
    shaper.oversample = '2x';

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t);
    lp.frequency.exponentialRampToValueAtTime(110, t + 0.92);
    lp.Q.value = 0.95;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.linearRampToValueAtTime(Math.min(1.15, volume * 1.12), t + 0.007);
    master.gain.exponentialRampToValueAtTime(Math.min(1.0, volume * 0.72), t + 0.24);
    master.gain.exponentialRampToValueAtTime(Math.min(1.0, volume * 0.24), t + 0.72);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 1.18);

    // Primary 50Hz sub-bass drop (deep chest weight, zero harsh buzz)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, t);
    sub.frequency.exponentialRampToValueAtTime(51, t + 0.042);
    sub.frequency.exponentialRampToValueAtTime(38, t + 1.12);

    // Clean 2nd-harmonic warmth (~100Hz) so phone speakers feel the full weight
    const harm = ctx.createOscillator();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(184, t);
    harm.frequency.exponentialRampToValueAtTime(102, t + 0.042);
    harm.frequency.exponentialRampToValueAtTime(76, t + 0.75);
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.36, t);
    harmGain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);

    // Tight 650Hz chest-knock impact transient (audible punch on mobile speakers)
    const knock = ctx.createBufferSource();
    knock.buffer = createNoiseBuffer(ctx, 0.09);
    const knockBp = ctx.createBiquadFilter();
    knockBp.type = 'bandpass';
    knockBp.frequency.setValueAtTime(680, t);
    knockBp.frequency.exponentialRampToValueAtTime(210, t + 0.065);
    knockBp.Q.value = 1.15;
    const knockGain = ctx.createGain();
    knockGain.gain.setValueAtTime(volume * 0.46, t);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.078);

    // Warm low-passed room air bloom tail (~1.0s cinematic decay)
    const room = ctx.createBufferSource();
    room.buffer = createNoiseBuffer(ctx, 1.05);
    const roomLp = ctx.createBiquadFilter();
    roomLp.type = 'lowpass';
    roomLp.frequency.setValueAtTime(220, t);
    roomLp.frequency.exponentialRampToValueAtTime(75, t + 0.95);
    const roomGain = ctx.createGain();
    roomGain.gain.setValueAtTime(0.0001, t);
    roomGain.gain.linearRampToValueAtTime(volume * 0.14, t + 0.025);
    roomGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.02);

    sub.connect(shaper);
    harm.connect(harmGain);
    harmGain.connect(shaper);
    shaper.connect(lp);
    lp.connect(master);
    master.connect(destination);

    knock.connect(knockBp);
    knockBp.connect(knockGain);
    knockGain.connect(destination);

    room.connect(roomLp);
    roomLp.connect(roomGain);
    roomGain.connect(destination);

    sub.start(t);
    sub.stop(t + 1.2);
    harm.start(t);
    harm.stop(t + 0.78);
    knock.start(t);
    knock.stop(t + 0.09);
    room.start(t);
    room.stop(t + 1.05);
    return;
  }

  if (stinger === 'sub-thud') {
    // Tight 0.45s cinematic bass thud for fast deadpan twists & photo drops
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, t);
    sub.frequency.exponentialRampToValueAtTime(48, t + 0.055);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.42);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.min(1.0, volume * 0.92), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);

    const knock = ctx.createBufferSource();
    knock.buffer = createNoiseBuffer(ctx, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.05);
    bp.Q.value = 1.2;
    const kg = ctx.createGain();
    kg.gain.setValueAtTime(volume * 0.36, t);
    kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    sub.connect(g);
    g.connect(destination);
    knock.connect(bp);
    bp.connect(kg);
    kg.connect(destination);

    sub.start(t);
    sub.stop(t + 0.48);
    knock.start(t);
    knock.stop(t + 0.06);
    return;
  }

  if (stinger === 'dramatic-hit') {
    // Cinematic low brass braam + filtered impact
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2100, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.75);
    lp.Q.value = 1.8;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.linearRampToValueAtTime(volume * 0.48, t + 0.015);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    lp.connect(master);
    master.connect(destination);

    [73.42, 110.0, 146.83].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 1.03, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
      osc.detune.value = idx === 1 ? -7 : idx === 2 ? 7 : 0;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.5 : 0.3;
      osc.connect(g);
      g.connect(lp);
      osc.start(t);
      osc.stop(t + 0.88);
    });

    const impact = ctx.createBufferSource();
    impact.buffer = createNoiseBuffer(ctx, 0.25);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(volume * 0.35, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    impact.connect(ng);
    ng.connect(lp);
    impact.start(t);
    impact.stop(t + 0.25);
    return;
  }

  if (stinger === 'whoosh') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.42);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(220, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.14);
    bp.frequency.exponentialRampToValueAtTime(260, t + 0.38);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume * 0.48, t + 0.11);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);

    noise.connect(bp);
    bp.connect(g);
    g.connect(destination);
    noise.start(t);
    noise.stop(t + 0.42);
    return;
  }

  if (stinger === 'record-scratch') {
    // Classic vinyl scratch whip
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.145);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.29);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + 0.28);
    bp.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume * 0.44, t + 0.015);
    g.gain.setValueAtTime(volume * 0.38, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.31);

    osc.connect(bp);
    bp.connect(g);
    g.connect(destination);
    osc.start(t);
    osc.stop(t + 0.32);

    // Vinyl surface grit
    const grit = ctx.createBufferSource();
    grit.buffer = createNoiseBuffer(ctx, 0.28);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(volume * 0.14, t);
    gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
    grit.connect(hp);
    hp.connect(gg);
    gg.connect(destination);
    grit.start(t);
    grit.stop(t + 0.28);
    return;
  }

  if (stinger === 'glitch-zap') {
    // Rapid creepy digital stutter burst
    const hops = [1480, 310, 2150, 440, 1790];
    hops.forEach((freq, idx) => {
      const start = t + idx * 0.044;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(volume * 0.22, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
      osc.connect(g);
      g.connect(destination);
      osc.start(start);
      osc.stop(start + 0.042);
    });

    const burst = ctx.createBufferSource();
    burst.buffer = createNoiseBuffer(ctx, 0.22);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 2.0;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(volume * 0.24, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    burst.connect(bp);
    bp.connect(bg);
    bg.connect(destination);
    burst.start(t);
    burst.stop(t + 0.22);
    return;
  }

  if (stinger === 'ding') {
    // Bright harmonic bell chime
    const partials = [
      { f: 1046.5, amp: 0.32, dur: 0.65 },
      { f: 2093.0, amp: 0.16, dur: 0.42 },
      { f: 3135.96, amp: 0.09, dur: 0.26 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(volume * p.amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + p.dur + 0.02);
    }
  }
}

/**
 * Crisp transition whoosh fired right on multi-chat switches.
 */
export function scheduleSceneCutSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  whenSec: number,
  volume: number,
): void {
  if (volume <= 0.001) return;
  scheduleStingerSfx(ctx, destination, whenSec, 'whoosh', volume * 0.72);
}

/**
 * Instant 1-click preview for messenger send/receive pops and viral stingers in Studio.
 */
export function previewSfx(
  kind: 'send' | 'receive' | MessageSfxId,
  volume: number,
  pack: SfxPackId = 'auto',
  theme: ChatTheme = 'imessage',
): void {
  if (kind === 'none') return;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime + 0.02;

  if (kind === 'send' || kind === 'receive') {
    scheduleMessageSfx(ctx, ctx.destination, now, kind === 'send' ? 'sender' : 'receiver', volume, pack, theme);
  } else {
    scheduleStingerSfx(ctx, ctx.destination, now, kind, volume);
  }

  window.setTimeout(() => {
    ctx.close().catch(() => {});
  }, 1150);
}

/**
 * Generates clean procedural ambient background music into any BaseAudioContext,
 * with automatic volume ducking automation synced to active voiceover windows.
 */
export function scheduleBackgroundMusic(
  ctx: BaseAudioContext,
  destination: AudioNode,
  track: MusicTrackId,
  durationSec: number,
  baseVolume: number,
  duckRatio: number,
  voiceWindows: Array<{ start: number; end: number }>,
  customMusicBuffer?: AudioBuffer | null,
): { stop: () => void } {
  if (track === 'none' || baseVolume <= 0.001) {
    return { stop: () => {} };
  }

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(baseVolume, 0);

  const duckedVol = Math.max(0.01, baseVolume * Math.max(0.1, Math.min(1, duckRatio)));
  for (const w of voiceWindows) {
    const tIn = Math.max(0, w.start - 0.08);
    const tOut = Math.min(durationSec, w.end + 0.06);
    masterGain.gain.setTargetAtTime(duckedVol, tIn, 0.04);
    masterGain.gain.setTargetAtTime(baseVolume, tOut, 0.09);
  }

  masterGain.connect(destination);

  const activeNodes: AudioScheduledSourceNode[] = [];

  if (track === 'custom' && customMusicBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = customMusicBuffer;
    src.loop = true;
    src.connect(masterGain);
    src.start(0);
    src.stop(durationSec + 0.1);
    activeNodes.push(src);
  } else {
    const progressions: Record<Exclude<MusicTrackId, 'none' | 'custom'>, number[][]> = {
      'dramatic-piano': [
        [220.0, 261.63, 329.63, 440.0],
        [174.61, 220.0, 261.63, 349.23],
        [130.81, 261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66, 392.0],
      ],
      'suspense-pulse': [
        [146.83, 220.0, 293.66, 349.23],
        [116.54, 174.61, 233.08, 293.66],
        [98.0, 196.0, 233.08, 293.66],
        [110.0, 220.0, 277.18, 329.63],
      ],
      'lofi-chill': [
        [130.81, 246.94, 329.63, 392.0],
        [110.0, 196.0, 261.63, 329.63],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
      ],
    };

    const chords = progressions[track as Exclude<MusicTrackId, 'none' | 'custom'>] ?? progressions['dramatic-piano'];
    const barDur = track === 'suspense-pulse' ? 2.0 : 2.6;
    const totalBars = Math.ceil(durationSec / barDur) + 1;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = track === 'lofi-chill' ? 1100 : track === 'suspense-pulse' ? 850 : 1500;
    filter.connect(masterGain);

    for (let bar = 0; bar < totalBars; bar++) {
      const start = bar * barDur;
      if (start > durationSec) break;
      const chord = chords[bar % chords.length];

      for (let idx = 0; idx < chord.length; idx++) {
        const freq = chord[idx];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : track === 'suspense-pulse' ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(freq, start);

        const noteStart = start + (track === 'dramatic-piano' ? idx * 0.14 : 0);
        const noteDur = Math.min(barDur + 0.3, Math.max(0.2, durationSec - noteStart + 0.1));
        const peak = idx === 0 ? 0.15 : track === 'suspense-pulse' ? 0.05 : 0.09;

        g.gain.setValueAtTime(0.0001, noteStart);
        g.gain.linearRampToValueAtTime(peak, noteStart + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, noteStart + noteDur);

        osc.connect(g);
        g.connect(filter);
        osc.start(noteStart);
        osc.stop(noteStart + noteDur + 0.05);
        activeNodes.push(osc);
      }
    }
  }

  return {
    stop: () => {
      for (const n of activeNodes) {
        try {
          n.stop();
        } catch {
          // already stopped
        }
      }
    },
  };
}

/**
 * Quick 1-click preview for a curated neural voice inside the Audio tab (strict — no browser speech fallback).
 */
export async function previewBuiltInVoice(
  voiceId: string,
  sampleText: string,
  rate: number,
  volume: number,
  modelId = 'eleven_v3',
  voiceStyle = 'dramatic',
  voiceTone: VoiceToneOverride = 'auto',
): Promise<boolean> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const buf = await getVoiceAudioBuffer(sampleText, voiceId, rate, ctx, modelId, voiceStyle, {
    voiceTone,
  });
  if (!buf) {
    ctx.close().catch(() => {});
    return false;
  }
  const analyzed = analyzeVoiceLine(sampleText, voiceTone);
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = Math.min(1.0, volume * getToneGainMultiplier(analyzed.tone));
  src.buffer = buf;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.onended = () => ctx.close().catch(() => {});
  src.start();
  return true;
}

/**
 * Renders the complete mixed stereo AudioBuffer via OfflineAudioContext:
 * 1. Fetches/reads cached BYOK ElevenLabs voiceover buffers for all lines
 * 2. Recomputes a voice-synced timeline using exact measured voice durations
 * 3. Mixes ElevenLabs voiceovers + Theme-matched Send/Receive SFX + Viral Stingers + Scene Cut Whooshes + Ducked Music
 */
export async function renderMixedTimelineAudio(
  project: StudioProject,
  baseTimeline: ComputedTimeline,
  customMusicBuffer?: AudioBuffer | null,
  onStatus?: (msg: string, pct?: number) => void,
): Promise<{ buffer: AudioBuffer; syncedTimeline: ComputedTimeline; ttsIncluded: boolean }> {
  const sampleRate = 48000;
  let ttsBuffers = new Map<string, AudioBuffer>();
  let syncedTimeline = baseTimeline;
  let ttsIncluded = false;

  if (project.audio.voicesEnabled) {
    onStatus?.('Generating built-in AI voiceovers…', 4);
    const decodeCtx = new OfflineAudioContext(2, sampleRate, sampleRate);
    const fetched = await prefetchProjectVoices(project, baseTimeline, decodeCtx, (done, total) => {
      const pct = 4 + Math.round((done / Math.max(1, total)) * 14);
      onStatus?.(`Preparing AI voiceovers (${done}/${total})…`, pct);
    });
    ttsBuffers = fetched.buffers;
    ttsIncluded = ttsBuffers.size > 0;
    if (ttsIncluded) {
      syncedTimeline = computeTimeline(project, fetched.durations);
    }
  }

  const totalFrames = Math.ceil(syncedTimeline.totalDurationSec * sampleRate);
  const offline = new OfflineAudioContext(2, Math.max(sampleRate, totalFrames), sampleRate);

  const voiceWindows = syncedTimeline.events
    .filter((ev) => ev.message.text.trim().length > 0)
    .map((ev) => ({
      start: ev.appearSec,
      end: ev.appearSec + (ttsBuffers.get(ev.message.id)?.duration ?? ev.voiceDurationSec),
    }));

  // 1. Background music with smooth voiceover ducking
  scheduleBackgroundMusic(
    offline,
    offline.destination,
    project.audio.musicTrack,
    syncedTimeline.totalDurationSec,
    project.audio.musicVolume,
    project.audio.musicDuckRatio,
    voiceWindows,
    customMusicBuffer,
  );

  // 2. Scene cut transition whooshes between multi-chat switches
  if (project.audio.sfxEnabled && (project.audio.sceneCutSfx ?? true)) {
    for (const range of syncedTimeline.threadRanges.slice(1)) {
      scheduleSceneCutSfx(offline, offline.destination, range.startSec, project.audio.sfxVolume);
    }
  }

  // 3. Per-message theme-matched pop SFX, viral stingers (manual + Auto-Boom), and AI voiceover tracks
  const autoBoomIds = resolveAutoBoomEventIds(syncedTimeline, project);
  const playMessagePops = project.audio.messagePopsEnabled ?? true;

  for (const ev of syncedTimeline.events) {
    if (project.audio.sfxEnabled) {
      if (playMessagePops) {
        scheduleMessageSfx(
          offline,
          offline.destination,
          ev.appearSec,
          ev.message.role,
          project.audio.sfxVolume,
          project.audio.sfxPack ?? 'auto',
          project.theme,
        );
      }
      const effectiveStinger =
        ev.message.sfxStinger && ev.message.sfxStinger !== 'none'
          ? ev.message.sfxStinger
          : autoBoomIds.has(ev.message.id)
            ? 'vine-boom'
            : undefined;
      if (effectiveStinger) {
        scheduleStingerSfx(
          offline,
          offline.destination,
          ev.appearSec,
          effectiveStinger,
          project.audio.sfxVolume,
        );
      }
    }

    const voiceBuf = ttsBuffers.get(ev.message.id);
    if (voiceBuf) {
      const analyzed = analyzeVoiceLine(ev.message.text, ev.message.voiceTone, ev.message.mood);
      const effectiveGain = Math.min(
        1.0,
        project.audio.voiceVolume * getToneGainMultiplier(analyzed.tone),
      );
      const src = offline.createBufferSource();
      const vg = offline.createGain();
      vg.gain.setValueAtTime(effectiveGain, ev.appearSec);
      src.buffer = voiceBuf;
      src.connect(vg);
      vg.connect(offline.destination);
      src.start(ev.appearSec);
    }
  }

  onStatus?.('Mixing voices, SFX & ducking levels…', 20);
  const rendered = await offline.startRendering();
  return { buffer: rendered, syncedTimeline, ttsIncluded };
}
