import { AlertCircle, AlertTriangle, CheckCircle2, Cpu, Download, Share2, Sparkles, X } from 'lucide-react';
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
  const fps: ExportFps = project.exportFps ?? 30;
  const lowRam = isLowRamDevice();
  const setResolution = setExportResolution;
  const [engineLabel, setEngineLabel] = useState<string>('Detecting…');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canShareFile, setCanShareFile] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!result) {
      setCanShareFile(false);
      return;
    }
    try {
      const file = new File([result.blob], result.filename, {
        type: result.blob.type || (result.extension === 'mp4' ? 'video/mp4' : 'video/webm'),
      });
      setCanShareFile(Boolean(navigator.canShare && navigator.canShare({ files: [file] })));
    } catch {
      setCanShareFile(false);
    }
  }, [result]);

  const handleNativeShare = async () => {
    if (!result) return;
    try {
      const file = new File([result.blob], result.filename, {
        type: result.blob.type || (result.extension === 'mp4' ? 'video/mp4' : 'video/webm'),
      });
      await navigator.share({
        title: project.title,
        files: [file],
      });
    } catch {
      // User dismissed native share sheet
    }
  };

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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, exporting, onClose]);

  if (!open) return null;

  const startExport = async () => {
    setError(null);
    setResult(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    if (profile && profile.credits < 1) {
      setError('You have 0 export credits left. Claim +1 free credit in the poll or grab a credit pack.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsPlaying(false);
    setExporting(true);

    try {
      const res = await exportStudioVideo({
        project,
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

      const creditRes = await consumeExportCredit(project.title);
      if (!creditRes.ok && !isDemoMode) {
        setError(creditRes.error || 'Could not verify export credit.');
        setExporting(false);
        return;
      }

      const url = URL.createObjectURL(res.blob);
      setDownloadUrl(url);
      setResult(res);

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

  const presetCardClass = (active: boolean) =>
    `kc-option-card rounded-xl border p-3.5 text-left ${
      active
        ? 'border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)]'
        : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] hover:border-[var(--kc-border-strong)]'
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !exporting) onClose();
      }}
      className="kc-modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="kc-modal-panel pb-safe max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] p-5 text-[var(--kc-ink)] shadow-[var(--kc-shadow-modal)] sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[var(--kc-border-strong)] sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="export-modal-title" className="font-display text-2xl tracking-[-0.025em] text-[var(--kc-ink)]">
              Export 9:16 video
            </h2>
            <p className="mt-1 text-xs text-[var(--kc-body)]">
              Rendered locally on your device with zero watermark. Credits deduct only after rendering finishes.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close export modal"
            className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-1.5 text-[var(--kc-body)] hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!project.background.customVideoUrl && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-3 text-xs leading-snug text-[var(--kc-warn-text)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Reminder:</strong> No background clip is loaded yet. Pick a parkour clip or upload your own in
              Background first.
            </span>
          </div>
        )}

        {project.audio.voicesEnabled && !getUserElevenLabsApiKey() && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-3 text-xs leading-snug text-[var(--kc-warn-text)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>No ElevenLabs API key added:</strong> Voiceovers will be skipped on this export (SFX and music
              will still mix). Paste your key in <strong>Voice & Audio</strong> to include AI voices.
            </span>
          </div>
        )}

        {/* Export Presets */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setResolution('720p');
              setExportFps(30);
            }}
            className={presetCardClass(resolution === '720p')}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-ink)]">720p · 30fps</span>
              <span className="rounded-full bg-[var(--kc-surface-3)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-accent-text)]">
                {lowRam ? 'Recommended' : 'Fastest'}
              </span>
            </div>
            <span className="mt-1 block text-[11px] text-[var(--kc-body)]">720×1280 · 4× faster, native parkour</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setResolution('1080p');
              setExportFps(30);
            }}
            className={presetCardClass(resolution === '1080p' && fps === 30)}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-ink)]">1080p · 30fps</span>
              <span className="rounded-full bg-[var(--kc-surface-3)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-body)]">
                {lowRam ? '2× Fast' : 'Recommended'}
              </span>
            </div>
            <span className="mt-1 block text-[11px] text-[var(--kc-body)]">1080×1920 · Crisp Full HD</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setResolution('1080p');
              setExportFps(60);
            }}
            className={presetCardClass(resolution === '1080p' && fps === 60)}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-ink)]">1080p · 60fps</span>
              <span className="rounded-full bg-[var(--kc-surface-3)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-body)]">
                Smooth
              </span>
            </div>
            <span className="mt-1 block text-[11px] text-[var(--kc-body)]">1080×1920 · 60fps silky motion</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setResolution('4k');
              setExportFps(60);
            }}
            className={presetCardClass(resolution === '4k')}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-tech text-xs font-semibold text-[var(--kc-ink)]">4K · 60fps</span>
              <span className="rounded-full bg-[var(--kc-surface-3)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-body)]">
                Ultra
              </span>
            </div>
            <span className="mt-1 block text-[11px] text-[var(--kc-body)]">2160×3840 · Desktop / Apple Silicon</span>
          </button>
        </div>

        {lowRam && resolution !== '720p' && (
          <p className="mt-2.5 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-2 text-[11px] text-[var(--kc-body)]">
            Low-RAM device detected — pick <strong className="text-[var(--kc-ink)]">720p · 30fps</strong> for the
            fastest, crash-free export on 4 GB laptops.
          </p>
        )}

        {/* Engine bar */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-2.5 text-xs text-[var(--kc-body)]">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
            Engine: <strong className="text-[var(--kc-ink)]">{engineLabel}</strong>
          </span>
          <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
            {timeline.totalDurationSec.toFixed(1)}s
          </span>
        </div>

        {/* Active Progress */}
        {exporting && progress && (
          <div className="mt-4 space-y-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--kc-ink)]">{progress.label}</span>
              <span className="font-mono-tech font-semibold text-[var(--kc-accent-text)] tabular-nums">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--kc-input)]">
              <div
                className="h-full rounded-full bg-[var(--kc-accent)] transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] p-3.5 text-xs font-medium text-[var(--kc-err-text)]">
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
                className="self-start rounded-full bg-[var(--kc-accent)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
              >
                Get Export Credits →
              </button>
            )}
          </div>
        )}

        {/* Completed State */}
        {result && downloadUrl && (
          <div className="mt-4 space-y-2 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[var(--kc-ok-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold text-[var(--kc-ink)]">{result.filename}</p>
                  <p className="font-mono-tech text-[11px] tabular-nums">
                    {(result.blob.size / (1024 * 1024)).toFixed(2)} MB · {result.pipeline}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {canShareFile && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="kc-btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--kc-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                )}
                <a
                  href={downloadUrl}
                  download={result.filename}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    canShareFile
                      ? 'border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] text-[var(--kc-ink)] hover:bg-[var(--kc-surface-2)]'
                      : 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
            </div>
            {result.resolutionNote && (
              <p className="text-[11px] text-[var(--kc-ok-text)]">{result.resolutionNote}</p>
            )}
          </div>
        )}

        {/* Footer buttons */}
        <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[var(--kc-border)] pt-4">
          <button
            type="button"
            onClick={handleClose}
            className="kc-btn-secondary rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]"
          >
            {exporting ? 'Cancel render' : 'Close'}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={startExport}
            className="kc-btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-5 py-2 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span key={`${resolution}-${fps}`} className="kc-label-swap">
              {exporting ? 'Rendering…' : `Render ${resolution} @ ${fps}fps`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
