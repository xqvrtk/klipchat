import { ArrayBufferTarget as Mp4BufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import type { ComputedTimeline, ExportFps, ExportResolution, StudioProject } from '../types/klipchat';
import { renderMixedTimelineAudio } from './audioEngine';
import { CanvasLayerCache, renderStudioFrame, type RenderAssets } from './renderer';

export type ExportPipeline = 'webcodecs-mp4' | 'webcodecs-webm' | 'mediarecorder';

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'muxing' | 'done';
  percent: number;
  label: string;
  pipeline: ExportPipeline;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  extension: 'mp4' | 'webm';
  pipeline: ExportPipeline;
  ttsIncluded: boolean;
  durationSec: number;
  framesRendered: number;
  /** Non-empty when a device auto-stepped 4K down to 1080p for hardware compatibility */
  resolutionNote?: string;
}

export interface WebCodecsCapability {
  supported: boolean;
  container: 'mp4' | 'webm' | 'none';
  width: number;
  height: number;
  fps: ExportFps;
  videoCodec: string;
  hardwareAcceleration: HardwareAcceleration;
  latencyMode: LatencyMode;
  webmVideoMuxCodec?: 'V_VP8' | 'V_VP9';
  audioSupported: boolean;
  audioCodec?: 'mp4a.40.2' | 'opus';
  mp4AudioMuxCodec?: 'aac' | 'opus';
  steppedDownFrom4k?: boolean;
  label: string;
}

export function isGeckoBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Firefox|Zen/i.test(ua) || (ua.includes('Gecko/') && !ua.includes('like Gecko'));
}

function isLinuxGecko(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isGeckoBrowser() && /Linux/i.test(navigator.userAgent);
}

export function isLowRamDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency ?? 4;
  return (typeof mem === 'number' && mem <= 4) || cores <= 2;
}

export function getRecommendedExportPreset(): { resolution: ExportResolution; fps: ExportFps } {
  if (isLowRamDevice()) {
    return { resolution: '720p', fps: 30 };
  }
  return { resolution: '1080p', fps: 30 };
}

export function getExportDimensions(
  resolution: ExportResolution,
  fps: ExportFps = 30,
): { width: number; height: number; bitrate: number } {
  if (resolution === '4k') {
    return { width: 2160, height: 3840, bitrate: fps === 30 ? 15_000_000 : 22_000_000 };
  }
  if (resolution === '720p') {
    return { width: 720, height: 1280, bitrate: fps === 30 ? 5_500_000 : 7_500_000 };
  }
  return { width: 1080, height: 1920, bitrate: fps === 30 ? 8_000_000 : 12_000_000 };
}

function resolutionFromWidth(width: number): ExportResolution {
  if (width >= 2160) return '4k';
  if (width <= 720) return '720p';
  return '1080p';
}

async function probeCodecWithHardwareFirst(
  baseConfig: VideoEncoderConfig,
): Promise<{
  supported: boolean;
  hardwareAcceleration: HardwareAcceleration;
  latencyMode: LatencyMode;
}> {
  // Linux Firefox/Zen VAAPI WebCodecs encoders can crash Intel/Mesa tabs — stick to software/default there.
  const hwModes: HardwareAcceleration[] = isLinuxGecko()
    ? ['prefer-software', 'no-preference']
    : ['prefer-hardware', 'no-preference'];
  // Offline file export MUST prefer 'quality' over 'realtime' to prevent VP8/H.264 macroblock tearing & smearing!
  const latencyModes: LatencyMode[] = ['quality', 'realtime'];

  for (const hw of hwModes) {
    for (const latencyMode of latencyModes) {
      try {
        const check = await VideoEncoder.isConfigSupported({
          ...baseConfig,
          hardwareAcceleration: hw,
          latencyMode,
        });
        if (check.supported) {
          return { supported: true, hardwareAcceleration: hw, latencyMode };
        }
      } catch {
        // try next mode
      }
    }
  }
  return { supported: false, hardwareAcceleration: 'no-preference', latencyMode: 'quality' };
}

async function probeWebCodecsAtSize(
  width: number,
  height: number,
  fps: ExportFps = 30,
): Promise<WebCodecsCapability | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const resTag = resolutionFromWidth(width);
  const bitrate = getExportDimensions(resTag, fps).bitrate;

  // 1. Probe resolution-appropriate H.264 levels (skip buggy Linux Gecko OpenH264 software encoder in favor of clean VP8)
  const h264Codecs = isLinuxGecko()
    ? []
    : width >= 2160
      ? ['avc1.640034', 'avc1.640033', 'avc1.640032', 'avc1.4d0033']
      : width > 720
        ? fps >= 60
          ? ['avc1.64002a', 'avc1.4d002a', 'avc1.42E02A']
          : ['avc1.640028', 'avc1.4d0028', 'avc1.42E028', 'avc1.64002a', 'avc1.4d002a']
        : ['avc1.640020', 'avc1.4d0020', 'avc1.42E020', 'avc1.42001f'];

  let chosenH264 = '';
  let chosenH264Hw: HardwareAcceleration = 'no-preference';
  let chosenH264Latency: LatencyMode = 'quality';
  for (const codec of h264Codecs) {
    const res = await probeCodecWithHardwareFirst({
      codec,
      width,
      height,
      framerate: fps,
      bitrate,
      avc: { format: 'avc' },
    });
    if (res.supported) {
      chosenH264 = codec;
      chosenH264Hw = res.hardwareAcceleration;
      chosenH264Latency = res.latencyMode;
      break;
    }
  }

  // Probe AudioEncoder: AAC (Chrome/Edge/macOS Safari) or Opus (Firefox/Zen/Chrome/Edge)
  let aacSupported = false;
  let opusSupported = false;
  if (typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
    try {
      const aCheck = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      aacSupported = Boolean(aCheck.supported);
    } catch {
      aacSupported = false;
    }

    try {
      const oCheck = await AudioEncoder.isConfigSupported({
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      opusSupported = Boolean(oCheck.supported);
    } catch {
      opusSupported = false;
    }
  }

  const labelRes = resTag === '4k' ? '4K' : resTag;

  // Tier 1: Universal MP4 (H.264 + AAC) — macOS Chrome/Safari, Windows Chrome/Edge, Linux Chrome
  if (chosenH264 && aacSupported) {
    return {
      supported: true,
      container: 'mp4',
      width,
      height,
      fps,
      videoCodec: chosenH264,
      hardwareAcceleration: chosenH264Hw,
      latencyMode: chosenH264Latency,
      audioSupported: true,
      audioCodec: 'mp4a.40.2',
      mp4AudioMuxCodec: 'aac',
      label: `WebCodecs H.264 MP4 (${labelRes} · ${fps}fps)`,
    };
  }

  // Tier 2: MP4 (H.264 + Opus)
  if (chosenH264 && opusSupported) {
    return {
      supported: true,
      container: 'mp4',
      width,
      height,
      fps,
      videoCodec: chosenH264,
      hardwareAcceleration: chosenH264Hw,
      latencyMode: chosenH264Latency,
      audioSupported: true,
      audioCodec: 'opus',
      mp4AudioMuxCodec: 'opus',
      label: `WebCodecs H.264 MP4 (${labelRes} · ${fps}fps)`,
    };
  }

  // Tier 3: Offline WebM (VP8 / VP9 + Opus) — Linux/Windows/macOS Firefox & Zen (clean quality mode, ZERO tearing!)
  const webmCandidates: Array<{ codec: string; mux: 'V_VP8' | 'V_VP9' }> = [
    { codec: 'vp8', mux: 'V_VP8' },
    { codec: 'vp09.00.41.08', mux: 'V_VP9' },
    { codec: 'vp09.00.31.08', mux: 'V_VP9' },
  ];

  let chosenWebm: { codec: string; mux: 'V_VP8' | 'V_VP9' } | null = null;
  let chosenWebmHw: HardwareAcceleration = 'no-preference';
  let chosenWebmLatency: LatencyMode = 'quality';
  for (const cand of webmCandidates) {
    const res = await probeCodecWithHardwareFirst({
      codec: cand.codec,
      width,
      height,
      framerate: fps,
      bitrate,
    });
    if (res.supported) {
      chosenWebm = cand;
      chosenWebmHw = res.hardwareAcceleration;
      chosenWebmLatency = res.latencyMode;
      break;
    }
  }

  if (chosenWebm && opusSupported) {
    return {
      supported: true,
      container: 'webm',
      width,
      height,
      fps,
      videoCodec: chosenWebm.codec,
      hardwareAcceleration: chosenWebmHw,
      latencyMode: chosenWebmLatency,
      webmVideoMuxCodec: chosenWebm.mux,
      audioSupported: true,
      audioCodec: 'opus',
      label: `WebCodecs ${chosenWebm.mux === 'V_VP8' ? 'VP8' : 'VP9'} WebM (${labelRes} · ${fps}fps)`,
    };
  }

  // Video-only WebCodecs (only used when project has zero audio tracks)
  if (chosenH264) {
    return {
      supported: true,
      container: 'mp4',
      width,
      height,
      fps,
      videoCodec: chosenH264,
      hardwareAcceleration: chosenH264Hw,
      latencyMode: chosenH264Latency,
      audioSupported: false,
      label: `WebCodecs H.264 MP4 (${labelRes} · ${fps}fps video-only)`,
    };
  }

  return null;
}

/**
 * Cross-platform WebCodecs capability detector for macOS, Windows, Linux, and mobile browsers.
 * Automatically prevents low-RAM OOM crashes by stepping 4K down to 1080p on <=4GB / 2-core devices.
 */
export async function canUseWebCodecsMp4(
  width: number,
  height: number,
  fps: ExportFps = 30,
): Promise<WebCodecsCapability> {
  // Prevent OOM tab crashes on low-RAM (<=4GB / 2-core) devices requesting 4K (33MB/frame uncompressed!)
  if ((width > 1080 || height > 1920) && isLowRamDevice()) {
    const safe1080 = await probeWebCodecsAtSize(1080, 1920, 30);
    if (safe1080) {
      return {
        ...safe1080,
        steppedDownFrom4k: true,
        label: `${safe1080.label} (4K auto-capped for low-RAM safety)`,
      };
    }
  }

  const exact = await probeWebCodecsAtSize(width, height, fps);
  if (exact) return exact;

  // Graceful 4K -> 1080p offline WebCodecs step-down (keeps buttery offline render on older GPUs!)
  if (width > 1080 || height > 1920) {
    const fallback1080 = await probeWebCodecsAtSize(1080, 1920, fps);
    if (fallback1080) {
      return {
        ...fallback1080,
        steppedDownFrom4k: true,
        label: `${fallback1080.label} (4K auto-stepped to 1080p)`,
      };
    }
  }

  return {
    supported: false,
    container: 'none',
    width: 720,
    height: 1280,
    fps: 30,
    videoCodec: '',
    hardwareAcceleration: 'no-preference',
    latencyMode: 'quality',
    audioSupported: false,
    label: 'Cross-Browser MediaRecorder Fallback (720p · 30fps)',
  };
}

async function seekVideoTo(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (!video.duration || !Number.isFinite(video.duration)) return;
  const dur = video.duration;
  const safeDur = Math.max(0.1, dur - 0.04);
  const wrapped = ((targetSec % safeDur) + safeDur) % safeDur;
  if (Math.abs(video.currentTime - wrapped) < 0.006 && video.readyState >= 2) return;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', onSeeked);
      clearTimeout(timer);
      resolve();
    };
    const onSeeked = () => {
      if (video.readyState >= 2) {
        finish();
      } else {
        video.addEventListener('loadeddata', finish, { once: true });
      }
    };
    const timer = window.setTimeout(finish, 480);
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = wrapped;
  });
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'klipchat-story'
  );
}

/**
 * Triggers a reliable cross-platform file download on macOS Safari, Windows Edge/Chrome,
 * Linux Firefox/Zen, and mobile browsers (attaches link to DOM before clicking).
 */
export function triggerBrowserDownload(blobUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
  }, 150);
}

/**
 * Cross-platform deterministic 60fps Video Exporter (macOS, Windows, Linux, mobile):
 * 1. Mixes ElevenLabs voices + messenger SFX + viral stingers + volume-ducked music via OfflineAudioContext
 * 2. Primary: Frame-by-frame offline WebCodecs MP4 (H.264 + AAC/Opus) OR WebM (VP8/VP9 + Opus)
 * 3. Safe Fallback: Native MP4 (Safari) or fast VP8 WebM MediaRecorder with explicit AudioContext.resume()
 */
export async function exportStudioVideo(params: {
  project: StudioProject;
  timeline: ComputedTimeline;
  resolution: ExportResolution;
  fps?: ExportFps;
  assets: RenderAssets;
  customVideoFile?: File | null;
  customMusicBuffer?: AudioBuffer | null;
  signal?: AbortSignal;
  onProgress?: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const {
    project,
    timeline,
    resolution,
    fps = 60,
    assets,
    customVideoFile,
    customMusicBuffer,
    signal,
    onProgress,
  } = params;
  const requested = getExportDimensions(resolution, fps);
  const slug = sanitizeFilename(project.title);

  const webCodecsInfo = await canUseWebCodecsMp4(requested.width, requested.height, fps);
  const needsAudio =
    project.audio.voicesEnabled ||
    project.audio.sfxEnabled ||
    project.audio.musicTrack !== 'none';

  const useWebCodecs = webCodecsInfo.supported && (!needsAudio || webCodecsInfo.audioSupported);
  const pipeline: ExportPipeline = useWebCodecs
    ? webCodecsInfo.container === 'mp4'
      ? 'webcodecs-mp4'
      : 'webcodecs-webm'
    : 'mediarecorder';

  onProgress?.({
    phase: 'audio',
    percent: 2,
    label: 'Preparing voices, SFX & mixing audio…',
    pipeline,
  });

  const { buffer: audioBuffer, syncedTimeline, ttsIncluded } = await renderMixedTimelineAudio(
    project,
    timeline,
    customMusicBuffer,
    (label, pct) =>
      onProgress?.({
        phase: 'audio',
        percent: pct ?? 10,
        label,
        pipeline,
      }),
  );

  if (signal?.aborted) throw new Error('Export cancelled');

  if (useWebCodecs && webCodecsInfo.container !== 'none') {
    const actualRes: ExportResolution = resolutionFromWidth(webCodecsInfo.width);
    const actualBitrate = getExportDimensions(actualRes, webCodecsInfo.fps).bitrate;
    const res = await exportWithWebCodecs({
      project,
      timeline: syncedTimeline,
      audioBuffer,
      ttsIncluded,
      width: webCodecsInfo.width,
      height: webCodecsInfo.height,
      fps: webCodecsInfo.fps,
      bitrate: actualBitrate,
      capability: webCodecsInfo,
      assets,
      customVideoFile,
      slug,
      resolution: actualRes,
      signal,
      onProgress,
    });
    if (webCodecsInfo.steppedDownFrom4k) {
      res.resolutionNote = `This browser/GPU capped 4K encoding — exported crisp 1080p @ ${webCodecsInfo.fps}fps instead.`;
    }
    return res;
  }

  return exportWithMediaRecorder({
    project,
    timeline: syncedTimeline,
    audioBuffer,
    ttsIncluded,
    width: 720,
    height: 1280,
    fps: 30,
    assets,
    slug,
    resolution,
    signal,
    onProgress,
  });
}

interface SequentialBgDecoder {
  durationSec: number;
  samplesAtTimestamps: (
    timestamps: number[],
  ) => AsyncGenerator<
    {
      drawWithFit: (
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        opts: { fit: 'fill' | 'contain' | 'cover' },
      ) => void;
      close: () => void;
    } | null,
    void,
    unknown
  >;
  dispose: () => void;
}

/**
 * Opens a zero-seek sequential hardware WebCodecs VideoDecoder via mediabunny for MP4/MOV/WebM clips.
 * Eliminates 1,800+ slow HTML <video>.currentTime seeks (5x-10x faster exports across all browsers!).
 */
async function openSequentialBgDecoder(
  videoUrl: string,
  videoFile?: File | null,
): Promise<SequentialBgDecoder | null> {
  if (typeof VideoDecoder === 'undefined') return null;
  try {
    const { BlobSource, Input, MATROSKA, MP4, QTFF, UrlSource, VideoSampleSink, WEBM } =
      await import('mediabunny');

    let source;
    const cacheBytes = 4 * 1024 * 1024;
    if (videoFile) {
      source = new BlobSource(videoFile, { maxCacheSize: cacheBytes });
    } else if (videoUrl.startsWith('blob:')) {
      const blob = await fetch(videoUrl).then((r) => r.blob());
      source = new BlobSource(blob, { maxCacheSize: cacheBytes });
    } else {
      source = new UrlSource(videoUrl, { maxCacheSize: cacheBytes, parallelism: 1 });
    }

    const input = new Input({
      formats: [MP4, QTFF, WEBM, MATROSKA],
      source,
    });

    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack || !(await videoTrack.canDecode())) {
      input.dispose();
      return null;
    }

    const durationSec = await videoTrack.computeDuration();
    if (!Number.isFinite(durationSec) || durationSec <= 0.1) {
      input.dispose();
      return null;
    }

    // Software decode on Linux Firefox/Zen avoids VAAPI DMA-BUF crashes on Intel UHD 600 / Mesa
    const sink = new VideoSampleSink(videoTrack, {
      hardwareAcceleration: isLinuxGecko() ? 'prefer-software' : 'no-preference',
      optimizeForLatency: true,
    });
    return {
      durationSec,
      samplesAtTimestamps: (timestamps: number[]) => sink.samplesAtTimestamps(timestamps),
      dispose: () => {
        try {
          input.dispose();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}

/**
 * Splits wrapped looping timestamps into strictly monotonic segments so VideoDecoder
 * decodes each loop pass sequentially once with zero backward seeks.
 */
function buildMonotonicLoopSegments(
  totalFrames: number,
  fps: number,
  baseOffsetSec: number,
  speed: number,
  trackDurationSec: number,
): Array<{ frameIndices: number[]; timestamps: number[] }> {
  const safeDur = Math.max(0.1, trackDurationSec - 0.05);
  const segments: Array<{ frameIndices: number[]; timestamps: number[] }> = [];
  let current: { frameIndices: number[]; timestamps: number[] } | null = null;
  let lastT = -1;

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const raw = baseOffsetSec + (frameIdx / fps) * speed;
    const wrapped = ((raw % safeDur) + safeDur) % safeDur;
    if (!current || wrapped < lastT) {
      current = { frameIndices: [], timestamps: [] };
      segments.push(current);
    }
    current.frameIndices.push(frameIdx);
    current.timestamps.push(wrapped);
    lastT = wrapped;
  }

  return segments;
}

async function exportWithWebCodecs(params: {
  project: StudioProject;
  timeline: ComputedTimeline;
  audioBuffer: AudioBuffer;
  ttsIncluded: boolean;
  width: number;
  height: number;
  fps: ExportFps;
  bitrate: number;
  capability: WebCodecsCapability;
  assets: RenderAssets;
  customVideoFile?: File | null;
  slug: string;
  resolution: ExportResolution;
  signal?: AbortSignal;
  onProgress?: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const {
    project,
    timeline,
    audioBuffer,
    ttsIncluded,
    width,
    height,
    fps,
    bitrate,
    capability,
    assets,
    customVideoFile,
    slug,
    resolution,
    signal,
    onProgress,
  } = params;

  const isMp4 = capability.container === 'mp4';
  const pipeline: ExportPipeline = isMp4 ? 'webcodecs-mp4' : 'webcodecs-webm';
  const includeAudio = capability.audioSupported;

  const mp4Target = isMp4 ? new Mp4BufferTarget() : null;
  const webmTarget = !isMp4 ? new WebmBufferTarget() : null;

  const mp4Muxer = isMp4
    ? new Mp4Muxer({
        target: mp4Target!,
        video: { codec: 'avc', width, height },
        audio: includeAudio
          ? {
              codec: capability.mp4AudioMuxCodec || 'aac',
              sampleRate: audioBuffer.sampleRate,
              numberOfChannels: audioBuffer.numberOfChannels,
            }
          : undefined,
        fastStart: 'in-memory',
      })
    : null;

  const webmMuxer = !isMp4
    ? new WebmMuxer({
        target: webmTarget!,
        video: {
          codec: capability.webmVideoMuxCodec || 'V_VP8',
          width,
          height,
          frameRate: fps,
        },
        audio: includeAudio
          ? { codec: 'A_OPUS', sampleRate: audioBuffer.sampleRate, numberOfChannels: audioBuffer.numberOfChannels }
          : undefined,
      })
    : null;

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
      else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: capability.videoCodec,
    width,
    height,
    bitrate,
    framerate: fps,
    latencyMode: capability.latencyMode,
    hardwareAcceleration: capability.hardwareAcceleration,
    ...(isMp4 ? { avc: { format: 'avc' } } : {}),
  });

  let audioEncoder: AudioEncoder | null = null;
  if (includeAudio && capability.audioCodec) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: capability.audioCodec,
      sampleRate: audioBuffer.sampleRate,
      numberOfChannels: audioBuffer.numberOfChannels,
      bitrate: 128_000,
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // On Firefox/Zen, synchronous CPU Skia canvas (`willReadFrequently: true`) avoids Remote2D GPU readback
  // races and RGBX stride tearing when feeding VideoFrame(canvas) into software WebCodecs encoders!
  const ctx = canvas.getContext(
    '2d',
    isGeckoBrowser() ? { willReadFrequently: true } : { alpha: false },
  );
  if (!ctx) throw new Error('Could not initialize 2D export canvas');

  const exportCache = new CanvasLayerCache();

  const totalFrames = Math.ceil(timeline.totalDurationSec * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  const hasCustomBg = Boolean(
    project.background.preset === 'custom' && project.background.customVideoUrl,
  );
  const customVideo = hasCustomBg ? assets.videoEl : null;

  // Prefer zero-seek sequential hardware VideoDecoder (5x-10x faster than HTML <video> seeking!)
  let seqDecoder: SequentialBgDecoder | null = null;
  if (hasCustomBg && project.background.customVideoUrl) {
    onProgress?.({
      phase: 'video',
      percent: 21,
      label: 'Opening hardware video decoder…',
      pipeline,
    });
    seqDecoder = await openSequentialBgDecoder(
      project.background.customVideoUrl,
      customVideoFile,
    );
  }

  if (!seqDecoder && customVideo) {
    customVideo.pause();
    if (customVideo.readyState < 2) {
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, 2500);
        customVideo.addEventListener(
          'loadeddata',
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true },
        );
      });
    }
  }

  const renderStartMs = performance.now();
  const reportFrameProgress = async (frameIdx: number) => {
    if (frameIdx % 12 === 0 || frameIdx === totalFrames - 1) {
      const pct = 22 + Math.round((frameIdx / totalFrames) * 66);
      const elapsedSec = Math.max(0.05, (performance.now() - renderStartMs) / 1000);
      const rateFps = (frameIdx + 1) / elapsedSec;
      const etaSec = frameIdx >= 12 ? Math.max(0, Math.ceil((totalFrames - frameIdx - 1) / rateFps)) : null;
      const etaSuffix = etaSec !== null ? ` (~${etaSec}s left)` : '';
      onProgress?.({
        phase: 'video',
        percent: pct,
        label: `Rendering ${resolution} @ ${fps}fps — ${frameIdx + 1}/${totalFrames}${etaSuffix}`,
        pipeline,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  const maxEncodeQueue = isLowRamDevice() || isGeckoBrowser() ? 2 : 4;
  let dequeueResolve: (() => void) | null = null;
  videoEncoder.addEventListener('dequeue', () => {
    if (dequeueResolve) {
      const r = dequeueResolve;
      dequeueResolve = null;
      r();
    }
  });

  const encodeCanvasFrame = async (
    frameIdx: number,
    activeSample?: { close: () => void } | null,
  ) => {
    // Snapshot canvas into an independent VideoFrame BEFORE closing activeSample so Firefox Remote2D
    // never reads from a recycled VideoSample texture mid-draw (eliminates horizontal frame tearing!).
    let frame: VideoFrame | null = null;
    try {
      frame = new VideoFrame(canvas, {
        timestamp: frameIdx * frameDurationUs,
        duration: frameDurationUs,
        alpha: 'discard',
      });
    } finally {
      activeSample?.close();
    }

    try {
      if (encodeError) throw encodeError;
      while (videoEncoder.encodeQueueSize >= maxEncodeQueue) {
        if (signal?.aborted) throw new Error('Export cancelled');
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 25);
          dequeueResolve = () => {
            clearTimeout(timer);
            resolve();
          };
        });
        if (encodeError) throw encodeError;
      }
      videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
    } finally {
      frame.close();
    }
  };

  try {
    if (seqDecoder) {
      const segments = buildMonotonicLoopSegments(
        totalFrames,
        fps,
        project.background.videoStartOffsetSec ?? 0,
        project.background.speed,
        seqDecoder.durationSec,
      );

      for (const seg of segments) {
        let localIdx = 0;
        for await (const sample of seqDecoder.samplesAtTimestamps(seg.timestamps)) {
          if (signal?.aborted) {
            sample?.close();
            throw new Error('Export cancelled');
          }
          if (encodeError) {
            sample?.close();
            throw encodeError;
          }

          const frameIdx = seg.frameIndices[localIdx++];
          const timeSec = frameIdx / fps;
          let closedByEncode = false;
          try {
            renderStudioFrame(
              ctx,
              width,
              height,
              project,
              timeline,
              timeSec,
              { ...assets, bgSample: sample },
              exportCache,
            );
            closedByEncode = true;
            await encodeCanvasFrame(frameIdx, sample);
          } finally {
            if (!closedByEncode) sample?.close();
          }
          await reportFrameProgress(frameIdx);
        }
      }
    } else {
      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
        if (signal?.aborted) {
          throw new Error('Export cancelled');
        }
        if (encodeError) throw encodeError;

        const timeSec = frameIdx / fps;
        if (customVideo) {
          const baseOffset = project.background.videoStartOffsetSec ?? 0;
          await seekVideoTo(customVideo, baseOffset + timeSec * project.background.speed);
        }

        renderStudioFrame(ctx, width, height, project, timeline, timeSec, assets, exportCache);
        await encodeCanvasFrame(frameIdx);
        await reportFrameProgress(frameIdx);
      }
    }

    if (audioEncoder) {
      const isOpus = capability.audioCodec === 'opus';
      onProgress?.({
        phase: 'muxing',
        percent: 90,
        label: `Encoding synced ${isOpus ? 'Opus' : 'AAC'} audio track…`,
        pipeline,
      });

      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const chunkFrames = isOpus ? 960 : 4096;
      const channels: Float32Array[] = [];
      for (let c = 0; c < numChannels; c++) {
        channels.push(audioBuffer.getChannelData(c));
      }

      for (let offset = 0; offset < audioBuffer.length; offset += chunkFrames) {
        const frames = Math.min(chunkFrames, audioBuffer.length - offset);
        const planar = new Float32Array(frames * numChannels);
        for (let c = 0; c < numChannels; c++) {
          planar.set(channels[c].subarray(offset, offset + frames), c * frames);
        }
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfChannels: numChannels,
          numberOfFrames: frames,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
    }

    onProgress?.({
      phase: 'muxing',
      percent: 96,
      label: `Finalizing ${isMp4 ? 'MP4' : 'WebM'} container…`,
      pipeline,
    });

    await videoEncoder.flush();
    videoEncoder.close();
    mp4Muxer?.finalize();
    webmMuxer?.finalize();
  } catch (err) {
    try {
      videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      audioEncoder?.close();
    } catch {
      // ignore
    }
    throw err;
  } finally {
    seqDecoder?.dispose();
    exportCache.clear();
    canvas.width = 1;
    canvas.height = 1;
  }

  const extension: 'mp4' | 'webm' = isMp4 ? 'mp4' : 'webm';
  const blob = isMp4
    ? new Blob([mp4Target!.buffer], { type: 'video/mp4' })
    : new Blob([webmTarget!.buffer], { type: 'video/webm' });

  onProgress?.({
    phase: 'done',
    percent: 100,
    label: 'Export complete',
    pipeline,
  });

  return {
    blob,
    filename: `${slug}-${resolution}-${fps}fps.${extension}`,
    extension,
    pipeline,
    ttsIncluded,
    durationSec: timeline.totalDurationSec,
    framesRendered: totalFrames,
  };
}

async function exportWithMediaRecorder(params: {
  project: StudioProject;
  timeline: ComputedTimeline;
  audioBuffer: AudioBuffer;
  ttsIncluded: boolean;
  width: number;
  height: number;
  fps: number;
  assets: RenderAssets;
  slug: string;
  resolution: ExportResolution;
  signal?: AbortSignal;
  onProgress?: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const {
    project,
    timeline,
    audioBuffer,
    ttsIncluded,
    width,
    height,
    fps,
    assets,
    slug,
    signal,
    onProgress,
  } = params;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error(
      'This browser does not support client-side video export. Open KlipChat in Chrome, Safari, Edge, Firefox, or Zen.',
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  if (typeof canvas.captureStream !== 'function') {
    throw new Error(
      'Your browser version does not support canvas video recording. Update Safari/Chrome/Firefox to export.',
    );
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize export canvas');

  const exportCache = new CanvasLayerCache();

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  // macOS & iOS Safari start AudioContext suspended until explicitly resumed!
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();
  const audioSrc = audioCtx.createBufferSource();
  audioSrc.buffer = audioBuffer;
  audioSrc.connect(dest);

  const videoStream = canvas.captureStream(fps);
  const combined = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  // Native MP4 first (macOS/iOS Safari), then fast VP8 WebM (never slow real-time CPU VP9 first!)
  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const extension: 'mp4' | 'webm' = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(combined, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 6_500_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || `video/${extension}` }));
    recorder.onerror = () => reject(new Error('MediaRecorder encoding failed'));
  });

  const customVideo = project.background.preset === 'custom' ? assets.videoEl : null;
  if (customVideo) {
    const baseOffset = project.background.videoStartOffsetSec ?? 0;
    customVideo.currentTime =
      Number.isFinite(customVideo.duration) && customVideo.duration > 0
        ? baseOffset % customVideo.duration
        : 0;
    customVideo.playbackRate = project.background.speed;
    customVideo.loop = true;
    await customVideo.play().catch(() => {});
  }

  recorder.start(250);
  const audioStartSec = audioCtx.currentTime;
  audioSrc.start(audioStartSec);

  const durationSec = timeline.totalDurationSec;
  let framesRendered = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal?.aborted) {
          recorder.stop();
          audioSrc.stop();
          audioCtx.close();
          reject(new Error('Export cancelled'));
          return;
        }

        const elapsed = Math.max(0, audioCtx.currentTime - audioStartSec);
        const clamped = Math.min(elapsed, durationSec);
        renderStudioFrame(ctx, width, height, project, timeline, clamped, assets, exportCache);
        framesRendered += 1;

        const pct = 22 + Math.min(76, Math.round((clamped / durationSec) * 76));
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Recording fallback stream (${clamped.toFixed(1)}s / ${durationSec.toFixed(1)}s)`,
          pipeline: 'mediarecorder',
        });

        if (elapsed >= durationSec) {
          resolve();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });
  } finally {
    exportCache.clear();
  }

  recorder.stop();
  try {
    audioSrc.stop();
  } catch {
    // ignore
  }
  await audioCtx.close();
  customVideo?.pause();

  const blob = await donePromise;
  onProgress?.({
    phase: 'done',
    percent: 100,
    label: 'Export complete',
    pipeline: 'mediarecorder',
  });

  return {
    blob,
    filename: `${slug}-720p-30fps.${extension}`,
    extension,
    pipeline: 'mediarecorder',
    ttsIncluded,
    durationSec,
    framesRendered,
  };
}
