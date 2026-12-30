import { AlertCircle, AlertTriangle, CheckCircle2, Cpu, Download, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useStudio } from '../../context/StudioContext';
import {
  canUseWebCodecsMp4,
  exportStudioVideo,
  getExportDimensions,
  isLowRamDevice,
  triggerBrowserDownload,
  type ExportProgress,
  type ExportResult,
} from '../../lib/exporter';
import { getUserElevenLabsApiKey } from '../../lib/ttsCache';
import type { ExportFps, ExportResolution } from '../../types/klipchat';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  onGoToPricing: () => void;
}

export function ExportModal({ open, onClose, onGoToPricing }: ExportModalProps) {
  const {
    project,
    timeline,
    setIsPlaying,
    setExportResolution,
    setExportFps,
    videoElRef,
    customVideoFileRef,
    imageCacheRef,
    customMusicBuffer,
  } = useStudio();
  const { profile, isDemoMode, consumeExportCredit } = useAuth();

  const resolution: ExportResolution = project.exportResolution ?? '1080p';
  const fps: ExportFps = project.exportFps ?? 60;
  const lowRam = isLowRamDevice();
  const setResolution = setExportResolution;
  const [engineLabel, setEngineLabel] = useState<string>('Detecting…');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    const dims = getExportDimensions(resolution, fps);
    canUseWebCodecsMp4(dims.width, dims.height, fps).then((info) => setEngineLabel(info.label));
  }, [open, resolution, fps]);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  if (!open) return null;

  const startExport = async () => {
    setError(null);
    setResult(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    // Gate on credits if signed into live Supabase
    if (profile && profile.credits < 1) {
      setError('You have 0 export credits left. Claim +1 free credit in the poll or top up a credit pack.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsPlaying(false);
    setExporting(true);

    try {
      const effectiveProject = {
        ...project,
        watermarkEnabled: false,
      };

      const res = await exportStudioVideo({
        project: effectiveProject,
        timeline,
        resolution,
        fps,
        assets: {
          videoEl: videoElRef.current,
          images: imageCacheRef.current,
        },
        customVideoFile: customVideoFileRef.current,
        customMusicBuffer,
        signal: controller.signal,
        onProgress: setProgress,
      });

      // Credits are ONLY deducted after a render completes cleanly!
      const creditRes = await consumeExportCredit(project.title);
      if (!creditRes.ok && !isDemoMode) {
        setError(creditRes.error || 'Could not verify export credit.');
        setExporting(false);
        return;
      }

      const url = URL.createObjectURL(res.blob);
      setDownloadUrl(url);
      setResult(res);

      // Auto-trigger cross-platform browser download (macOS Safari + Windows + Linux)
      triggerBrowserDownload(url, res.filename);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      if (msg !== 'Export cancelled') setError(msg);
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleClose = () => {
    if (exporting) {
      abortRef.current?.abort();
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="kc-sheet w-full max-w-lg overflow-hidden border-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[0_28px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/20">
        <div className="clapper-strip h-3 w-full border-b-2 border-[#111214]" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="export-modal-title" className="font-display text-2xl tracking-[-0.02em] text-[#111214] uppercase">
                Export 9:16 Video
              </h2>
              <p className="mt-1 text-xs text-[#484A52]">
                Rendered locally on your device with zero watermark. Credits deduct only once rendering completes.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close export modal"
              className="rounded border border-[#111214]/30 p-1.5 text-[#484A52] hover:border-[#111214] hover:bg-[#ECE9E0] hover:text-[#111214]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!project.background.customVideoUrl && (
            <div className="mt-4 flex items-start gap-2 rounded border-2 border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-3 text-xs leading-snug text-[var(--kc-warn-text)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Reminder:</strong> No background gameplay video is loaded yet. This export will render on a
                plain dark backdrop unless you upload a 9:16 clip in Background first.
              </span>
            </div>
          )}

          {project.audio.voicesEnabled && !getUserElevenLabsApiKey() && (
            <div className="mt-3 flex items-start gap-2 rounded border-2 border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-3 text-xs leading-snug text-[var(--kc-warn-text)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>No ElevenLabs API key added:</strong> Voiceovers will be skipped on this export (SFX and music
                will still mix). Paste your ElevenLabs key in <strong>Voice & Audio</strong> to include AI voices.
              </span>
            </div>
          )}

          {/* Export Presets: 720p 30 (Ultra Fast) | 1080p 30 (HD Fast) | 1080p 60 | 4K 60 */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setResolution('720p');
                setExportFps(30);
              }}
              className={`rounded-md border-2 p-3 text-left transition-colors ${
                resolution === '720p'
                  ? 'border-[#111214] bg-[#0060CC] text-white'
                  : 'border-[#111214]/35 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-tech text-xs font-bold">720p · 30fps</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                    resolution === '720p'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#111214]/10 text-[#111214]'
                  }`}
                >
                  Low-RAM
                </span>
              </div>
              <span
                className={`mt-1 block text-[11px] ${
                  resolution === '720p' ? 'text-white/85' : 'text-[#484A52]'
                }`}
              >
                720×1280 · 4× faster, crash-safe
              </span>
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setResolution('1080p');
                setExportFps(30);
              }}
              className={`rounded-md border-2 p-3 text-left transition-colors ${
                resolution === '1080p' && fps === 30
                  ? 'border-[#111214] bg-[#0060CC] text-white'
                  : 'border-[#111214]/35 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-tech text-xs font-bold">1080p · 30fps</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                    resolution === '1080p' && fps === 30
                      ? 'bg-white/20 text-white'
                      : 'bg-[#111214]/10 text-[#111214]'
                  }`}
                >
                  2× Fast
                </span>
              </div>
              <span
                className={`mt-1 block text-[11px] ${
                  resolution === '1080p' && fps === 30 ? 'text-white/85' : 'text-[#484A52]'
                }`}
              >
                1080×1920 · Crisp Full HD
              </span>
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setResolution('1080p');
                setExportFps(60);
              }}
              className={`rounded-md border-2 p-3 text-left transition-colors ${
                resolution === '1080p' && fps === 60
                  ? 'border-[#111214] bg-[#0060CC] text-white'
                  : 'border-[#111214]/35 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-tech text-xs font-bold">1080p · 60fps</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                    resolution === '1080p' && fps === 60
                      ? 'bg-white/20 text-white'
                      : 'bg-[#111214]/10 text-[#111214]'
                  }`}
                >
                  Smooth
                </span>
              </div>
              <span
                className={`mt-1 block text-[11px] ${
                  resolution === '1080p' && fps === 60 ? 'text-white/85' : 'text-[#484A52]'
                }`}
              >
                1080×1920 · 60fps silky motion
              </span>
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setResolution('4k');
                setExportFps(60);
              }}
              className={`rounded-md border-2 p-3 text-left transition-colors ${
                resolution === '4k'
                  ? 'border-[#111214] bg-[#0060CC] text-white'
                  : 'border-[#111214]/35 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-tech text-xs font-bold">4K · 60fps</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                    resolution === '4k' ? 'bg-white/20 text-white' : 'bg-[#111214]/10 text-[#111214]'
                  }`}
                >
                  Ultra
                </span>
              </div>
              <span
                className={`mt-1 block text-[11px] ${
                  resolution === '4k' ? 'text-white/85' : 'text-[#484A52]'
                }`}
              >
                2160×3840 · Desktop / Apple Silicon
              </span>
            </button>
          </div>

          {lowRam && resolution !== '720p' && (
            <p className="mt-2.5 rounded border border-[#111214]/25 bg-[#ECE9E0] px-3 py-1.5 text-[11px] font-semibold text-[#484A52]">
              Low-RAM device detected — pick <strong className="text-[#111214]">720p · 30fps</strong> for the
              fastest, zero-crash export on 4 GB laptops.
            </p>
          )}

          {/* Pipeline capability bar */}
          <div className="mt-3 flex items-center justify-between rounded border border-[#111214]/25 bg-[#ECE9E0] px-3.5 py-2 text-xs text-[#484A52]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-[#0060CC]" />
              Engine: <strong className="text-[#111214]">{engineLabel}</strong>
            </span>
            <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
              {timeline.totalDurationSec.toFixed(1)}s
            </span>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#484A52]">
            {project.audio.voicesEnabled && getUserElevenLabsApiKey()
              ? 'Your ElevenLabs voiceovers, messenger SFX, viral stingers, and volume-ducked background music are mixed via OfflineAudioContext directly into your video.'
              : 'Messenger pop SFX, viral stingers, and background music are mixed directly into your exported video.'}
          </p>

          {/* Active Progress */}
          {exporting && progress && (
            <div className="mt-4 space-y-2 rounded border-2 border-[#111214] bg-[#ECE9E0] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#111214]">{progress.label}</span>
                <span className="font-mono-tech font-bold text-[#0060CC] tabular-nums">{progress.percent}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-sm border border-[#111214]/30 bg-white">
                <div
                  className="h-full bg-[#0060CC] transition-all duration-150"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-4 flex flex-col gap-2 rounded border-2 border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] p-3 text-xs font-semibold text-[var(--kc-err-text)]">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {profile && profile.credits < 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToPricing();
                  }}
                  className="self-start rounded border border-[#111214] bg-[#0060CC] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#004BA3]"
                >
                  Get Export Credits →
                </button>
              )}
            </div>
          )}

          {/* Completed State */}
          {result && downloadUrl && (
            <div className="mt-4 space-y-2 rounded border-2 border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[var(--kc-ok-text)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-bold text-[#111214]">{result.filename}</p>
                    <p className="font-mono-tech text-[11px] tabular-nums">
                      {(result.blob.size / (1024 * 1024)).toFixed(2)} MB · {result.pipeline}
                    </p>
                  </div>
                </div>
                <a
                  href={downloadUrl}
                  download={result.filename}
                  className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#0060CC] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#004BA3]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
              {result.resolutionNote && (
                <p className="text-[11px] font-medium text-[var(--kc-ok-text)]">{result.resolutionNote}</p>
              )}
            </div>
          )}

          {/* Footer buttons */}
          <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#111214]/20 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-md border-2 border-[#111214]/40 bg-[#ECE9E0] px-4 py-2 text-xs font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
            >
              {exporting ? 'Cancel render' : 'Close'}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={startExport}
              className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#004BA3] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {exporting ? 'Rendering…' : `Render ${resolution} @ ${fps}fps`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
