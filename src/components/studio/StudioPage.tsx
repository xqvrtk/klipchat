import {
  AlertTriangle,
  BookOpen,
  Check,
  Download,
  Eye,
  MessageSquareText,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import { ExportModal } from './ExportModal';
import { type CenterEditorMode, InteractiveChatEditor } from './InteractiveChatEditor';
import { LivePreviewCanvas } from './LivePreviewCanvas';
import { StudioControlsRail } from './StudioControlsRail';

const TUTORIAL_DISMISSED_KEY = 'klipchat_studio_tutorial_done_v1';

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
    isPlaying,
    setIsPlaying,
    addThread,
    addMessage,
    updateProject,
    updateBackground,
    setCustomVideoFile,
    resetProject,
  } = useStudio();

  const [exportOpen, setExportOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('chat');
  const [centerMode, setCenterMode] = useState<CenterEditorMode>('chat');
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(TUTORIAL_DISMISSED_KEY);
    } catch {
      return false;
    }
  });
  const [customizedStepDone, setCustomizedStepDone] = useState(false);
  const [previewedStepDone, setPreviewedStepDone] = useState(false);
  const quickBgInputRef = useRef<HTMLInputElement | null>(null);

  const totalMessages = project.threads.reduce((acc, t) => acc + t.messages.length, 0);
  const step1Done = totalMessages > 0;
  const step2Done = customizedStepDone || project.theme !== 'imessage' || project.threads.length > 1;
  const step3Done = previewedStepDone;
  const allStepsDone = step1Done && step2Done && step3Done;

  useEffect(() => {
    if (isPlaying && totalMessages > 0) {
      setPreviewedStepDone(true);
    }
  }, [isPlaying, totalMessages]);

  const dismissTutorial = () => {
    setTutorialOpen(false);
    try {
      localStorage.setItem(TUTORIAL_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const startTutorial = () => {
    setTutorialOpen(true);
    setCenterMode('chat');
  };

  const insertDemoHookLines = () => {
    addMessage('sender', "Wait... did you just hear that outside?");
    addMessage('receiver', "NO WHY WHAT HAPPENED?? 😱");
    setCenterMode('chat');
  };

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
      <main className="overflow-hidden rounded-2xl border border-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)] shadow-[var(--kc-shadow-card),inset_0_1px_0_rgba(255,255,255,0.05)]">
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
            {!tutorialOpen && (
              <button
                type="button"
                onClick={startTutorial}
                aria-label="Open interactive 3-step studio guide"
                className="kc-btn-secondary hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--kc-body)] hover:text-[var(--kc-ink)] sm:inline-flex"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                Guide
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Clear studio and start a fresh empty project?')) {
                  resetProject();
                }
              }}
              aria-label="Reset studio to empty project"
              className="kc-btn-secondary inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 text-xs font-semibold text-[var(--kc-body)] hover:text-[var(--kc-ink)] sm:h-auto sm:px-3.5 sm:py-1.5"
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

            {/* Interactive 3-Step Walkthrough Strip */}
            {tutorialOpen && (
              <div className="border-b border-[var(--kc-border)] bg-[var(--kc-surface-2)]/85 px-3 py-3 sm:px-6">
                <div className="mx-auto flex max-w-[960px] flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kc-ink)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                      {allStepsDone
                        ? 'You are ready to export your first Short!'
                        : 'Interactive Studio Guide — complete 3 quick steps'}
                    </span>
                    <button
                      type="button"
                      onClick={dismissTutorial}
                      aria-label="Dismiss studio guide"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--kc-body)] hover:text-[var(--kc-ink)]"
                    >
                      <X className="h-3 w-3" />
                      {allStepsDone ? 'Finish' : 'Dismiss'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {/* Step 1 */}
                    <div
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        step1Done
                          ? 'border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)]'
                          : 'border-[var(--kc-accent-border)] bg-[var(--kc-surface)]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tech text-[11px] font-bold ${
                            step1Done
                              ? 'bg-[var(--kc-ok-text)] text-[#0B0B0E]'
                              : 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                          }`}
                        >
                          {step1Done ? <Check className="h-3 w-3 stroke-[3]" /> : '1'}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-[var(--kc-ink)]">Add your first line</span>
                          <span className="block truncate text-[11px] text-[var(--kc-muted)]">
                            Type below or paste a script
                          </span>
                        </div>
                      </div>
                      {!step1Done && (
                        <button
                          type="button"
                          onClick={insertDemoHookLines}
                          className="shrink-0 rounded-full bg-[var(--kc-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                        >
                          Try 2 lines
                        </button>
                      )}
                    </div>

                    {/* Step 2 */}
                    <div
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        step2Done
                          ? 'border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)]'
                          : step1Done
                            ? 'border-[var(--kc-accent-border)] bg-[var(--kc-surface)]'
                            : 'border-[var(--kc-border)] bg-[var(--kc-surface)]/60 opacity-75'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tech text-[11px] font-bold ${
                            step2Done
                              ? 'bg-[var(--kc-ok-text)] text-[#0B0B0E]'
                              : step1Done
                                ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                                : 'bg-[var(--kc-surface-3)] text-[var(--kc-muted)]'
                          }`}
                        >
                          {step2Done ? <Check className="h-3 w-3 stroke-[3]" /> : '2'}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-[var(--kc-ink)]">Click a bubble or voice</span>
                          <span className="block truncate text-[11px] text-[var(--kc-muted)]">
                            Edit voice, mood, or Vine Boom
                          </span>
                        </div>
                      </div>
                      {step1Done && !step2Done && (
                        <button
                          type="button"
                          onClick={() => setCustomizedStepDone(true)}
                          className="shrink-0 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]"
                        >
                          Got it
                        </button>
                      )}
                    </div>

                    {/* Step 3 */}
                    <div
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        step3Done
                          ? 'border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)]'
                          : step1Done && step2Done
                            ? 'border-[var(--kc-accent-border)] bg-[var(--kc-surface)]'
                            : 'border-[var(--kc-border)] bg-[var(--kc-surface)]/60 opacity-75'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tech text-[11px] font-bold ${
                            step3Done
                              ? 'bg-[var(--kc-ok-text)] text-[#0B0B0E]'
                              : step1Done && step2Done
                                ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                                : 'bg-[var(--kc-surface-3)] text-[var(--kc-muted)]'
                          }`}
                        >
                          {step3Done ? <Check className="h-3 w-3 stroke-[3]" /> : '3'}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-[var(--kc-ink)]">Preview & Export 9:16</span>
                          <span className="block truncate text-[11px] text-[var(--kc-muted)]">
                            Hear Eleven v3 + export clean
                          </span>
                        </div>
                      </div>
                      {step1Done && !step3Done && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobilePane('preview');
                            setCurrentTimeSec(0);
                            setIsPlaying(true);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--kc-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                        >
                          <Play className="h-2.5 w-2.5 fill-current" />
                          Play
                        </button>
                      )}
                      {allStepsDone && (
                        <button
                          type="button"
                          onClick={() => {
                            dismissTutorial();
                            setExportOpen(true);
                          }}
                          className="shrink-0 rounded-full bg-[var(--kc-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                        >
                          Export
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Open Twin-Pillar Stage */}
            <div className="flex-1 px-3 py-4 sm:px-6 sm:py-5">
              <div className="mx-auto grid max-w-[960px] grid-cols-1 items-start justify-items-center gap-6 lg:grid-cols-2 lg:gap-8">
                <div
                  className={`${
                    mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
                  } w-full justify-center`}
                >
                  <InteractiveChatEditor
                    mode={centerMode}
                    onModeChange={setCenterMode}
                    onStartTutorial={startTutorial}
                    onBubbleSelected={() => setCustomizedStepDone(true)}
                  />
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
