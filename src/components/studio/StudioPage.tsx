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
    <div className="mx-auto max-w-[1580px] px-3 pb-10 sm:px-6 sm:pb-14">
      <main className="kc-sheet overflow-hidden border-x-2 border-b-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[-1px_0_0_rgba(255,255,255,0.22),1px_0_0_rgba(255,255,255,0.22),0_1px_0_rgba(255,255,255,0.26),0_28px_80px_rgba(0,0,0,0.65)]">
        {/* Top Production Project Strip */}
        <div className="flex flex-col gap-2.5 border-b-2 border-[#111214] bg-[#F4F2EC] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-7">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:flex-1 sm:gap-3">
            <input
              type="text"
              value={project.title}
              onChange={(e) => updateProject({ title: e.target.value })}
              aria-label="Project title"
              className="font-display w-full rounded border-2 border-transparent bg-transparent px-1.5 py-0.5 text-lg tracking-[-0.02em] text-[#111214] uppercase transition-colors hover:border-[#111214]/25 focus:border-[#0060CC] focus:bg-white sm:max-w-[260px]"
            />

            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#111214]/25 bg-[#ECE9E0] px-2 py-1 text-[11px] font-semibold text-[#484A52]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Saved in browser
            </span>

            {!project.background.customVideoUrl && (
              <>
                <button
                  type="button"
                  onClick={() => quickBgInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--kc-warn-text)] transition-opacity hover:opacity-90"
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

            <span className="hidden font-mono-tech text-[11px] font-semibold text-[#5A5C64] tabular-nums md:inline">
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
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border-2 border-[#111214]/35 bg-[#ECE9E0] px-3 py-1.5 text-xs font-bold text-[#111214] transition-colors hover:border-[#111214] hover:bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded border-2 border-[#111214] bg-[#0060CC] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3] sm:flex-none"
            >
              <Download className="h-3.5 w-3.5" />
              Export {(project.exportResolution ?? '1080p').toUpperCase()} MP4
            </button>
          </div>
        </div>

        {/* Mobile Workspace Switcher (< 1024px) */}
        <div
          role="tablist"
          aria-label="Mobile editor workspace switcher"
          className="grid grid-cols-3 border-b-2 border-[#111214] bg-[#ECE9E0] lg:hidden"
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
                className={`inline-flex items-center justify-center gap-1.5 border-r border-[#111214]/20 py-3 text-xs font-bold last:border-r-0 ${
                  active ? 'bg-[#0060CC] text-white' : 'text-[#111214] hover:bg-white/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Main Workspace: Left Fixed Sidebar | Wide Open Twin-Pillar Stage (Exact Image 2 Layout in Clapper Call Sheet Style) */}
        <div className="grid grid-cols-1 lg:grid-cols-[296px_minmax(0,1fr)]">
          {/* Left Controls Rail */}
          <div
            className={`${
              mobilePane === 'controls' ? 'block' : 'hidden'
            } lg:block lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto lg:border-r-2 lg:border-[#111214]`}
          >
            <StudioControlsRail onOpenExport={() => setExportOpen(true)} />
          </div>

          {/* Right Open Twin-Pillar Stage (Top Mode/Thread Bar + Side-by-Side Tall Chat & 9:16 Live Preview) */}
          <div
            className={`${
              mobilePane === 'controls' ? 'hidden' : 'flex'
            } flex-col bg-[#ECE9E0] lg:flex lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto`}
          >
            {/* Stage Toolbar: Chat / Paste script + Multi-Chat Tabs + Speaker Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111214] bg-[#F4F2EC] px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {/* Compact Chat | Paste script toggle */}
                <div className="inline-flex rounded border-2 border-[#111214] bg-[#ECE9E0] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCenterMode('chat')}
                    className={`rounded-sm px-3 py-1 text-xs font-bold transition-colors ${
                      centerMode === 'chat' ? 'bg-[#0060CC] text-white' : 'text-[#111214] hover:bg-white/70'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterMode('script')}
                    className={`rounded-sm px-3 py-1 text-xs font-bold transition-colors ${
                      centerMode === 'script' ? 'bg-[#0060CC] text-white' : 'text-[#111214] hover:bg-white/70'
                    }`}
                  >
                    Paste script
                  </button>
                </div>

                {/* Chat 1 / Chat 2 / + Add chat */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {project.threads.map((t, idx) => {
                    const active = t.id === activeThread.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectThread(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                            : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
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
                      className="inline-flex items-center gap-1 rounded border-2 border-dashed border-[#111214]/45 px-2 py-1 text-xs font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add chat
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Speaker Legend */}
              <div className="hidden items-center gap-2 text-xs xl:flex">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#111214]/25 bg-[#ECE9E0] px-2.5 py-1 font-semibold text-[#111214]">
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: activeThread.avatarColor }}
                  >
                    {activeThread.avatarInitial}
                  </span>
                  <span className="max-w-[90px] truncate">{activeThread.contactName}</span>
                  <span className="text-[11px] text-[#5A5C64]">Left</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded border border-[#111214]/25 bg-[#ECE9E0] px-2.5 py-1 font-semibold text-[#111214]">
                  {project.selfAvatarUrl ? (
                    <img
                      src={project.selfAvatarUrl}
                      alt="Me"
                      className="h-4 w-4 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0060CC] text-[11px] font-bold text-white">
                      M
                    </span>
                  )}
                  <span>Me</span>
                  <span className="text-[11px] text-[#5A5C64]">Right</span>
                </span>
              </div>
            </div>

            {/* Open Twin-Pillar Stage: Equal-Height Interactive Chat Pillar (Left) + 9:16 Live Preview Pillar (Right) */}
            <div className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
              <div className="mx-auto grid max-w-[960px] grid-cols-1 items-start justify-items-center gap-8 lg:grid-cols-2 lg:gap-10">
                {/* Left Pillar: Tall Click-to-Edit Interactive Chat (or Paste Script) */}
                <div
                  className={`${
                    mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
                  } w-full justify-center`}
                >
                  <InteractiveChatEditor mode={centerMode} onModeChange={setCenterMode} />
                </div>

                {/* Right Pillar: Matching Tall 9:16 Live Preview Canvas directly beside it */}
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
