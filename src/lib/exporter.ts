import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { ComputedTimeline, ExportResolution, StudioProject } from '../types/klipchat';
import { renderMixedTimelineAudio } from './audioEngine';
import { CanvasLayerCache, renderStudioFrame, type RenderAssets } from './renderer';

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'muxing' | 'done';
  percent: number;
  label: string;
  pipeline: 'webcodecs' | 'mediarecorder';
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  extension: 'mp4' | 'webm';
  pipeline: 'webcodecs' | 'mediarecorder';
  ttsIncluded: boolean;
  durationSec: number;
  framesRendered: number;
}

export function getExportDimensions(resolution: ExportResolution): { width: number; height: number; bitrate: number } {
  if (resolution === '4k') {
    return { width: 2160, height: 3840, bitrate: 20_000_000 };
  }
  return { width: 1080, height: 1920, bitrate: 8_500_000 };
}

export async function canUseWebCodecsMp4(width: number, height: number): Promise<{
  supported: boolean;
  videoCodec: string;
  audioSupported: boolean;
}> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return { supported: false, videoCodec: '', audioSupported: false };
  }

  const codecs =
    width >= 2160
      ? ['avc1.640033', 'avc1.640032', 'avc1.4d0033']
      : ['avc1.64002a', 'avc1.4d002a', 'avc1.420028'];

  let chosenCodec = '';
  for (const codec of codecs) {
    try {
      const check = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        framerate: 60,
        bitrate: width >= 2160 ? 20_000_000 : 8_500_000,
      });
      if (check.supported) {
        chosenCodec = codec;
        break;
      }
    } catch {
      // try next profile
    }
  }

  if (!chosenCodec) {
    return { supported: false, videoCodec: '', audioSupported: false };
  }

  let audioSupported = false;
  if (typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
    try {
      const aCheck = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      audioSupported = Boolean(aCheck.supported);
    } catch {
      audioSupported = false;
    }
  }

  return { supported: true, videoCodec: chosenCodec, audioSupported };
}

async function seekVideoTo(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (!video.duration || !Number.isFinite(video.duration)) return;
  const wrapped = targetSec % video.duration;
  if (Math.abs(video.currentTime - wrapped) < 0.008) return;
  await new Promise<void>((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = wrapped;
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    }, 180);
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
 * 1. Pre-mixes Neural TTS voiceovers + pop SFX + volume-ducked music via OfflineAudioContext
 *    and locks timeline pacing to exact spoken audio durations.
 * 2. Primary: Frame-by-frame offline WebCodecs (VideoEncoder + AudioEncoder) + mp4-muxer
 *    using a dedicated export CanvasLayerCache (zero dropped frames, flat RAM via backpressure).
 * 3. Fallback: Canvas + MediaRecorder muxed with the pre-rendered OfflineAudioContext track
 *    for browsers lacking AAC/H.264 WebCodecs (e.g. Firefox/Zen on Linux).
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
  const pipeline: 'webcodecs' | 'mediarecorder' = useWebCodecs ? 'webcodecs' : 'mediarecorder';

  onProgress?.({
    phase: 'audio',
    percent: 2,
    label: 'Synthesizing built-in neural voices & mixing audio…',
    pipeline,
  });

  // Always mix neural TTS + SFX + volume-ducked music via OfflineAudioContext first!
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

  if (useWebCodecs) {
    return exportWithWebCodecs({
      project,
      timeline: syncedTimeline,
      audioBuffer,
      ttsIncluded,
      width,
      height,
      fps,
      bitrate,
      videoCodec: webCodecsInfo.videoCodec,
      includeAudio: webCodecsInfo.audioSupported,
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
    width: Math.min(1080, width),
    height: Math.min(1920, height),
    fps,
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
  videoCodec: string;
  includeAudio: boolean;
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
    videoCodec,
    includeAudio,
    assets,
    slug,
    resolution,
    signal,
    onProgress,
  } = params;

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height },
    audio: includeAudio
      ? { codec: 'aac', sampleRate: audioBuffer.sampleRate, numberOfChannels: audioBuffer.numberOfChannels }
      : undefined,
    fastStart: 'in-memory',
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate,
    framerate: fps,
    latencyMode: 'quality',
  });

  let audioEncoder: AudioEncoder | null = null;
  if (includeAudio) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: 'mp4a.40.2',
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

  // Dedicated high-res offscreen cache for export (bubbles & headers drawn ONCE, blitted 60x/sec!)
  const exportCache = new CanvasLayerCache();

  const totalFrames = Math.ceil(timeline.totalDurationSec * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  const customVideo = project.background.preset === 'custom' ? assets.videoEl : null;
  if (customVideo) customVideo.pause();

  try {
    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal?.aborted) {
        throw new Error('Export cancelled');
      }
      if (encodeError) throw encodeError;

      // Bounded encode queue keeps RAM flat even on 4K exports on laptops/mobile
      while (videoEncoder.encodeQueueSize > 6) {
        await new Promise((r) => setTimeout(r, 6));
      }

      // Deterministic manual timeline stepping — zero dropped frames regardless of CPU speed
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

      if (frameIdx % 15 === 0 || frameIdx === totalFrames - 1) {
        const pct = 22 + Math.round((frameIdx / totalFrames) * 66);
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Offline render ${resolution} @ 60fps — frame ${frameIdx + 1}/${totalFrames}`,
          pipeline: 'webcodecs',
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (audioEncoder) {
      onProgress?.({
        phase: 'muxing',
        percent: 90,
        label: 'Encoding synced AAC audio track…',
        pipeline: 'webcodecs',
      });

      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const chunkFrames = 4096;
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
      label: 'Finalizing MP4 container…',
      pipeline: 'webcodecs',
    });

    await videoEncoder.flush();
    videoEncoder.close();
    muxer.finalize();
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

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  onProgress?.({
    phase: 'done',
    percent: 100,
    label: 'Export complete',
    pipeline: 'webcodecs',
  });

  return {
    blob,
    filename: `${slug}-${resolution}-60fps.mp4`,
    extension: 'mp4',
    pipeline: 'webcodecs',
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
    resolution,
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

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const extension: 'mp4' | 'webm' = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(combined, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 8_000_000,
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
    filename: `${slug}-${resolution}-60fps.${extension}`,
    extension,
    pipeline: 'mediarecorder',
    ttsIncluded,
    durationSec,
    framesRendered,
  };
}
