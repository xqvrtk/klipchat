import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface HeroCuePoint {
  id: string;
  role: 'sender' | 'receiver';
  speakerTag: string;
  text: string;
  appearSec: number;
  timeLabel: string;
}

export const HERO_DEMO_CUES: HeroCuePoint[] = [
  {
    id: 'c1',
    role: 'sender',
    speakerTag: 'A · ADAM',
    text: "Babe where's our dog Max?",
    appearSec: 0.05,
    timeLabel: '00:00.1',
  },
  {
    id: 'c2',
    role: 'receiver',
    speakerTag: 'B · JESSICA',
    text: 'I left him in the car why?',
    appearSec: 1.3,
    timeLabel: '00:01.3',
  },
  {
    id: 'c3',
    role: 'sender',
    speakerTag: 'A · ADAM',
    text: 'Wait, how long ago?',
    appearSec: 2.5,
    timeLabel: '00:02.5',
  },
  {
    id: 'c4',
    role: 'receiver',
    speakerTag: 'B · JESSICA',
    text: "I think it's been 10 minutes",
    appearSec: 3.8,
    timeLabel: '00:03.8',
  },
];

function formatMonitorTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

interface HeroCanvasPreviewProps {
  seekSignal: { timeSec: number; nonce: number } | null;
  onActiveCueId?: (cueId: string) => void;
}

export function HeroCanvasPreview({ seekSignal, onActiveCueId }: HeroCanvasPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastReportedIdRef = useRef<string>('c1');
  const hasPlayedOnceRef = useRef(false);
  const onActiveRef = useRef(onActiveCueId);
  onActiveRef.current = onActiveCueId;

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(60.0);

  // Keep video paused when scrolled off-screen so it never silently drifts 30s ahead before user sees it
  useEffect(() => {
    const el = containerRef.current;
    const vid = videoRef.current;
    if (!el || !vid || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!hasPlayedOnceRef.current) {
            hasPlayedOnceRef.current = true;
            vid.currentTime = 0;
          }
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      },
      { threshold: 0.25 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!seekSignal || !videoRef.current) return;
    const vid = videoRef.current;
    vid.currentTime = seekSignal.timeSec;
    setCurrentSec(seekSignal.timeSec);
    vid.play().catch(() => {});
  }, [seekSignal]);

  const syncCueFromTime = (t: number) => {
    let activeId = HERO_DEMO_CUES[0].id;
    for (let i = HERO_DEMO_CUES.length - 1; i >= 0; i--) {
      if (t >= HERO_DEMO_CUES[i].appearSec) {
        activeId = HERO_DEMO_CUES[i].id;
        break;
      }
    }
    if (activeId !== lastReportedIdRef.current) {
      lastReportedIdRef.current = activeId;
      onActiveRef.current?.(activeId);
    }
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime;
    setCurrentSec(t);
    syncCueFromTime(t);
  };

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (Number.isFinite(vid.duration) && vid.duration > 0) {
      setDurationSec(vid.duration);
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !isMuted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && vid.paused) {
      vid.play().catch(() => {});
    }
  };

  const jumpTo = (sec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = sec;
    setCurrentSec(sec);
    syncCueFromTime(sec);
    vid.play().catch(() => {});
  };

  const progressPct = durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0;

  return (
    <div ref={containerRef} className="flex w-full max-w-[262px] flex-col items-center xl:max-w-[274px]">
      <div className="relative w-full overflow-hidden rounded-[22px] border border-white/[0.12] bg-black shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <video
          ref={videoRef}
          src="/media/hero-demo-v2.mp4"
          poster="/media/hero-demo-v2-poster.jpg"
          autoPlay
          loop
          muted={isMuted}
          playsInline
          preload="auto"
          onClick={togglePlay}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="block aspect-[9/16] w-full cursor-pointer bg-[#06070a] object-cover"
          aria-label="KlipChat 9:16 texting-story sample video"
        />

        {isMuted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            aria-label="Turn on sample video sound"
            className="absolute right-3 bottom-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#C4B5FD] px-3.5 py-1.5 text-xs font-semibold text-[#111116] shadow-lg transition-transform hover:scale-105 hover:bg-[#D4C8FE]"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Tap for sound
          </button>
        )}

        <button
          type="button"
          aria-label="Seek sample video timeline"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            jumpTo(ratio * durationSec);
          }}
          className="absolute inset-x-0 bottom-0 h-2.5 cursor-pointer bg-black/50 p-0"
        >
          <span
            className="block h-full bg-[#C4B5FD] transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </button>
      </div>

      <div className="mt-3 flex w-full items-center justify-between gap-2">
        <span className="font-mono-tech text-[11px] font-medium text-[#A1A1AA] tabular-nums">
          {formatMonitorTimecode(currentSec)} / {formatMonitorTimecode(durationSec).slice(0, 5)}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause sample video' : 'Play sample video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-[#E4E4E7] transition-colors hover:border-white/25 hover:bg-white/[0.09]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute sample video audio' : 'Mute sample video audio'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
              isMuted
                ? 'border-white/[0.14] bg-white/[0.06] text-white hover:bg-[#C4B5FD] hover:text-[#111116]'
                : 'border-[#C4B5FD]/40 bg-[#C4B5FD]/15 text-[#C4B5FD] hover:bg-[#C4B5FD]/25'
            }`}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{isMuted ? 'Unmute' : 'Sound on'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
