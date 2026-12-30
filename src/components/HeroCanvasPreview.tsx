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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastReportedIdRef = useRef<string>('c1');
  const onActiveRef = useRef(onActiveCueId);
  onActiveRef.current = onActiveCueId;

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(60.0);

  // Seek immediately when a visitor clicks a cue row on the left call sheet
  useEffect(() => {
    if (!seekSignal || !videoRef.current) return;
    const vid = videoRef.current;
    vid.currentTime = seekSignal.timeSec;
    setCurrentSec(seekSignal.timeSec);
    vid.play().catch(() => {
      // autoplay/play fallback ignored if blocked
    });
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
    <div className="flex w-full max-w-[306px] flex-col items-center">
      {/* Calibrated 9:16 monitor housing displaying the real sample video */}
      <div className="relative w-full overflow-hidden rounded-[22px] border-2 border-white/[0.16] bg-black shadow-[0_24px_56px_rgba(0,0,0,0.65)]">
        <video
          ref={videoRef}
          src="/media/hero-demo.mp4"
          poster="/media/hero-demo-poster.jpg"
          autoPlay
          loop
          muted={isMuted}
          playsInline
          preload="metadata"
          onClick={togglePlay}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="block aspect-[9/16] w-full cursor-pointer bg-[#06070a] object-cover"
          aria-label="KlipChat 9:16 texting-story sample video"
        />

        {/* Thin calibrated progress bar along bottom edge of monitor */}
        <button
          type="button"
          aria-label="Seek sample video timeline"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            jumpTo(ratio * durationSec);
          }}
          className="absolute inset-x-0 bottom-0 h-2.5 cursor-pointer bg-black/45 p-0"
        >
          <span
            className="block h-full bg-[#0A84FF] transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </button>
      </div>

      {/* Calibrated monitor timecode readout + playback & voice audio controls */}
      <div className="mt-3.5 flex w-full items-center justify-between gap-2">
        <span className="font-mono-tech text-[11px] font-semibold text-[#A3AAB6] tabular-nums">
          TC {formatMonitorTimecode(currentSec)} / 01:00
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause sample video' : 'Play sample video'}
            className="inline-flex items-center justify-center rounded border border-white/[0.16] p-1.5 text-[#D1D5DB] transition-colors hover:border-white/35 hover:text-white"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute sample video audio' : 'Mute sample video audio'}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
              isMuted
                ? 'border-white/30 bg-white/[0.1] text-white hover:bg-[#F4F2EC] hover:text-[#111214]'
                : 'border-[#0A84FF] bg-[#0A84FF]/20 text-white hover:bg-[#0A84FF]/30'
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
