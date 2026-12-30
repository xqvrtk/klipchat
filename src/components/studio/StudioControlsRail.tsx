import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  Loader2,
  Mic,
  Moon,
  Music,
  Play,
  Plus,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import {
  CURATED_VOICES,
  type CuratedVoice,
  DEFAULT_CUSTOM_THEME,
  MUSIC_TRACKS,
  PARKOUR_CLIPS,
  SFX_PACKS,
  THEME_META,
  VIRAL_SFX_STINGERS,
  VOICE_MODELS,
} from '../../data/presets';
import { previewBuiltInVoice, previewSfx } from '../../lib/audioEngine';
import {
  getLastTtsError,
  getLoadedUserVoices,
  getUserElevenLabsApiKey,
  loadElevenLabsAccountVoices,
  prefetchProjectVoices,
  setUserElevenLabsApiKey,
} from '../../lib/ttsCache';
import type {
  ChatTheme,
  ElevenLabsModelId,
  PacePreset,
  SfxPackId,
  TypingMode,
  VoiceStylePreset,
} from '../../types/klipchat';

const VOICE_STYLE_OPTIONS: Array<{ id: VoiceStylePreset; label: string; note: string }> = [
  { id: 'dramatic', label: 'Dramatic', note: 'Punchy, expressive viral Shorts delivery (recommended).' },
  { id: 'natural', label: 'Natural', note: 'Balanced conversational cadence for dialogue.' },
  { id: 'calm', label: 'Calm', note: 'Steady, smooth storytelling without big spikes.' },
];

const THEMES: ChatTheme[] = ['imessage', 'whatsapp', 'instagram', 'snapchat', 'custom'];
const AVATAR_COLORS = ['#7A7A80', '#0060CC', '#6B4EFF', '#059669', '#D97706', '#E11D48'];

const PACE_OPTIONS: Array<{ id: PacePreset; label: string; note: string }> = [
  {
    id: 'normal',
    label: 'Normal',
    note: 'Natural conversational pacing between lines. Voices still play to the end.',
  },
  {
    id: 'fast',
    label: 'Fast',
    note: 'Tighter pauses between bubbles for snappy Shorts. Voices still play to the end.',
  },
  {
    id: 'very-fast',
    label: 'Very fast',
    note: 'Every wait is 2 times shorter, for Shorts that move quickly. Voices still play to the end.',
  },
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface StudioControlsRailProps {
  onOpenExport: () => void;
}

type SectionKey = 'characters' | 'messenger' | 'timing' | 'background' | 'export' | 'audio';

export function StudioControlsRail({ onOpenExport }: StudioControlsRailProps) {
  const {
    project,
    timeline,
    activeThread,
    setActiveThreadId,
    addThread,
    updateThread,
    deleteThread,
    updateProject,
    registerImageUrl,
    setTheme,
    setAppearance,
    setOverlayLayout,
    updateCustomTheme,
    setExportResolution,
    setExportFps,
    setMeasuredDurations,
    updateTiming,
    updateAudio,
    setCustomMusicFile,
    updateBackground,
    setCustomVideoFile,
    videoElRef,
  } = useStudio();

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    characters: true,
    messenger: true,
    timing: true,
    background: true,
    export: true,
    audio: true,
  });

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const selfAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => getUserElevenLabsApiKey());
  const [showApiKey, setShowApiKey] = useState(false);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [userVoices, setUserVoices] = useState<CuratedVoice[]>(() => getLoadedUserVoices());
  const [voiceKeyNote, setVoiceKeyNote] = useState<string | null>(null);
  const [testingRole, setTestingRole] = useState<'sender' | 'receiver' | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [generatingLines, setGeneratingLines] = useState(false);
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null);
  const [genStatusNote, setGenStatusNote] = useState<string | null>(null);

  const { background, audio, timing } = project;
  const customColors = project.customTheme ?? DEFAULT_CUSTOM_THEME;
  const exportRes = project.exportResolution ?? '1080p';
  const exportFps = project.exportFps ?? 60;
  const totalMessages = project.threads.reduce((acc, t) => acc + t.messages.length, 0);
  const totalVoiceLines = timeline.events.filter((ev) => ev.message.text.trim().length > 0).length;
  const activePaceMeta = PACE_OPTIONS.find((p) => p.id === (timing.pace ?? 'normal')) ?? PACE_OPTIONS[0];
  const activeStyleMeta =
    VOICE_STYLE_OPTIONS.find((s) => s.id === (audio.voiceStyle ?? 'dramatic')) ?? VOICE_STYLE_OPTIONS[0];
  const hasApiKey = apiKeyInput.trim().length > 0;

  useEffect(() => {
    const vid = videoElRef.current;
    if (!vid || !background.customVideoUrl) {
      setVideoDurationSec(0);
      return;
    }
    const sync = () => {
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        setVideoDurationSec(vid.duration);
      }
    };
    sync();
    vid.addEventListener('loadedmetadata', sync);
    return () => vid.removeEventListener('loadedmetadata', sync);
  }, [background.customVideoUrl, videoElRef]);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        registerImageUrl(reader.result);
        updateThread(activeThread.id, { avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelfAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProject({ selfAvatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomVideoFile(file);
    updateBackground({ videoStartOffsetSec: 0 });
    e.target.value = '';
  };

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await setCustomMusicFile(file);
    e.target.value = '';
  };

  const maxStartOffset = Math.max(
    0,
    Math.floor(videoDurationSec - Math.min(videoDurationSec * 0.5, timeline.totalDurationSec)),
  );

  const randomizeStart = () => {
    if (maxStartOffset <= 1) return;
    updateBackground({ videoStartOffsetSec: Math.floor(Math.random() * maxStartOffset) });
  };

  const handleApiKeyChange = (val: string) => {
    setApiKeyInput(val);
    setUserElevenLabsApiKey(val);
    setPreviewError(null);
    setVoiceKeyNote(null);
  };

  const handleLoadVoices = async () => {
    if (loadingVoices) return;
    setLoadingVoices(true);
    setPreviewError(null);
    setVoiceKeyNote(null);
    try {
      const res = await loadElevenLabsAccountVoices(apiKeyInput);
      if (!res.ok) {
        setPreviewError(res.error || 'Could not load voices from ElevenLabs.');
      } else {
        if (res.voices.length > 0) setUserVoices(res.voices);
        setVoiceKeyNote(res.note);
      }
    } finally {
      setLoadingVoices(false);
    }
  };

  const handlePreviewVoice = async (role: 'sender' | 'receiver') => {
    if (!apiKeyInput.trim()) {
      setPreviewError('Paste your ElevenLabs API key above to preview or generate AI voices.');
      return;
    }
    setTestingRole(role);
    setPreviewError(null);
    const voiceId =
      role === 'sender' ? audio.senderVoice : activeThread.voiceId || audio.receiverVoice;
    const sample =
      role === 'sender'
        ? "ARE YOU CRAZY!? It's 2 PM and it's VERY hot outside!"
        : 'Relax, I literally left him there for ten minutes, nothing crazy.';
    try {
      const ok = await previewBuiltInVoice(
        voiceId,
        sample,
        audio.voiceRate,
        audio.voiceVolume,
        audio.voiceModel || 'eleven_v3',
        audio.voiceStyle || 'dramatic',
      );
      if (!ok) {
        setPreviewError(getLastTtsError() || 'Voice preview failed — check your ElevenLabs API key or quota.');
      }
    } finally {
      setTestingRole(null);
    }
  };

  const applyViralVoicePreset = () => {
    updateAudio({
      voiceModel: 'eleven_v3',
      voiceStyle: 'dramatic',
      senderVoice: 'adam',
      receiverVoice: 'jessica',
      voiceRate: 1.0,
    });
    updateThread(activeThread.id, { voiceId: 'jessica' });
    setPreviewError(null);
    setGenStatusNote('Loaded Adam + Jessica (Eleven v3 · Expressive Shouting).');
  };

  const handleGenerateAllLines = async () => {
    if (generatingLines || totalVoiceLines === 0) return;
    if (!apiKeyInput.trim()) {
      setPreviewError('Paste your ElevenLabs API key above before generating lines.');
      return;
    }
    setGeneratingLines(true);
    setPreviewError(null);
    setGenStatusNote(null);
    setGenProgress({ done: 0, total: totalVoiceLines });
    try {
      const result = await prefetchProjectVoices(project, timeline, undefined, (done, total) => {
        setGenProgress({ done, total });
      });
      if (result.buffers.size === 0) {
        setPreviewError(getLastTtsError() || 'Could not generate lines — check your ElevenLabs API key or quota.');
      } else {
        setMeasuredDurations(result.durations);
        setGenStatusNote(`Cached ${result.buffers.size} of ${totalVoiceLines} lines.`);
      }
    } catch {
      setPreviewError('Voice generation failed — check your ElevenLabs API key.');
    } finally {
      setGeneratingLines(false);
    }
  };

  const activeContactVoice = activeThread.voiceId || audio.receiverVoice;

  return (
    <aside className="divide-y-2 divide-[#111214] bg-[#F4F2EC] text-[#111214]">
      {/* 1. CHARACTERS */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('characters')}
          aria-expanded={openSections.characters}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Characters
            </span>
            <span className="block text-[11px] text-[#5A5C64]">Names, photos & up to 4 people</span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.characters ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.characters && (
          <div className="space-y-3 border-t border-[#111214]/15 px-4 py-3.5">
            {/* Active contact selector chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {project.threads.map((t, idx) => {
                const active = t.id === activeThread.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-[#111214] bg-[#0060CC] text-white'
                        : 'border-[#111214]/35 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                    }`}
                  >
                    <span className="font-mono-tech text-[11px] opacity-85">{idx + 1}</span>
                    <span className="max-w-[82px] truncate">{t.contactName}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="rail-contact-name" className="block text-[11px] font-semibold text-[#484A52]">
                Contact name (Left side, in header)
              </label>
              <input
                id="rail-contact-name"
                type="text"
                value={activeThread.contactName}
                onChange={(e) => updateThread(activeThread.id, { contactName: e.target.value })}
                className="mt-1 w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
              />
            </div>

            <div>
              <label htmlFor="rail-scene-cut" className="block text-[11px] font-semibold text-[#484A52]">
                Scene cut banner (optional)
              </label>
              <input
                id="rail-scene-cut"
                type="text"
                value={activeThread.transitionLabel ?? ''}
                onChange={(e) =>
                  updateThread(activeThread.id, { transitionLabel: e.target.value || undefined })
                }
                placeholder="e.g. THE NEXT DAY"
                className="mt-1 w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs text-[#111214] placeholder-[#5A5C64]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Set avatar color ${c}`}
                    onClick={() => updateThread(activeThread.id, { avatarColor: c, avatarUrl: undefined })}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      activeThread.avatarColor === c && !activeThread.avatarUrl
                        ? 'scale-110 border-[#111214]'
                        : 'border-black/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded border border-[#111214]/40 bg-[#ECE9E0] px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
                >
                  <Upload className="h-3 w-3" />
                  Upload photo
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                {project.threads.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteThread(activeThread.id)}
                    aria-label="Remove current person chat"
                    className="rounded border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] p-1 text-[var(--kc-err-text)] transition-opacity hover:opacity-85"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Add a person (up to 4 besides you) */}
            <div className="border-t border-[#111214]/15 pt-2.5">
              <button
                type="button"
                disabled={project.threads.length >= 4}
                onClick={() => addThread(`Friend ${project.threads.length + 1}`, 'LATER THAT DAY')}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded border-2 border-[#111214] bg-[#ECE9E0] px-3 py-1.5 text-xs font-bold text-[#111214] transition-colors hover:bg-white disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                Add a person ({project.threads.length}/4)
              </button>
              <p className="mt-1 text-[11px] text-[#5A5C64]">
                Up to 4 people besides you, one per chat.
              </p>
            </div>

            {/* You (right side): Me */}
            <div className="rounded border border-[#111214]/25 bg-[#ECE9E0] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {project.selfAvatarUrl ? (
                    <img
                      src={project.selfAvatarUrl}
                      alt="Me"
                      className="h-7 w-7 rounded-full border border-[#111214]/30 object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111214] text-xs font-bold text-[#F4F2EC]">
                      M
                    </span>
                  )}
                  <div>
                    <span className="block text-[11px] font-semibold text-[#5A5C64]">You (right side)</span>
                    <span className="block text-xs font-bold text-[#111214]">Me</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selfAvatarInputRef.current?.click()}
                  className="rounded border border-[#111214]/40 bg-[#F4F2EC] px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
                >
                  Upload photo
                </button>
                <input
                  ref={selfAvatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelfAvatarUpload}
                  className="hidden"
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[#5A5C64]">
                In every messenger you are simply Me. Your photo appears in the editor only.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 2. MESSENGER (iMessage, WhatsApp, Instagram, Snapchat, Custom) */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('messenger')}
          aria-expanded={openSections.messenger}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Messenger
            </span>
            <span className="block text-[11px] text-[#5A5C64]">
              {THEME_META[project.theme].name} · {project.appearance === 'dark' ? 'Dark' : 'Light'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.messenger ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.messenger && (
          <div className="space-y-3 border-t border-[#111214]/15 px-4 py-3.5">
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((t) => {
                const active = project.theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`flex items-center justify-between rounded border-2 px-2.5 py-2 text-xs font-bold transition-colors ${
                      t === 'custom' ? 'col-span-2' : ''
                    } ${
                      active
                        ? 'border-[#111214] bg-[#0060CC] text-white'
                        : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214] hover:bg-white'
                    }`}
                  >
                    <span>{THEME_META[t].shortName}</span>
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/20"
                      style={{
                        backgroundColor: t === 'custom' ? customColors.sentBg : THEME_META[t].accentColor,
                      }}
                    />
                  </button>
                );
              })}
            </div>

            {/* Inline Custom Theme Color Controls when Custom is active */}
            {project.theme === 'custom' && (
              <div className="space-y-2.5 rounded border border-[#111214]/35 bg-[#ECE9E0] p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'sentBg', label: 'Sent bubble' },
                      { key: 'recvBg', label: 'Recv bubble' },
                      { key: 'cardBg', label: 'Chat card' },
                      { key: 'headerBg', label: 'Header bar' },
                      { key: 'sentText', label: 'Sent text' },
                      { key: 'recvText', label: 'Recv text' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between rounded border border-[#111214]/25 bg-white px-2 py-1 text-[11px] font-semibold text-[#111214]"
                    >
                      <span>{item.label}</span>
                      <input
                        type="color"
                        value={customColors[item.key]}
                        onChange={(e) => updateCustomTheme({ [item.key]: e.target.value })}
                        className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-[#484A52]">Bubble radius</span>
                    <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                      {customColors.bubbleRadius}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={36}
                    step={2}
                    value={customColors.bubbleRadius}
                    onChange={(e) => updateCustomTheme({ bubbleRadius: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setAppearance('dark')}
                className={`inline-flex items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-bold transition-colors ${
                  project.appearance === 'dark'
                    ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setAppearance('light')}
                className={`inline-flex items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-bold transition-colors ${
                  project.appearance === 'light'
                    ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setOverlayLayout('floating')}
                className={`rounded border py-1.5 text-xs font-bold transition-colors ${
                  project.overlayLayout === 'floating'
                    ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                Viral Card
              </button>
              <button
                type="button"
                onClick={() => setOverlayLayout('fullscreen')}
                className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-bold transition-colors ${
                  project.overlayLayout === 'fullscreen'
                    ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                Full Screen
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. TIMING (Pace: Normal / Fast / Very fast + Base/Char + Typing) */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('timing')}
          aria-expanded={openSections.timing}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Timing
            </span>
            <span className="font-mono-tech block text-[11px] text-[#5A5C64] tabular-nums">
              {activePaceMeta.label} · {timeline.totalDurationSec.toFixed(1)}s
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.timing ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.timing && (
          <div className="space-y-3 border-t border-[#111214]/15 px-4 py-3.5">
            {/* Pace 3-button toggle */}
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold text-[#484A52]">Pace</span>
              <div className="grid grid-cols-3 gap-1">
                {PACE_OPTIONS.map((p) => {
                  const active = (timing.pace ?? 'normal') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateTiming({ pace: p.id })}
                      className={`rounded border py-1.5 text-[11px] font-bold transition-colors ${
                        active
                          ? 'border-[#111214] bg-[#0060CC] text-white'
                          : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[#5A5C64]">{activePaceMeta.note}</p>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="font-semibold text-[#484A52]">Base time per message</span>
                <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                  {Math.round(timing.baseDelaySec * 1000)} ms
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.8}
                step={0.05}
                value={timing.baseDelaySec}
                onChange={(e) => updateTiming({ baseDelaySec: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="font-semibold text-[#484A52]">Extra time per character</span>
                <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                  {Math.round(timing.secPerChar * 1000)} ms
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.09}
                step={0.005}
                value={timing.secPerChar}
                onChange={(e) => updateTiming({ secPerChar: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-semibold text-[#484A52]">Typing indicator</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'receiver', label: 'Received' },
                    { id: 'both', label: 'Both sides' },
                  ] as Array<{ id: TypingMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateTiming({ typingMode: m.id })}
                    className={`rounded border py-1 text-[11px] font-bold transition-colors ${
                      timing.typingMode === m.id
                        ? 'border-[#111214] bg-[#0060CC] text-white'
                        : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#5A5C64]">
                Any message can override this from its menu.
              </p>
            </div>

            <p className="border-t border-[#111214]/15 pt-2 font-mono-tech text-[11px] font-semibold text-[#484A52] tabular-nums">
              {totalMessages} messages, {timeline.totalDurationSec.toFixed(1)}s
            </p>
          </div>
        )}
      </section>

      {/* 4. BACKGROUND VIDEO (Custom 9:16 Gameplay / Parkour Only — No Looping Presets) */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('background')}
          aria-expanded={openSections.background}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Background
            </span>
            <span className="block text-[11px] text-[#5A5C64]">
              {background.customVideoUrl
                ? background.customVideoName || 'Custom video loaded'
                : 'No background clip yet'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.background ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.background && (
          <div className="space-y-3 border-t border-[#111214]/15 px-4 py-3.5">
            {!background.customVideoUrl && (
              <div className="flex items-start gap-2 rounded border-2 border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-2.5 text-[11px] leading-snug text-[var(--kc-warn-text)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <span className="block font-bold">No background video selected</span>
                  <span className="mt-0.5 block opacity-90">
                    Pick one of your real Minecraft Spiral 3 clips below or upload any 9:16 gameplay MP4.
                  </span>
                </div>
              </div>
            )}

            {/* Real Sliced Minecraft Spiral 3 Parkour Clips */}
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold text-[#484A52]">
                Real Minecraft Parkour (60fps)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PARKOUR_CLIPS.map((clip) => {
                  const active = background.customVideoUrl === clip.videoUrl;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() =>
                        updateBackground({
                          preset: 'custom',
                          customVideoUrl: clip.videoUrl,
                          customVideoName: clip.name,
                          videoStartOffsetSec: 0,
                        })
                      }
                      className={`group overflow-hidden rounded border-2 text-left transition-colors ${
                        active
                          ? 'border-[#0060CC] bg-[#ECE9E0]'
                          : 'border-[#111214]/35 bg-white hover:border-[#111214]'
                      }`}
                    >
                      <div className="relative h-14 w-full overflow-hidden bg-[#111214]">
                        <img
                          src={clip.posterUrl}
                          alt={clip.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        {active && (
                          <span className="absolute top-1 right-1 rounded bg-[#0060CC] px-1.5 py-0.5 font-mono-tech text-[11px] font-bold text-white">
                            ON
                          </span>
                        )}
                      </div>
                      <span className="block truncate px-2 py-1 text-[11px] font-bold text-[#111214]">
                        {clip.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded border border-[#111214]/35 bg-[#ECE9E0] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#111214]">
                  <Film className="h-3.5 w-3.5 text-[#0060CC]" />
                  Custom Gameplay / 1h Parkour
                </span>
                {background.customVideoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      updateBackground({
                        preset: 'none',
                        customVideoUrl: undefined,
                        customVideoName: undefined,
                        videoStartOffsetSec: 0,
                      })
                    }
                    className="text-[11px] font-bold text-[var(--kc-err-text)] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-[#111214]/50 bg-white px-2.5 py-2 text-[11px] font-bold text-[#111214] hover:border-[#0060CC]"
              >
                <Upload className="h-3.5 w-3.5 text-[#0060CC]" />
                <span className="truncate">
                  {background.customVideoName ? background.customVideoName : 'Upload .mp4 / .webm clip'}
                </span>
              </button>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleVideoUpload}
                className="hidden"
              />

              {background.preset === 'custom' && videoDurationSec > 2 && (
                <div className="mt-2.5 space-y-1.5 border-t border-[#111214]/15 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-bold text-[#484A52] tabular-nums">
                      START {formatClock(background.videoStartOffsetSec ?? 0)} / {formatClock(videoDurationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={randomizeStart}
                      className="inline-flex items-center gap-1 rounded border border-[#111214] bg-[#0060CC] px-2 py-0.5 text-[11px] font-bold text-white hover:bg-[#004BA3]"
                    >
                      <Shuffle className="h-3 w-3" />
                      Randomize
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, maxStartOffset)}
                    step={1}
                    value={Math.min(background.videoStartOffsetSec ?? 0, Math.max(1, maxStartOffset))}
                    onChange={(e) => updateBackground({ videoStartOffsetSec: Number(e.target.value) })}
                    aria-label="Background video start timestamp"
                    className="w-full"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-[#484A52]">Dim</span>
                  <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                    {Math.round(background.dimOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.75}
                  step={0.02}
                  value={background.dimOpacity}
                  onChange={(e) => updateBackground({ dimOpacity: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-[#484A52]">Blur</span>
                  <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                    {background.blurPx}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={background.blurPx}
                  onChange={(e) => updateBackground({ blurPx: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 5. EXPORT (4K 60fps | 1080p 60fps toggle right in the rail!) */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('export')}
          aria-expanded={openSections.export}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Export
            </span>
            <span className="font-mono-tech block text-[11px] text-[#5A5C64] uppercase">
              {exportRes === '4k'
                ? '4K · 60 fps'
                : exportRes === '720p'
                  ? '720p · 30 fps'
                  : `1080p · ${exportFps} fps`}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.export ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.export && (
          <div className="space-y-2.5 border-t border-[#111214]/15 px-4 py-3.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setExportResolution('720p');
                  setExportFps(30);
                }}
                className={`font-mono-tech rounded border-2 py-2 text-[11px] font-bold transition-colors ${
                  exportRes === '720p'
                    ? 'border-[#111214] bg-[#0060CC] text-white'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                720p · 30 (Fast)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportResolution('1080p');
                  setExportFps(30);
                }}
                className={`font-mono-tech rounded border-2 py-2 text-[11px] font-bold transition-colors ${
                  exportRes === '1080p' && exportFps === 30
                    ? 'border-[#111214] bg-[#0060CC] text-white'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                1080p · 30
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportResolution('1080p');
                  setExportFps(60);
                }}
                className={`font-mono-tech rounded border-2 py-2 text-[11px] font-bold transition-colors ${
                  exportRes === '1080p' && exportFps === 60
                    ? 'border-[#111214] bg-[#0060CC] text-white'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                1080p · 60
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportResolution('4k');
                  setExportFps(60);
                }}
                className={`font-mono-tech rounded border-2 py-2 text-[11px] font-bold transition-colors ${
                  exportRes === '4k'
                    ? 'border-[#111214] bg-[#0060CC] text-white'
                    : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                }`}
              >
                4K · 60
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#5A5C64]">
              {exportRes === '4k'
                ? 'Vertical 2160 × 3840 at 60 fps. Auto-caps to 1080p on low-RAM laptops so tabs never crash.'
                : exportRes === '720p'
                  ? 'Vertical 720 × 1280 at 30 fps — 4× lighter RAM & fastest render for 4 GB laptops and mobile.'
                  : exportFps === 30
                    ? 'Vertical 1080 × 1920 at 30 fps — 2× faster export with crisp HD quality and zero watermark.'
                    : 'Vertical 1080 × 1920 at 60 fps — buttery smooth offline rendering straight in your browser. Zero watermark.'}
            </p>

            <button
              type="button"
              onClick={onOpenExport}
              className="flex w-full items-center justify-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
            >
              <Download className="h-3.5 w-3.5" />
              Export {exportRes.toUpperCase()} · {exportFps}fps
            </button>
          </div>
        )}
      </section>

      {/* 6. VOICE (BYOK ElevenLabs API Key), MODEL, GENERATE LINES, SFX & MUSIC */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('audio')}
          aria-expanded={openSections.audio}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#ECE9E0]"
        >
          <div>
            <span className="font-display block text-xs tracking-[0.02em] text-[#111214] uppercase">
              Voice & Audio
            </span>
            <span className="block text-[11px] text-[#5A5C64]">
              {hasApiKey ? 'ElevenLabs API key connected' : 'Add your ElevenLabs API key for voices'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#484A52] transition-transform ${openSections.audio ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.audio && (
          <div className="space-y-3 border-t border-[#111214]/15 px-4 py-3.5">
            {/* Read messages aloud toggle */}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111214]">
                <Mic className="h-3.5 w-3.5 text-[#0060CC]" />
                Read messages aloud
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={audio.voicesEnabled}
                onClick={() => updateAudio({ voicesEnabled: !audio.voicesEnabled })}
                className={`relative inline-flex h-5 w-9 items-center rounded-full border border-[#111214] transition-colors ${
                  audio.voicesEnabled ? 'bg-[#0060CC]' : 'bg-[#ECE9E0]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    audio.voicesEnabled ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {audio.voicesEnabled && (
              <div className="space-y-2.5">
                {/* ElevenLabs API Key input + Load voices button (matches reference editor!) */}
                <div className="space-y-1.5 rounded border border-[#111214]/30 bg-[#ECE9E0] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="rail-elevenlabs-key"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#111214]"
                    >
                      <KeyRound className="h-3 w-3 text-[#0060CC]" />
                      ElevenLabs API key
                    </label>
                    <a
                      href="https://elevenlabs.io/app/settings/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0060CC] hover:underline"
                    >
                      Get key
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="relative min-w-0 flex-1">
                      <input
                        id="rail-elevenlabs-key"
                        type={showApiKey ? 'text' : 'password'}
                        value={apiKeyInput}
                        onChange={(e) => handleApiKeyChange(e.target.value)}
                        placeholder="sk_..."
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono-tech w-full rounded border border-[#111214]/40 bg-white py-1.5 pr-7 pl-2 text-xs text-[#111214] placeholder-[#5A5C64]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 p-0.5 text-[#5A5C64] hover:text-[#111214]"
                      >
                        {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={loadingVoices || !hasApiKey}
                      onClick={handleLoadVoices}
                      className="inline-flex shrink-0 items-center gap-1 rounded border-2 border-[#111214] bg-[#F4F2EC] px-2 py-1.5 text-[11px] font-bold text-[#111214] transition-colors hover:bg-white disabled:opacity-45"
                    >
                      {loadingVoices ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Load voices'}
                    </button>
                  </div>

                  <p className="text-[11px] leading-snug text-[#5A5C64]">
                    Kept in this browser only and sent straight to ElevenLabs.
                  </p>

                  {voiceKeyNote && (
                    <p className="rounded border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--kc-ok-text)]">
                      {voiceKeyNote}
                    </p>
                  )}
                </div>

                {!hasApiKey && (
                  <p className="flex items-start gap-1.5 rounded border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kc-warn-text)]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>API key required to generate AI voices (SFX and music still work without one).</span>
                  </p>
                )}

                {/* Quick Reset to Adam + Jessica */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#484A52]">
                    <span
                      className={`h-2 w-2 rounded-full ${hasApiKey ? 'bg-emerald-500' : 'bg-amber-500'}`}
                    />
                    {hasApiKey
                      ? userVoices.length > 0
                        ? `${userVoices.length} account voices ready`
                        : 'Key saved · Premade ready'
                      : 'No API key yet'}
                  </span>
                  <button
                    type="button"
                    onClick={applyViralVoicePreset}
                    className="font-bold text-[#0060CC] hover:underline"
                    title="Reset voices to Eleven v3 Expressive Shouting (Adam + Jessica)"
                  >
                    Use video voices
                  </button>
                </div>

                {/* ElevenLabs Model selector */}
                <div>
                  <label htmlFor="rail-voice-model" className="mb-1 block text-[11px] font-semibold text-[#484A52]">
                    Model
                  </label>
                  <select
                    id="rail-voice-model"
                    value={audio.voiceModel || 'eleven_v3'}
                    onChange={(e) => updateAudio({ voiceModel: e.target.value as ElevenLabsModelId })}
                    className="w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
                  >
                    {VOICE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] leading-snug text-[#5A5C64]">
                    {(audio.voiceModel || 'eleven_v3') === 'eleven_v3'
                      ? 'ALL-CAPS lines & capped words auto-shout with Eleven v3. Click any bubble to force Shout or Whisper.'
                      : 'Switch to Eleven v3 above for true vocal shouting and whispering on ALL-CAPS words.'}
                  </p>
                </div>

                {/* Expressive Delivery Style */}
                <div>
                  <span className="mb-1 block text-[11px] font-semibold text-[#484A52]">Delivery style</span>
                  <div className="grid grid-cols-3 gap-1">
                    {VOICE_STYLE_OPTIONS.map((st) => {
                      const active = (audio.voiceStyle ?? 'dramatic') === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => updateAudio({ voiceStyle: st.id })}
                          className={`rounded border py-1 text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-[#111214] bg-[#0060CC] text-white'
                              : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#5A5C64]">{activeStyleMeta.note}</p>
                </div>

                {/* Per-character contact voice dropdown */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label htmlFor="rail-receiver-voice" className="max-w-[160px] truncate text-[11px] font-semibold text-[#484A52]">
                      {activeThread.contactName} (Left)
                    </label>
                    <button
                      type="button"
                      disabled={testingRole !== null}
                      onClick={() => handlePreviewVoice('receiver')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0060CC] hover:underline disabled:opacity-50"
                    >
                      {testingRole === 'receiver' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 fill-current" />
                      )}
                      Preview
                    </button>
                  </div>
                  <select
                    id="rail-receiver-voice"
                    value={activeContactVoice}
                    onChange={(e) => {
                      updateThread(activeThread.id, { voiceId: e.target.value });
                      updateAudio({ receiverVoice: e.target.value });
                    }}
                    className="w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
                  >
                    {userVoices.length > 0 && (
                      <optgroup label="Your ElevenLabs Voices">
                        {userVoices.map((v) => (
                          <option key={`u-r-${v.id}`} value={v.id}>
                            {v.label} ({v.gender})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Built-in Presets">
                      {CURATED_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} ({v.gender})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {/* Me (Sender) voice dropdown */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label htmlFor="rail-sender-voice" className="text-[11px] font-semibold text-[#484A52]">
                      Me (Right)
                    </label>
                    <button
                      type="button"
                      disabled={testingRole !== null}
                      onClick={() => handlePreviewVoice('sender')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0060CC] hover:underline disabled:opacity-50"
                    >
                      {testingRole === 'sender' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 fill-current" />
                      )}
                      Preview
                    </button>
                  </div>
                  <select
                    id="rail-sender-voice"
                    value={audio.senderVoice}
                    onChange={(e) => updateAudio({ senderVoice: e.target.value })}
                    className="w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
                  >
                    {userVoices.length > 0 && (
                      <optgroup label="Your ElevenLabs Voices">
                        {userVoices.map((v) => (
                          <option key={`u-s-${v.id}`} value={v.id}>
                            {v.label} ({v.gender})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Built-in Presets">
                      {CURATED_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} ({v.gender})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {/* Generate N lines pre-cache button (exact Image 1 workflow!) */}
                <button
                  type="button"
                  disabled={generatingLines || totalVoiceLines === 0 || !hasApiKey}
                  onClick={handleGenerateAllLines}
                  className="flex w-full items-center justify-center gap-1.5 rounded border-2 border-[#111214] bg-[#ECE9E0] px-3 py-2 text-xs font-bold text-[#111214] transition-colors hover:bg-[#111214] hover:text-[#F4F2EC] disabled:opacity-50"
                >
                  {generatingLines ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating {genProgress?.done ?? 0}/{genProgress?.total ?? totalVoiceLines}…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[#0060CC]" />
                      Generate {totalVoiceLines} {totalVoiceLines === 1 ? 'line' : 'lines'}
                    </>
                  )}
                </button>

                {genStatusNote && (
                  <p className="inline-flex items-center gap-1 rounded border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--kc-ok-text)]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{genStatusNote}</span>
                  </p>
                )}

                <p className="text-[11px] leading-snug text-[#5A5C64]">
                  Clips are cached per line, so editing one message only regenerates that line. Messages hold on screen
                  until their clip finishes.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-[#484A52]">Speed</span>
                      <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                        {(audio.voiceModel || 'eleven_v3') === 'eleven_v3'
                          ? 'Auto (v3)'
                          : `${audio.voiceRate.toFixed(2)}x`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.4}
                      step={0.05}
                      disabled={(audio.voiceModel || 'eleven_v3') === 'eleven_v3'}
                      value={audio.voiceRate}
                      onChange={(e) => updateAudio({ voiceRate: parseFloat(e.target.value) })}
                      title={
                        (audio.voiceModel || 'eleven_v3') === 'eleven_v3'
                          ? 'Eleven v3 controls pacing dynamically from text & emotion'
                          : 'Voice playback speed'
                      }
                      className="w-full disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-[#484A52]">Volume</span>
                      <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                        {Math.round(audio.voiceVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={audio.voiceVolume}
                      onChange={(e) => updateAudio({ voiceVolume: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>

                {previewError && (
                  <p className="rounded border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kc-err-text)]">
                    {previewError}
                  </p>
                )}
              </div>
            )}

            {/* Message Sound Effects + Viral Stingers Soundboard */}
            <div className="space-y-2.5 border-t border-[#111214]/15 pt-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111214]">
                  <Bell className="h-3.5 w-3.5 text-[#0060CC]" />
                  Sound Effects (SFX)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#484A52]">
                  <input
                    type="checkbox"
                    checked={audio.sfxEnabled}
                    onChange={(e) => updateAudio({ sfxEnabled: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[#0060CC]"
                  />
                  On
                </label>
              </div>

              {audio.sfxEnabled && (
                <div className="space-y-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="rail-sfx-pack" className="text-[11px] font-semibold text-[#484A52]">
                        Messenger sound pack
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            previewSfx('send', audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)
                          }
                          className="text-[11px] font-bold text-[#0060CC] hover:underline"
                        >
                          Send
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            previewSfx('receive', audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)
                          }
                          className="text-[11px] font-bold text-[#0060CC] hover:underline"
                        >
                          Recv
                        </button>
                      </div>
                    </div>
                    <select
                      id="rail-sfx-pack"
                      value={audio.sfxPack ?? 'auto'}
                      onChange={(e) => updateAudio({ sfxPack: e.target.value as SfxPackId })}
                      className="w-full rounded border border-[#111214]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111214]"
                    >
                      {SFX_PACKS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-[#484A52]">SFX Volume</span>
                      <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                        {Math.round(audio.sfxVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={audio.sfxVolume}
                      onChange={(e) => updateAudio({ sfxVolume: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded border border-[#111214]/25 bg-[#ECE9E0] px-2.5 py-1.5 text-[11px] font-semibold text-[#111214]">
                    <span>Whoosh on chat switches</span>
                    <input
                      type="checkbox"
                      checked={audio.sceneCutSfx ?? true}
                      onChange={(e) => updateAudio({ sceneCutSfx: e.target.checked })}
                      className="h-3.5 w-3.5 accent-[#0060CC]"
                    />
                  </label>

                  <div>
                    <span className="mb-1 block text-[11px] font-semibold text-[#484A52]">
                      Audition viral stingers (attach per bubble)
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {VIRAL_SFX_STINGERS.filter((s) => s.id !== 'none').map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => previewSfx(st.id, audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)}
                          className="inline-flex items-center justify-center gap-1 rounded border border-[#111214]/35 bg-[#ECE9E0] px-1.5 py-1 text-[11px] font-bold text-[#111214] transition-colors hover:border-[#0060CC] hover:bg-white"
                          title={`Preview ${st.label}`}
                        >
                          <Play className="h-2.5 w-2.5 fill-current text-[#0060CC]" />
                          <span>{st.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Background Music */}
            <div className="space-y-2 border-t border-[#111214]/15 pt-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111214]">
                  <Music className="h-3.5 w-3.5 text-[#0060CC]" />
                  Background Music
                </span>
                <button
                  type="button"
                  onClick={() => musicInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded border border-[#111214]/35 bg-[#ECE9E0] px-2 py-0.5 text-[11px] font-bold text-[#111214] hover:border-[#111214]"
                >
                  <Upload className="h-3 w-3" />
                  MP3
                </button>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleMusicUpload}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-1">
                {MUSIC_TRACKS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updateAudio({ musicTrack: t.id })}
                    className={`rounded border px-2 py-1.5 text-left text-[11px] font-bold transition-colors ${
                      audio.musicTrack === t.id
                        ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                        : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                    }`}
                  >
                    <span className="block truncate">{t.name}</span>
                  </button>
                ))}
              </div>

              {audio.customMusicName && (
                <button
                  type="button"
                  onClick={() => updateAudio({ musicTrack: 'custom' })}
                  className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-[11px] font-bold ${
                    audio.musicTrack === 'custom'
                      ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                      : 'border-[#111214]/30 bg-white text-[#111214]'
                  }`}
                >
                  <span className="truncate">Custom: {audio.customMusicName}</span>
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}

              {audio.musicTrack !== 'none' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-[#484A52]">Music Vol</span>
                      <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                        {Math.round(audio.musicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.85}
                      step={0.05}
                      value={audio.musicVolume}
                      onChange={(e) => updateAudio({ musicVolume: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-[#484A52]">Ducking</span>
                      <span className="font-mono-tech font-bold text-[#111214] tabular-nums">
                        {Math.round((1 - audio.musicDuckRatio) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={0.9}
                      step={0.05}
                      value={audio.musicDuckRatio}
                      onChange={(e) => updateAudio({ musicDuckRatio: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
