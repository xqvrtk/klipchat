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
    const firstEv = timeline.events.find((ev) => ev.threadId === threadId);
    const range = timeline.threadRanges.find((r) => r.threadId === threadId);
    if (firstEv) {
      setIsPlaying(false);
      setCurrentTimeSec(firstEv.appearSec + 0.05);
    } else if (range) {
      setIsPlaying(false);
      setCurrentTimeSec(range.startSec + 0.05);
    }
  };

  return (
    <div className="mx-auto max-w-[1560px] px-2.5 pt-3 pb-24 sm:px-6 sm:pt-4 lg:pb-6">
      <main className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)] shadow-[var(--kc-shadow-card)]">
        {/* Top Project Bar — compact 1-row bar on mobile, full bar on desktop */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--kc-border)] bg-[var(--kc-surface)] px-3 py-2.5 sm:flex-wrap sm:gap-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-wrap sm:gap-3">
            <input
              type="text"
              value={project.title}
              onChange={(e) => updateProject({ title: e.target.value })}
              aria-label="Project title"
              className="font-display min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-base tracking-[-0.02em] text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-border)] focus:border-[var(--kc-accent-border)] focus:bg-[var(--kc-input)] focus:outline-none sm:max-w-[260px]"
            />

            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--kc-ok-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="hidden sm:inline">Saved locally</span>
              <span className="sm:hidden">Saved</span>
            </span>

            {!project.background.customVideoUrl && (
              <>
                <button
                  type="button"
                  onClick={() => quickBgInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-warn-text)] transition-opacity hover:opacity-90"
                  title="Reminder: Upload your 9:16 gameplay or parkour background clip"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="hidden sm:inline">Add background clip</span>
                  <span className="sm:hidden">Add clip</span>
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
              aria-label="Reset studio to default story"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 text-xs font-semibold text-[var(--kc-body)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-ink)] sm:h-auto sm:px-3.5 sm:py-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="kc-btn-primary hidden items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--kc-accent)] px-4.5 py-1.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)] lg:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              Export {(project.exportResolution ?? '1080p').toUpperCase()}
            </button>
          </div>
        </div>

        {/* Main Workspace: Left Fixed Controls Rail | Wide Open Twin-Pillar Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Left Controls Rail */}
          <div
            className={`${
              mobilePane === 'controls' ? 'block' : 'hidden'
            } lg:block lg:max-h-[calc(100vh-132px)] lg:overflow-y-auto lg:border-r lg:border-[var(--kc-border)]`}
          >
            <StudioControlsRail onOpenExport={() => setExportOpen(true)} />
          </div>

          {/* Right Open Twin-Pillar Stage */}
          <div
            className={`${
              mobilePane === 'controls' ? 'hidden' : 'flex'
            } flex-col bg-[var(--kc-bg-elevated)] lg:flex lg:max-h-[calc(100vh-132px)] lg:overflow-y-auto`}
          >
            {/* Stage Toolbar — single swipeable pill row on mobile, wrapped bar on desktop */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--kc-border)] bg-[var(--kc-surface)] px-3 py-2 sm:px-6 sm:py-2.5">
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto lg:flex-wrap lg:overflow-visible">
                {/* Creem-style Segmented Toggle: Chat | Paste script */}
                <div className="inline-flex shrink-0 rounded-full border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCenterMode('chat')}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors lg:py-1 ${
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
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors lg:py-1 ${
                      centerMode === 'script'
                        ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                    }`}
                  >
                    Paste script
                  </button>
                </div>

                {/* Chat Tabs */}
                <div className="flex shrink-0 items-center gap-1.5 lg:flex-wrap">
                  {project.threads.map((t, idx) => {
                    const active = t.id === activeThread.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectThread(t.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors lg:py-1 ${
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
                        <span className="max-w-[148px] truncate">
                          Chat {idx + 1}: {t.contactName}
                        </span>
                      </button>
                    );
                  })}
                  {project.threads.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addThread(`Friend ${project.threads.length + 1}`)}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-[var(--kc-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--kc-body)] transition-colors hover:border-[var(--kc-accent-border)] hover:text-[var(--kc-ink)] lg:py-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add chat
                    </button>
                  )}
                </div>
              </div>

              {/* Speaker Legend */}
              <div className="hidden items-center gap-2 text-xs xl:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 font-medium text-[var(--kc-ink)]">
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: activeThread.avatarColor }}
                  >
                    {activeThread.avatarInitial}
                  </span>
                  <span className="max-w-[90px] truncate">{activeThread.contactName}</span>
                  <span className="text-[11px] text-[var(--kc-muted)]">Left</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 font-medium text-[var(--kc-ink)]">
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
            <div className="flex-1 px-3 py-4 sm:px-6 sm:py-5">
              <div className="mx-auto grid max-w-[960px] grid-cols-1 items-start justify-items-center gap-6 lg:grid-cols-2 lg:gap-8">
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
                  } w-full justify-center lg:sticky lg:top-5`}
                >
                  <LivePreviewCanvas />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Thumb-Zone Mobile Bottom Dock (< 1024px) */}
      <nav
        aria-label="Mobile studio controls"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--kc-border-strong)] bg-[var(--kc-surface)]/95 px-2.5 pt-2 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 items-center gap-1.5">
          {(
            [
              { id: 'chat', label: 'Chat', icon: MessageSquareText },
              { id: 'controls', label: 'Style', icon: SlidersHorizontal },
              { id: 'preview', label: 'Preview', icon: Eye },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mobilePane === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobilePane(tab.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--kc-accent-soft)] text-[var(--kc-accent-text)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="kc-btn-primary flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full bg-[var(--kc-accent)] px-2 py-1.5 text-[11px] font-semibold text-[var(--kc-accent-fg)]"
          >
            <Download className="h-4 w-4" />
            <span>Export</span>
          </button>
        </div>
      </nav>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} onGoToPricing={onGoToPricing} />
    </div>
  );
}
