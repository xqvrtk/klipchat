import { AlertTriangle, Download, Eye, MessageSquareText, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import { ExportModal } from './ExportModal';
import { type CenterEditorMode, InteractiveChatEditor } from './InteractiveChatEditor';
import { LivePreviewCanvas } from './LivePreviewCanvas';
import { StudioControlsRail } from './StudioControlsRail';

interface StudioPageProps {
  onGoToPricing: () => void;
}

type MobilePane = 'chat' | 'controls' | 'preview';

export function StudioPage({ onGoToPricing }: StudioPageProps) {
  const {
    project,
    timeline,
    activeThread,
    setActiveThreadId,
    setCurrentTimeSec,
    setIsPlaying,
    addThread,
    updateProject,
    updateBackground,
    setCustomVideoFile,
    resetProject,
  } = useStudio();

  const [exportOpen, setExportOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('chat');
  const [centerMode, setCenterMode] = useState<CenterEditorMode>('chat');
  const quickBgInputRef = useRef<HTMLInputElement | null>(null);

  const totalMessages = project.threads.reduce((acc, t) => acc + t.messages.length, 0);

  const handleSelectThread = (threadId: string) => {
    setActiveThreadId(threadId);
    const range = timeline.threadRanges.find((r) => r.threadId === threadId);
    if (range) {
      setIsPlaying(false);
      setCurrentTimeSec(range.transitionBannerEndSec + 0.05);
    }
  };

  return (
    <div className="mx-auto max-w-[1560px] px-3 pt-4 pb-10 sm:px-6 sm:pt-5 sm:pb-12">
      <main className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)] shadow-[var(--kc-shadow-card)]">
        {/* Top Project Bar */}
        <div className="flex flex-col gap-2.5 border-b border-[var(--kc-border)] bg-[var(--kc-surface)] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:flex-1 sm:gap-3">
            <input
              type="text"
              value={project.title}
              onChange={(e) => updateProject({ title: e.target.value })}
              aria-label="Project title"
              className="font-display w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-base tracking-[-0.02em] text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-border)] focus:border-[var(--kc-accent-border)] focus:bg-[var(--kc-input)] focus:outline-none sm:max-w-[260px]"
            />

            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--kc-ok-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Saved locally
            </span>

            {!project.background.customVideoUrl && (
              <>
                <button
                  type="button"
                  onClick={() => quickBgInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-warn-text)] transition-opacity hover:opacity-90"
                  title="Reminder: Upload your 9:16 gameplay or parkour background clip"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Add background clip
                </button>
                <input
                  ref={quickBgInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setCustomVideoFile(file);
                      updateBackground({ videoStartOffsetSec: 0 });
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </>
            )}

            <span className="hidden font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums md:inline">
              {project.threads.length} {project.threads.length === 1 ? 'chat' : 'chats'} · {totalMessages} messages ·{' '}
              {timeline.totalDurationSec.toFixed(1)}s
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Reset studio back to the default starter story?')) {
                  resetProject();
                }
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--kc-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)] sm:flex-none"
            >
              <Download className="h-3.5 w-3.5" />
              Export {(project.exportResolution ?? '1080p').toUpperCase()}
            </button>
          </div>
        </div>

        {/* Mobile Workspace Switcher (< 1024px) */}
        <div
          role="tablist"
          aria-label="Mobile editor workspace switcher"
          className="grid grid-cols-3 border-b border-[var(--kc-border)] bg-[var(--kc-surface-2)] lg:hidden"
        >
          {(
            [
              { id: 'chat', label: 'Chat', icon: MessageSquareText },
              { id: 'controls', label: 'Controls', icon: SlidersHorizontal },
              { id: 'preview', label: 'Preview', icon: Eye },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mobilePane === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobilePane(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 border-r border-[var(--kc-border)] py-3 text-xs font-semibold last:border-r-0 ${
                  active
                    ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Main Workspace: Left Fixed Controls Rail | Wide Open Twin-Pillar Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Left Controls Rail */}
          <div
            className={`${
              mobilePane === 'controls' ? 'block' : 'hidden'
            } lg:block lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto lg:border-r lg:border-[var(--kc-border)]`}
          >
            <StudioControlsRail onOpenExport={() => setExportOpen(true)} />
          </div>

          {/* Right Open Twin-Pillar Stage */}
          <div
            className={`${
              mobilePane === 'controls' ? 'hidden' : 'flex'
            } flex-col bg-[var(--kc-bg-elevated)] lg:flex lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto`}
          >
            {/* Stage Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kc-border)] bg-[var(--kc-surface)] px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {/* Creem-style Segmented Toggle: Chat | Paste script */}
                <div className="inline-flex rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCenterMode('chat')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      centerMode === 'chat'
                        ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterMode('script')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      centerMode === 'script'
                        ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                    }`}
                  >
                    Paste script
                  </button>
                </div>

                {/* Chat Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {project.threads.map((t, idx) => {
                    const active = t.id === activeThread.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectThread(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] text-[var(--kc-ink)]'
                            : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-body)] hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)]'
                        }`}
                      >
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ backgroundColor: t.avatarColor }}
                        >
                          {t.avatarInitial}
                        </span>
                        <span className="max-w-[95px] truncate">
                          Chat {idx + 1}: {t.contactName}
                        </span>
                      </button>
                    );
                  })}
                  {project.threads.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addThread(`Friend ${project.threads.length + 1}`, 'LATER THAT DAY')}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--kc-border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--kc-body)] transition-colors hover:border-[var(--kc-accent-border)] hover:text-[var(--kc-ink)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add chat
                    </button>
                  )}
                </div>
              </div>

              {/* Speaker Legend */}
              <div className="hidden items-center gap-2 text-xs xl:flex">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1 font-medium text-[var(--kc-ink)]">
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: activeThread.avatarColor }}
                  >
                    {activeThread.avatarInitial}
                  </span>
                  <span className="max-w-[90px] truncate">{activeThread.contactName}</span>
                  <span className="text-[11px] text-[var(--kc-muted)]">Left</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1 font-medium text-[var(--kc-ink)]">
                  {project.selfAvatarUrl ? (
                    <img src={project.selfAvatarUrl} alt="Me" className="h-4 w-4 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--kc-accent)] text-[11px] font-bold text-[var(--kc-accent-fg)]">
                      M
                    </span>
                  )}
                  <span>Me</span>
                  <span className="text-[11px] text-[var(--kc-muted)]">Right</span>
                </span>
              </div>
            </div>

            {/* Open Twin-Pillar Stage */}
            <div className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
              <div className="mx-auto grid max-w-[960px] grid-cols-1 items-start justify-items-center gap-8 lg:grid-cols-2 lg:gap-10">
                <div
                  className={`${
                    mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
                  } w-full justify-center`}
                >
                  <InteractiveChatEditor mode={centerMode} onModeChange={setCenterMode} />
                </div>

                <div
                  className={`${
                    mobilePane === 'chat' ? 'hidden lg:flex' : 'flex'
                  } w-full justify-center lg:sticky lg:top-6`}
                >
                  <LivePreviewCanvas onOpenExport={() => setExportOpen(true)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} onGoToPricing={onGoToPricing} />
    </div>
  );
}
