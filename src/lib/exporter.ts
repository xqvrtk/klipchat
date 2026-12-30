import { ArrayBufferTarget as Mp4BufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import type { ComputedTimeline, ExportResolution, StudioProject } from '../types/klipchat';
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
}

export interface WebCodecsCapability {
  supported: boolean;
  container: 'mp4' | 'webm' | 'none';
  videoCodec: string;
  webmVideoMuxCodec?: 'V_VP8' | 'V_VP9';
  audioSupported: boolean;
  audioCodec?: 'mp4a.40.2' | 'opus';
  label: string;
}

export function getExportDimensions(resolution: ExportResolution): { width: number; height: number; bitrate: number } {
  if (resolution === '4k') {
    return { width: 2160, height: 3840, bitrate: 22_000_000 };
  }
  return { width: 1080, height: 1920, bitrate: 10_000_000 };
}

/**
 * Detects the best deterministic OFFLINE WebCodecs pipeline supported by the browser:
 * 1. MP4 (H.264 + AAC) — Chrome, Edge, Safari
 * 2. WebM (VP8/VP9 + Opus) — Firefox & Zen Browser on Linux/macOS/Windows (ZERO dropped frames!)
 * 3. Falls back to MediaRecorder only if WebCodecs is completely unavailable.
 */
export async function canUseWebCodecsMp4(width: number, height: number): Promise<WebCodecsCapability> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return {
      supported: false,
      container: 'none',
      videoCodec: '',
      audioSupported: false,
      label: 'MediaRecorder Fallback (720p 30fps)',
    };
  }

  const bitrate = width >= 2160 ? 22_000_000 : 10_000_000;

  // 1. Check MP4 (H.264 + AAC)
  const h264Codecs =
    width >= 2160
      ? ['avc1.640033', 'avc1.640032', 'avc1.4d0033']
      : ['avc1.64002a', 'avc1.4d002a', 'avc1.420028'];

  let chosenH264 = '';
  for (const codec of h264Codecs) {
    try {
      const check = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        framerate: 60,
        bitrate,
      });
      if (check.supported) {
        chosenH264 = codec;
        break;
      }
    } catch {
      // try next
    }
  }

  let aacSupported = false;
  if (chosenH264 && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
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
  }

  if (chosenH264 && aacSupported) {
    return {
      supported: true,
      container: 'mp4',
      videoCodec: chosenH264,
      audioSupported: true,
      audioCodec: 'mp4a.40.2',
      label: 'WebCodecs H.264 MP4 (60fps offline)',
    };
  }

  // 2. Check WebM (VP8 / VP9 + Opus) — unlocks buttery-smooth offline 60fps export on Zen / Firefox!
  const webmCandidates: Array<{ codec: string; mux: 'V_VP8' | 'V_VP9' }> = [
    { codec: 'vp8', mux: 'V_VP8' },
    { codec: 'vp09.00.41.08', mux: 'V_VP9' },
    { codec: 'vp09.00.31.08', mux: 'V_VP9' },
  ];

  let chosenWebm: { codec: string; mux: 'V_VP8' | 'V_VP9' } | null = null;
  for (const cand of webmCandidates) {
    try {
      const check = await VideoEncoder.isConfigSupported({
        codec: cand.codec,
        width,
        height,
        framerate: 60,
        bitrate,
      });
      if (check.supported) {
        chosenWebm = cand;
        break;
      }
    } catch {
      // try next
    }
  }

  let opusSupported = false;
  if (chosenWebm && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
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

  if (chosenWebm && opusSupported) {
    return {
      supported: true,
      container: 'webm',
      videoCodec: chosenWebm.codec,
      webmVideoMuxCodec: chosenWebm.mux,
      audioSupported: true,
      audioCodec: 'opus',
      label: `WebCodecs ${chosenWebm.mux === 'V_VP8' ? 'VP8' : 'VP9'} WebM (60fps offline · Firefox/Zen)`,
    };
  }

  // 3. Video-only MP4/WebM fallback if no audio is needed
  if (chosenH264) {
    return {
      supported: true,
      container: 'mp4',
      videoCodec: chosenH264,
      audioSupported: false,
      label: 'WebCodecs H.264 MP4 (video-only offline)',
    };
  }

  return {
    supported: false,
    container: 'none',
    videoCodec: '',
    audioSupported: false,
    label: 'MediaRecorder Fallback (720p 30fps)',
  };
}

async function seekVideoTo(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (!video.duration || !Number.isFinite(video.duration)) return;
  const dur = video.duration;
  // Keep slightly inside duration end to avoid EOF blank frames on loop wrap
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
 * Deterministic Offline 60fps Video Exporter:
 * 1. Pre-mixes ElevenLabs voices + messenger SFX + viral stingers + volume-ducked music via OfflineAudioContext
 * 2. Primary: Frame-by-frame offline WebCodecs MP4 (H.264/AAC) OR WebM (VP8/VP9 + Opus for Zen/Firefox!)
 *    with deterministic timestamp stepping -> ZERO dropped frames regardless of CPU speed!
 * 3. Last-resort Fallback: Smooth 720p @ 30fps VP8 MediaRecorder only when WebCodecs is unavailable.
 */
export async function exportStudioVideo(params: {
  project: StudioProject;
  timeline: ComputedTimeline;
  resolution: ExportResolution;
  assets: RenderAssets;
  customMusicBuffer?: AudioBuffer | null;
  signal?: AbortSignal;
  onProgress?: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const { project, timeline, resolution, assets, customMusicBuffer, signal, onProgress } = params;
  const fps = 60;
  const { width, height, bitrate } = getExportDimensions(resolution);
  const slug = sanitizeFilename(project.title);

  const webCodecsInfo = await canUseWebCodecsMp4(width, height);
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
    return exportWithWebCodecs({
      project,
      timeline: syncedTimeline,
      audioBuffer,
      ttsIncluded,
      width,
      height,
      fps,
      bitrate,
      capability: webCodecsInfo,
      assets,
      slug,
      resolution,
      signal,
      onProgress,
    });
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

async function exportWithWebCodecs(params: {
  project: StudioProject;
  timeline: ComputedTimeline;
  audioBuffer: AudioBuffer;
  ttsIncluded: boolean;
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  capability: WebCodecsCapability;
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
    bitrate,
    capability,
    assets,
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
          ? { codec: 'aac', sampleRate: audioBuffer.sampleRate, numberOfChannels: audioBuffer.numberOfChannels }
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
    latencyMode: 'quality',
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
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize 2D export canvas');

  const exportCache = new CanvasLayerCache();

  const totalFrames = Math.ceil(timeline.totalDurationSec * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  const customVideo = project.background.preset === 'custom' ? assets.videoEl : null;
  if (customVideo) {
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

  try {
    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal?.aborted) {
        throw new Error('Export cancelled');
      }
      if (encodeError) throw encodeError;

      while (videoEncoder.encodeQueueSize > 5) {
        await new Promise((r) => setTimeout(r, 8));
      }

      // Deterministic manual timeline stepping — ZERO dropped frames even on 2-core CPUs!
      const timeSec = frameIdx / fps;
      if (customVideo) {
        const baseOffset = project.background.videoStartOffsetSec ?? 0;
        await seekVideoTo(customVideo, baseOffset + timeSec * project.background.speed);
      }

      renderStudioFrame(ctx, width, height, project, timeline, timeSec, assets, exportCache);

      const frame = new VideoFrame(canvas, {
        timestamp: frameIdx * frameDurationUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
      frame.close();

      if (frameIdx % 12 === 0 || frameIdx === totalFrames - 1) {
        const pct = 22 + Math.round((frameIdx / totalFrames) * 66);
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Offline render ${resolution} @ 60fps — frame ${frameIdx + 1}/${totalFrames}`,
          pipeline,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (audioEncoder) {
      onProgress?.({
        phase: 'muxing',
        percent: 90,
        label: `Encoding synced ${isMp4 ? 'AAC' : 'Opus'} audio track…`,
        pipeline,
      });

      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      // 960 frames = exact 20ms Opus frame at 48kHz (also works cleanly for AAC!)
      const chunkFrames = isMp4 ? 4096 : 960;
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
    exportCache.clear();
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
    filename: `${slug}-${resolution}-60fps.${extension}`,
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

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize export canvas');

  const exportCache = new CanvasLayerCache();

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();
  const audioSrc = audioCtx.createBufferSource();
  audioSrc.buffer = audioBuffer;
  audioSrc.connect(dest);

  const videoStream = canvas.captureStream(fps);
  const combined = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  // Prefer fast VP8 over slow CPU VP9 in real-time fallback so frames don't drop
  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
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
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    recorder.onerror = () => reject(new Error('MediaRecorder encoding failed'));
  });

  const customVideo = project.background.preset === 'custom' ? assets.videoEl : null;
  if (customVideo) {
    const baseOffset = project.background.videoStartOffsetSec ?? 0;
    customVideo.currentTime =
      Number.isFinite(customVideo.duration) && customVideo.duration > 0
        ? baseOffset % customVideo.duration
        : 0;
    customVideo.loop = true;
    await customVideo.play().catch(() => {});
  }

  recorder.start(250);
  audioSrc.start(0);

  const startMs = performance.now();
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

        const elapsed = (performance.now() - startMs) / 1000;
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
