import { AlertTriangle, Loader2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import {
  scheduleBackgroundMusic,
  scheduleMessageSfx,
  scheduleSceneCutSfx,
  scheduleStingerSfx,
} from '../../lib/audioEngine';
import { resolveAutoBoomEventIds } from '../../lib/expressions';
import { CanvasLayerCache, renderStudioFrame } from '../../lib/renderer';
import { computeTimeline } from '../../lib/timeline';
import {
  analyzeVoiceLine,
  getToneGainMultiplier,
  getVoiceAudioBuffer,
  prefetchProjectVoices,
  resolveEventVoice,
} from '../../lib/ttsCache';
import type { ComputedTimeline } from '../../types/klipchat';

// Crisp 720x1280 transparent overlay canvas (2x retina crispness on 360px preview card, <0.3ms/frame!)
const PREVIEW_W = 720;
const PREVIEW_H = 1280;

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function LivePreviewCanvas() {
  const {
    project,
    timeline,
    currentTimeSec,
    setCurrentTimeSec,
    isPlaying,
    setIsPlaying,
    videoElRef,
    imageCacheRef,
    customMusicBuffer,
  } = useStudio();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const scrubberFillRef = useRef<HTMLSpanElement | null>(null);
  const timeTextRef = useRef<HTMLSpanElement | null>(null);
  const layerCacheRef = useRef<CanvasLayerCache>(new CanvasLayerCache());

  // Mutable playhead + active timeline stored strictly in refs — ZERO React setState per frame!
  const playheadRef = useRef<number>(currentTimeSec);
  const activeTimelineRef = useRef<ComputedTimeline>(timeline);
  const projectRef = useRef(project);
  projectRef.current = project;

  const [muted, setMuted] = useState(false);
  const [warmingVoices, setWarmingVoices] = useState(false);

  const liveAudioCtxRef = useRef<AudioContext | null>(null);
  const liveMusicStopRef = useRef<(() => void) | null>(null);
  const activeVoiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const prefetchedVoiceBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());

  const hasNativeVideoBg = Boolean(
    project.background.preset === 'custom' && project.background.customVideoUrl,
  );
  const hasMessages = timeline.events.length > 0;

  const stopLiveAudio = useCallback(() => {
    if (activeVoiceSourceRef.current) {
      try {
        activeVoiceSourceRef.current.stop();
      } catch {
        // already stopped
      }
      activeVoiceSourceRef.current = null;
    }
    if (liveMusicStopRef.current) {
      liveMusicStopRef.current();
      liveMusicStopRef.current = null;
    }
    if (liveAudioCtxRef.current) {
      liveAudioCtxRef.current.close().catch(() => {});
      liveAudioCtxRef.current = null;
    }
  }, []);

  const syncDomClock = useCallback((tSec: number, totalSec: number) => {
    const clamped = Math.max(0, Math.min(tSec, totalSec));
    if (scrubberRef.current) {
      scrubberRef.current.max = String(totalSec);
      scrubberRef.current.value = String(clamped);
    }
    if (scrubberFillRef.current) {
      const pct = totalSec > 0 ? Math.min(100, (clamped / totalSec) * 100) : 0;
      scrubberFillRef.current.style.width = `${pct}%`;
    }
    if (timeTextRef.current) {
      timeTextRef.current.textContent = `${formatTime(clamped)} / ${formatTime(totalSec)}`;
    }
  }, []);

  const syncPreviewVideoSeek = useCallback((tSec: number) => {
    const vid = previewVideoRef.current;
    const bg = projectRef.current.background;
    if (!vid || bg.preset !== 'custom' || !bg.customVideoUrl) return;
    if (Number.isFinite(vid.duration) && vid.duration > 0) {
      const baseOffset = bg.videoStartOffsetSec ?? 0;
      const target = (baseOffset + tSec * bg.speed) % vid.duration;
      if (Math.abs(vid.currentTime - target) > 0.04) {
        vid.currentTime = target;
      }
    }
  }, []);

  const drawAt = useCallback(
    (tSec: number, tl: ComputedTimeline = activeTimelineRef.current) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;
      const currentProj = projectRef.current;
      const nativeBg = Boolean(
        currentProj.background.preset === 'custom' && currentProj.background.customVideoUrl,
      );
      renderStudioFrame(
        ctx,
        PREVIEW_W,
        PREVIEW_H,
        currentProj,
        tl,
        tSec,
        {
          videoEl: nativeBg ? null : videoElRef.current,
          images: imageCacheRef.current,
        },
        layerCacheRef.current,
        { transparentBackground: nativeBg },
      );
    },
    [imageCacheRef, videoElRef],
  );

  // Sync paused state, edits, and scrubber jumps cleanly
  useEffect(() => {
    if (!isPlaying) {
      activeTimelineRef.current = timeline;
      playheadRef.current = Math.min(currentTimeSec, timeline.totalDurationSec);
      syncPreviewVideoSeek(playheadRef.current);
      syncDomClock(playheadRef.current, timeline.totalDurationSec);
      drawAt(playheadRef.current, timeline);
    }
  }, [
    currentTimeSec,
    drawAt,
    isPlaying,
    project,
    syncDomClock,
    syncPreviewVideoSeek,
    timeline,
  ]);

  // Snap visible hardware-decoded <video> to start offset the moment metadata loads
  useEffect(() => {
    const vid = previewVideoRef.current;
    if (!vid || !project.background.customVideoUrl) return;
    const onMeta = () => {
      if (!isPlaying) {
        syncPreviewVideoSeek(playheadRef.current);
      }
    };
    vid.addEventListener('loadedmetadata', onMeta);
    return () => vid.removeEventListener('loadedmetadata', onMeta);
  }, [isPlaying, project.background.customVideoUrl, syncPreviewVideoSeek]);

  // Native 60fps ref-driven playback loop: hardware <video> plays directly in GPU compositor,
  // while lightweight transparent <canvas> renders ONLY the cached chat overlay!
  useEffect(() => {
    if (!isPlaying) {
      stopLiveAudio();
      previewVideoRef.current?.pause();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const startPlayback = async () => {
      const currentProj = projectRef.current;
      let playTimeline = timeline;
      let audioCtx: AudioContext | null = null;

      if (!muted) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        liveAudioCtxRef.current = audioCtx;
      }

      if (!muted && currentProj.audio.voicesEnabled && audioCtx) {
        setWarmingVoices(true);
        try {
          const { buffers, durations } = await prefetchProjectVoices(currentProj, timeline, audioCtx);
          if (cancelled) return;
          prefetchedVoiceBuffersRef.current = buffers;
          if (buffers.size > 0) {
            playTimeline = computeTimeline(currentProj, durations);
          }
        } catch {
          // Skip voice audio if offline
        } finally {
          if (!cancelled) setWarmingVoices(false);
        }
      }

      if (cancelled) return;

      activeTimelineRef.current = playTimeline;
      const startFrom =
        playheadRef.current >= playTimeline.totalDurationSec - 0.12 ? 0 : playheadRef.current;
      playheadRef.current = startFrom;

      let lastTriggeredIdx = playTimeline.events.reduce(
        (acc, ev, idx) => (ev.appearSec < startFrom ? idx : acc),
        -1,
      );
      let lastSceneCutIdx = playTimeline.threadRanges.reduce(
        (acc, r, idx) => (idx > 0 && r.startSec < startFrom ? idx : acc),
        0,
      );
      const autoBoomIds = resolveAutoBoomEventIds(playTimeline, currentProj);
      const playMessagePops = currentProj.audio.messagePopsEnabled ?? true;

      // Start native GPU-decoded background <video> directly (ZERO canvas pixel readback!)
      const vid = previewVideoRef.current;
      if (vid && currentProj.background.preset === 'custom' && currentProj.background.customVideoUrl) {
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          const baseOffset = currentProj.background.videoStartOffsetSec ?? 0;
          vid.currentTime = (baseOffset + startFrom * currentProj.background.speed) % vid.duration;
        }
        vid.playbackRate = currentProj.background.speed;
        vid.play().catch(() => {});
      }

      // Schedule background music with automatic ducking envelopes
      if (!muted && audioCtx && audioCtx.state !== 'closed') {
        const remainingDur = Math.max(0.5, playTimeline.totalDurationSec - startFrom);
        const voiceWindows = playTimeline.events
          .filter((ev) => ev.endSec > startFrom && ev.message.text.trim().length > 0)
          .map((ev) => ({
            start: Math.max(0, ev.appearSec - startFrom),
            end: Math.max(0, ev.appearSec + ev.voiceDurationSec - startFrom),
          }));

        const musicHandle = scheduleBackgroundMusic(
          audioCtx,
          audioCtx.destination,
          currentProj.audio.musicTrack,
          remainingDur,
          currentProj.audio.musicVolume,
          currentProj.audio.musicDuckRatio,
          voiceWindows,
          customMusicBuffer,
        );
        liveMusicStopRef.current = musicHandle.stop;
      }

      const wallStart = performance.now();
      let lastClockSync = 0;

      const tick = (now: number) => {
        if (cancelled) return;
        const nowSec = startFrom + (now - wallStart) / 1000;
        playheadRef.current = nowSec;

        if (nowSec >= playTimeline.totalDurationSec) {
          playheadRef.current = playTimeline.totalDurationSec;
          drawAt(playTimeline.totalDurationSec, playTimeline);
          syncDomClock(playTimeline.totalDurationSec, playTimeline.totalDurationSec);
          setCurrentTimeSec(playTimeline.totalDurationSec);
          setIsPlaying(false);
          return;
        }

        // Fire scene-cut whoosh, theme-matched message SFX, viral stingers & voiceovers right on beat
        if (!muted) {
          if (
            currentProj.audio.sfxEnabled &&
            (currentProj.audio.sceneCutSfx ?? true) &&
            audioCtx &&
            audioCtx.state !== 'closed'
          ) {
            for (let rIdx = lastSceneCutIdx + 1; rIdx < playTimeline.threadRanges.length; rIdx++) {
              const range = playTimeline.threadRanges[rIdx];
              if (range.startSec <= nowSec) {
                lastSceneCutIdx = rIdx;
                scheduleSceneCutSfx(audioCtx, audioCtx.destination, audioCtx.currentTime, currentProj.audio.sfxVolume);
              } else {
                break;
              }
            }
          }

          for (let i = lastTriggeredIdx + 1; i < playTimeline.events.length; i++) {
            const ev = playTimeline.events[i];
            if (ev.appearSec <= nowSec) {
              lastTriggeredIdx = i;

              if (currentProj.audio.sfxEnabled && audioCtx && audioCtx.state !== 'closed') {
                if (playMessagePops) {
                  scheduleMessageSfx(
                    audioCtx,
                    audioCtx.destination,
                    audioCtx.currentTime,
                    ev.message.role,
                    currentProj.audio.sfxVolume,
                    currentProj.audio.sfxPack ?? 'auto',
                    currentProj.theme,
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
                    audioCtx,
                    audioCtx.destination,
                    audioCtx.currentTime,
                    effectiveStinger,
                    currentProj.audio.sfxVolume,
                  );
                }
              }

              if (currentProj.audio.voicesEnabled && ev.message.text.trim()) {
                const analyzed = analyzeVoiceLine(ev.message.text, ev.message.voiceTone, ev.message.mood);
                const lineGain = Math.min(
                  1.0,
                  currentProj.audio.voiceVolume * getToneGainMultiplier(analyzed.tone),
                );
                const cachedBuf = prefetchedVoiceBuffersRef.current.get(ev.message.id);
                if (cachedBuf && audioCtx && audioCtx.state !== 'closed') {
                  if (activeVoiceSourceRef.current) {
                    try {
                      activeVoiceSourceRef.current.stop();
                    } catch {
                      // ignore
                    }
                  }
                  const src = audioCtx.createBufferSource();
                  const g = audioCtx.createGain();
                  g.gain.value = lineGain;
                  src.buffer = cachedBuf;
                  src.connect(g);
                  g.connect(audioCtx.destination);
                  src.start();
                  activeVoiceSourceRef.current = src;
                } else if (audioCtx && audioCtx.state !== 'closed') {
                  const { voiceId, voiceStyle: speakerStyle } = resolveEventVoice(
                    currentProj,
                    ev.threadIndex,
                    ev.message,
                  );
                  const prevEv = i > 0 ? playTimeline.events[i - 1] : undefined;
                  const nextEv = i + 1 < playTimeline.events.length ? playTimeline.events[i + 1] : undefined;
                  getVoiceAudioBuffer(
                    ev.message.text,
                    voiceId,
                    currentProj.audio.voiceRate,
                    audioCtx,
                    currentProj.audio.voiceModel || 'eleven_v3',
                    speakerStyle,
                    {
                      voiceTone: ev.message.voiceTone,
                      mood: ev.message.mood,
                      previousText:
                        prevEv && prevEv.threadIndex === ev.threadIndex ? prevEv.message.text : undefined,
                      nextText:
                        nextEv && nextEv.threadIndex === ev.threadIndex ? nextEv.message.text : undefined,
                    },
                  )
                    .then((buf) => {
                      if (cancelled || !buf || !audioCtx || audioCtx.state === 'closed') return;
                      prefetchedVoiceBuffersRef.current.set(ev.message.id, buf);
                      const src = audioCtx.createBufferSource();
                      const g = audioCtx.createGain();
                      g.gain.value = lineGain;
                      src.buffer = buf;
                      src.connect(g);
                      g.connect(audioCtx.destination);
                      src.start();
                      activeVoiceSourceRef.current = src;
                    })
                    .catch(() => {});
                }
              }
            } else {
              break;
            }
          }
        }

        // Full native 60fps transparent overlay draw (only blits cached bubbles, <0.3ms!)
        drawAt(nowSec, playTimeline);
        if (now - lastClockSync >= 80) {
          lastClockSync = now;
          syncDomClock(nowSec, playTimeline.totalDurationSec);
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    void startPlayback();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      setWarmingVoices(false);
      stopLiveAudio();
      previewVideoRef.current?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, muted]);

  const togglePlay = () => {
    if (!hasMessages) return;
    if (isPlaying) {
      setCurrentTimeSec(playheadRef.current);
      setIsPlaying(false);
      return;
    }
    if (playheadRef.current >= activeTimelineRef.current.totalDurationSec - 0.12) {
      playheadRef.current = 0;
      setCurrentTimeSec(0);
    }
    setIsPlaying(true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      if (!hasMessages) return;
      if (isPlaying) {
        setCurrentTimeSec(playheadRef.current);
        setIsPlaying(false);
      } else {
        if (playheadRef.current >= activeTimelineRef.current.totalDurationSec - 0.12) {
          playheadRef.current = 0;
          setCurrentTimeSec(0);
        }
        setIsPlaying(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasMessages, isPlaying, setCurrentTimeSec, setIsPlaying]);

  const restart = () => {
    if (!hasMessages) return;
    setIsPlaying(false);
    playheadRef.current = 0;
    setCurrentTimeSec(0);
    setTimeout(() => setIsPlaying(true), 20);
  };

  const handleScrub = (val: number) => {
    if (isPlaying) setIsPlaying(false);
    playheadRef.current = val;
    syncPreviewVideoSeek(val);
    syncDomClock(val, activeTimelineRef.current.totalDurationSec);
    drawAt(val, activeTimelineRef.current);
  };

  return (
    <div className="flex w-full max-w-[300px] flex-col items-center sm:max-w-[316px] xl:max-w-[320px]">
      {/* Tall 9:16 Live Preview: Hardware-accelerated <video> behind crisp 720x1280 transparent chat <canvas> */}
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] border border-[var(--kc-border-strong)] bg-[#08080B] shadow-[0_24px_56px_rgba(0,0,0,0.52)]">
        {hasNativeVideoBg && (
          <video
            ref={previewVideoRef}
            src={project.background.customVideoUrl}
            preload="auto"
            muted
            loop
            playsInline
            crossOrigin="anonymous"
            style={{
              filter: project.background.blurPx > 0 ? `blur(${project.background.blurPx}px)` : undefined,
              transform: project.background.blurPx > 0 ? 'scale(1.06)' : undefined,
            }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}

        {hasNativeVideoBg && project.background.dimOpacity > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: `rgba(8, 10, 14, ${Math.min(0.85, project.background.dimOpacity)})` }}
          />
        )}

        <canvas
          ref={canvasRef}
          width={PREVIEW_W}
          height={PREVIEW_H}
          onClick={togglePlay}
          className="relative z-10 block h-full w-full cursor-pointer"
          aria-label="9:16 live texting video preview canvas"
        />

        {warmingVoices && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#131317]/95 px-3 py-2 text-xs font-medium text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C4B5FD]" />
            Loading AI voices…
          </div>
        )}

        {!hasMessages && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-5">
            <div className="rounded-2xl border border-white/15 bg-[#0D0D12]/85 px-4 py-3.5 text-center shadow-xl backdrop-blur-md">
              <p className="font-mono-tech text-[11px] font-semibold tracking-wide text-[#C4B5FD] uppercase">
                Live 9:16 Preview
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/85">
                Add your first message or load a sample story on the left to watch it animate here.
              </p>
            </div>
          </div>
        )}

        {hasMessages && !isPlaying && !warmingVoices && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play preview"
            className="group absolute inset-0 z-20 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/20"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-[#131317]/95 text-white shadow-lg backdrop-blur-sm transition-transform group-hover:scale-105">
              <Play className="ml-0.5 h-6 w-6 fill-current" />
            </span>
          </button>
        )}
      </div>

      {/* Minimal transport strip directly below 9:16 preview */}
      <div className="mt-3.5 w-full space-y-2.5">
        <div className="relative flex h-6 items-center">
          <div className="pointer-events-none relative h-[5px] w-full overflow-hidden rounded-full bg-[var(--kc-surface-3)]">
            <span
              ref={scrubberFillRef}
              className="block h-full rounded-full bg-[var(--kc-accent)]"
              style={{
                width: `${
                  timeline.totalDurationSec > 0
                    ? Math.min(100, (currentTimeSec / timeline.totalDurationSec) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
          {timeline.threadRanges.slice(1).map((r) => {
            const pct = (r.startSec / timeline.totalDurationSec) * 100;
            return (
              <span
                key={r.threadId}
                style={{ left: `${pct}%` }}
                className="pointer-events-none absolute top-1/2 z-10 h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--kc-ink)]/80"
                title="Chat switch"
              />
            );
          })}
          <input
            ref={scrubberRef}
            type="range"
            min={0}
            max={timeline.totalDurationSec}
            step={0.05}
            defaultValue={currentTimeSec}
            onChange={(e) => handleScrub(parseFloat(e.target.value))}
            onPointerUp={(e) => setCurrentTimeSec(parseFloat(e.currentTarget.value))}
            aria-label="Timeline scrubber"
            className="kc-scrubber absolute inset-0 z-20 m-0 h-full w-full cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--kc-accent)] text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)] sm:h-8 sm:w-8"
            >
              {isPlaying ? <Pause className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <Play className="ml-0.5 h-4 w-4 fill-current sm:h-3.5 sm:w-3.5" />}
            </button>
            <button
              type="button"
              onClick={restart}
              aria-label="Restart preview"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-2)] sm:h-8 sm:w-8"
            >
              <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-2)] sm:h-8 sm:w-8"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[var(--kc-err-text)] sm:h-3.5 sm:w-3.5" /> : <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
            </button>
          </div>

          <span ref={timeTextRef} className="font-mono-tech text-xs font-medium text-[var(--kc-body)] tabular-nums">
            {formatTime(currentTimeSec)} / {formatTime(timeline.totalDurationSec)}
          </span>
        </div>

        {!project.background.customVideoUrl && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] px-3 py-2 text-[11px] font-medium text-[var(--kc-warn-text)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>No background clip yet — pick a parkour clip or upload yours in Background.</span>
          </div>
        )}
      </div>
    </div>
  );
}
