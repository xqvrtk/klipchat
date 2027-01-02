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
  Smile,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  Zap,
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
  getVoiceShortLabel,
  loadElevenLabsAccountVoices,
  pickDistinctVoiceForContact,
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
  { id: 'dramatic', label: 'Dramatic', note: 'Expressive viral yelling, panic & crying cues.' },
  { id: 'natural', label: 'Natural', note: 'Balanced conversational cadence for dialogue.' },
  { id: 'calm', label: 'Calm', note: 'Steady, smooth storytelling without big spikes.' },
  { id: 'deadpan', label: 'Deadpan', note: 'Dry, chill flat delivery for comedic contrast.' },
];

const THEMES: ChatTheme[] = ['imessage', 'whatsapp', 'instagram', 'snapchat', 'custom'];
const AVATAR_COLORS = ['#7A7A80', '#0A84FF', '#8B5CF6', '#10B981', '#F59E0B', '#F43F5E'];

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
    note: 'Every wait is 2× shorter for Shorts that move quickly. Voices still play to the end.',
  },
  {
    id: 'turbo',
    label: 'Viral Turbo',
    note: 'Zero-gap rapid fire (~50ms turns, no typing dots) for 60+ line Shorts retention.',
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

function CreemSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)]'
          : 'border-[var(--kc-border-strong)] bg-[var(--kc-input)]'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform duration-150 ${
          checked ? 'translate-x-4 bg-[var(--kc-accent-fg)]' : 'translate-x-0.5 bg-[var(--kc-muted)]'
        }`}
      />
    </button>
  );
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
    timing: false,
    background: true,
    export: false,
    audio: true,
  });

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const selfAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => getUserElevenLabsApiKey());
  const [showCustomKeyBox, setShowCustomKeyBox] = useState<boolean>(() => Boolean(getUserElevenLabsApiKey()));
  const [showApiKey, setShowApiKey] = useState(false);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [userVoices, setUserVoices] = useState<CuratedVoice[]>(() => getLoadedUserVoices());
  const [voiceKeyNote, setVoiceKeyNote] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [generatingLines, setGeneratingLines] = useState(false);
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null);
  const [genStatusNote, setGenStatusNote] = useState<string | null>(null);

  const { background, audio, timing } = project;
  const customColors = project.customTheme ?? DEFAULT_CUSTOM_THEME;
  const exportRes = project.exportResolution ?? '1080p';
  const exportFps = project.exportFps ?? 30;
  const totalMessages = project.threads.reduce((acc, t) => acc + t.messages.length, 0);
  const totalVoiceLines = timeline.events.filter((ev) => ev.message.text.trim().length > 0).length;
  const activePaceMeta = PACE_OPTIONS.find((p) => p.id === (timing.pace ?? 'normal')) ?? PACE_OPTIONS[0];
  const senderStyle: VoiceStylePreset = audio.senderVoiceStyle ?? audio.voiceStyle ?? 'dramatic';
  const receiverStyle: VoiceStylePreset = audio.receiverVoiceStyle ?? audio.voiceStyle ?? 'dramatic';
  const hasApiKey = apiKeyInput.trim().length > 0;
  const isViralFormulaActive = Boolean(
    project.compactCard &&
      project.mascotAvatars &&
      timing.pace === 'turbo' &&
      audio.musicTrack === 'none' &&
      audio.messagePopsEnabled === false &&
      audio.autoBoom === true,
  );

  const applyViralShortsFormula = () => {
    updateProject({
      overlayLayout: 'floating',
      compactCard: true,
      mascotAvatars: true,
    });
    updateTiming({
      pace: 'turbo',
      typingMode: 'off',
      maxBubblesPerPage: 3,
    });
    updateAudio({
      voiceModel: 'eleven_v3',
      senderVoiceStyle: 'deadpan',
      receiverVoiceStyle: 'dramatic',
      sfxEnabled: true,
      messagePopsEnabled: false,
      autoBoom: true,
      musicTrack: 'none',
    });
    setGenStatusNote('Viral Shorts Formula applied: Compact card, Reactive faces, Turbo pace, Auto-Boom & Dry Mix.');
  };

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

  const handlePreviewVoice = async (
    targetKey: 'sender' | string,
    voiceIdOverride?: string,
    styleOverride?: VoiceStylePreset,
  ) => {
    setTestingKey(targetKey);
    setPreviewError(null);
    const isSender = targetKey === 'sender';
    const targetThread = isSender ? undefined : project.threads.find((t) => t.id === targetKey) ?? activeThread;
    const voiceId =
      voiceIdOverride ?? (isSender ? audio.senderVoice : targetThread?.voiceId || audio.receiverVoice);
    const roleStyle: VoiceStylePreset =
      styleOverride ?? (isSender ? senderStyle : targetThread?.voiceStyle ?? receiverStyle);
    const sample = isSender
      ? roleStyle === 'deadpan' || roleStyle === 'calm'
        ? 'lol no. a bomb would be fine. you got any pets?'
        : "ARE YOU CRAZY!? It's 2 PM and it's VERY hot outside!"
      : roleStyle === 'deadpan' || roleStyle === 'calm'
        ? 'Relax, I literally left him there for ten minutes, nothing crazy.'
        : "STOP DOING THAT!! I'M NOT SCARED!! 😭";
    try {
      const ok = await previewBuiltInVoice(
        voiceId,
        sample,
        audio.voiceRate,
        audio.voiceVolume,
        audio.voiceModel || 'eleven_v3',
        roleStyle,
      );
      if (!ok) {
        setPreviewError(getLastTtsError() || 'Voice preview failed — please try again in a moment.');
      }
    } finally {
      setTestingKey(null);
    }
  };

  const assignDistinctVoicesToAll = () => {
    const used = new Set<string>([audio.senderVoice.toLowerCase()]);
    const byContact = new Map<string, string>();
    const nextThreads = project.threads.map((t) => {
      const contactKey = t.contactName.trim().toLowerCase();
      let chosen = byContact.get(contactKey);
      if (!chosen) {
        chosen = pickDistinctVoiceForContact(t.contactName, used);
        byContact.set(contactKey, chosen);
        used.add(chosen.toLowerCase());
      }
      return { ...t, voiceId: chosen };
    });
    updateProject({ threads: nextThreads });
    setPreviewError(null);
    setGenStatusNote('Assigned a unique voice to every character.');
  };

  const applyViralVoicePreset = () => {
    updateAudio({
      voiceModel: 'eleven_v3',
      voiceStyle: 'dramatic',
      senderVoiceStyle: 'dramatic',
      receiverVoiceStyle: 'dramatic',
      senderVoice: 'adam',
      receiverVoice: 'jessica',
      voiceRate: 1.0,
    });
    updateThread(activeThread.id, { voiceId: 'jessica' });
    setPreviewError(null);
    setGenStatusNote('Loaded Adam + Jessica (Eleven v3 · Expressive Shouting).');
  };

  const applyComedyContrastPreset = () => {
    updateAudio({
      voiceModel: 'eleven_v3',
      senderVoiceStyle: 'deadpan',
      receiverVoiceStyle: 'dramatic',
      sfxEnabled: true,
      messagePopsEnabled: false,
      autoBoom: true,
      musicTrack: 'none',
    });
    setPreviewError(null);
    setGenStatusNote('Dry Viral Mix applied: Me = Deadpan, Contact = Dramatic, Auto-Boom ON, Music OFF.');
  };

  const handleGenerateAllLines = async () => {
    if (generatingLines || totalVoiceLines === 0) return;
    setGeneratingLines(true);
    setPreviewError(null);
    setGenStatusNote(null);
    setGenProgress({ done: 0, total: totalVoiceLines });
    try {
      const result = await prefetchProjectVoices(project, timeline, undefined, (done, total) => {
        setGenProgress({ done, total });
      });
      if (result.buffers.size === 0) {
        setPreviewError(getLastTtsError() || 'Could not generate lines — try again or check your connection.');
      } else {
        setMeasuredDurations(result.durations);
        setGenStatusNote(`Cached ${result.buffers.size} of ${totalVoiceLines} lines.`);
      }
    } catch {
      setPreviewError('Voice generation failed — please try again.');
    } finally {
      setGeneratingLines(false);
    }
  };

  const activeContactVoice = activeThread.voiceId || audio.receiverVoice;
  const activeContactStyle: VoiceStylePreset = activeThread.voiceStyle ?? receiverStyle;

  // Detect whether 2+ distinct contact names (or contact + Me) currently share the same voice
  const hasDuplicateCharacterVoices = (() => {
    const seen = new Set<string>([audio.senderVoice.toLowerCase()]);
    const contactSeen = new Map<string, string>();
    for (const t of project.threads) {
      const cKey = t.contactName.trim().toLowerCase();
      const vKey = (t.voiceId || audio.receiverVoice).toLowerCase();
      const prevForContact = contactSeen.get(cKey);
      if (prevForContact) continue;
      if (seen.has(vKey)) return true;
      seen.add(vKey);
      contactSeen.set(cKey, vKey);
    }
    return false;
  })();

  const sectionHeaderClass =
    'flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left transition-colors hover:bg-[var(--kc-surface-2)]/70';

  return (
    <aside className="divide-y divide-[var(--kc-border)] bg-[var(--kc-surface)] text-[var(--kc-ink)]">
      {/* 1. CHARACTERS */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('characters')}
          aria-expanded={openSections.characters}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Characters</span>
            <span className="block text-[11px] text-[var(--kc-muted)]">Names, photos & up to 4 people</span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.characters ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.characters && (
          <div className="space-y-3 border-t border-[var(--kc-border)] px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {project.threads.map((t, idx) => {
                const active = t.id === activeThread.id;
                const voiceName = getVoiceShortLabel(t.voiceId || audio.receiverVoice, userVoices);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
                    }`}
                  >
                    <span className="font-mono-tech text-[11px] opacity-80">{idx + 1}</span>
                    <span className="max-w-[100px] truncate">{t.contactName}</span>
                    <span className={`font-mono-tech text-[10px] ${active ? 'opacity-80' : 'text-[var(--kc-muted)]'}`}>
                      · {voiceName}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="rail-contact-name" className="block text-[11px] font-medium text-[var(--kc-body)]">
                Contact name (Left side, in header)
              </label>
              <input
                id="rail-contact-name"
                type="text"
                value={activeThread.contactName}
                onChange={(e) => updateThread(activeThread.id, { contactName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)] focus:border-[var(--kc-accent-border)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="rail-char-voice" className="text-[11px] font-medium text-[var(--kc-body)]">
                  Voice for {activeThread.contactName}
                </label>
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => handlePreviewVoice(activeThread.id, activeContactVoice, activeContactStyle)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline disabled:opacity-50"
                >
                  {testingKey === activeThread.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  Preview
                </button>
              </div>
              <select
                id="rail-char-voice"
                value={activeContactVoice}
                onChange={(e) => updateThread(activeThread.id, { voiceId: e.target.value })}
                className="w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
              >
                {userVoices.length > 0 && (
                  <optgroup label="Your ElevenLabs Voices">
                    {userVoices.map((v) => (
                      <option key={`c-u-${v.id}`} value={v.id}>
                        {v.label} ({v.gender})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Built-in Presets">
                  {CURATED_VOICES.map((v) => (
                    <option key={`c-p-${v.id}`} value={v.id}>
                      {v.label} ({v.gender})
                    </option>
                  ))}
                </optgroup>
              </select>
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
                        ? 'scale-110 border-[var(--kc-ink)]'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]"
                >
                  <Upload className="h-3 w-3" />
                  Photo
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
                    className="rounded-lg border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] p-1 text-[var(--kc-err-text)] transition-opacity hover:opacity-85"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="border-t border-[var(--kc-border)] pt-2.5">
              <button
                type="button"
                disabled={project.threads.length >= 4}
                onClick={() => addThread(`Friend ${project.threads.length + 1}`)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)] disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                Add a person ({project.threads.length}/4)
              </button>
              <p className="mt-1 text-[11px] text-[var(--kc-muted)]">
                Up to 4 people besides you, one per chat.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {project.selfAvatarUrl ? (
                    <img
                      src={project.selfAvatarUrl}
                      alt="Me"
                      className="h-7 w-7 rounded-full border border-[var(--kc-border)] object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--kc-accent)] text-xs font-bold text-[var(--kc-accent-fg)]">
                      M
                    </span>
                  )}
                  <div>
                    <span className="block text-[11px] text-[var(--kc-muted)]">You (right side)</span>
                    <span className="block text-xs font-semibold text-[var(--kc-ink)]">Me</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selfAvatarInputRef.current?.click()}
                  className="rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]"
                >
                  Photo
                </button>
                <input
                  ref={selfAvatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelfAvatarUpload}
                  className="hidden"
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--kc-muted)]">
                In every messenger you are simply Me. Your photo appears in the editor only.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 2. MESSENGER */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('messenger')}
          aria-expanded={openSections.messenger}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Messenger</span>
            <span className="block text-[11px] text-[var(--kc-muted)]">
              {THEME_META[project.theme].name} · {project.appearance === 'dark' ? 'Dark' : 'Light'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.messenger ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.messenger && (
          <div className="space-y-3 border-t border-[var(--kc-border)] px-4 py-3.5">
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((t) => {
                const active = project.theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      t === 'custom' ? 'col-span-2' : ''
                    } ${
                      active
                        ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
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

            {project.theme === 'custom' && (
              <div className="space-y-2.5 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-2.5">
                <div className="grid grid-cols-2 gap-1.5">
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
                      className="flex items-center justify-between rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2 py-1 text-[11px] font-medium text-[var(--kc-ink)]"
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
                    <span className="text-[var(--kc-body)]">Bubble radius</span>
                    <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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

            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
              <button
                type="button"
                onClick={() => setAppearance('dark')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  project.appearance === 'dark'
                    ? 'bg-[var(--kc-surface-3)] text-[var(--kc-ink)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setAppearance('light')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  project.appearance === 'light'
                    ? 'bg-[var(--kc-surface-3)] text-[var(--kc-ink)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
              <button
                type="button"
                onClick={() => setOverlayLayout('floating')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  project.overlayLayout === 'floating'
                    ? 'bg-[var(--kc-surface-3)] text-[var(--kc-ink)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                Viral Card
              </button>
              <button
                type="button"
                onClick={() => setOverlayLayout('fullscreen')}
                className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  project.overlayLayout === 'fullscreen'
                    ? 'bg-[var(--kc-surface-3)] text-[var(--kc-ink)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                Full Screen
              </button>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--kc-ink)]">
                <span className="inline-flex items-center gap-1.5">
                  <Smile className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Reactive bubble faces
                </span>
                <CreemSwitch
                  checked={Boolean(project.mascotAvatars)}
                  onChange={(next) => updateProject({ mascotAvatars: next })}
                  label="Toggle reactive bubble faces"
                />
              </div>

              {project.overlayLayout === 'floating' && (
                <div className="flex items-center justify-between gap-2 border-t border-[var(--kc-border)] pt-2.5 text-[11px] font-medium text-[var(--kc-ink)]">
                  <span>Compact 3-line viral card</span>
                  <CreemSwitch
                    checked={Boolean(project.compactCard)}
                    onChange={(next) => updateProject({ compactCard: next })}
                    label="Toggle compact 3-line viral card"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={applyViralShortsFormula}
                className={`mt-1 flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-semibold transition-colors ${
                  isViralFormulaActive
                    ? 'border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] text-[var(--kc-ok-text)]'
                    : 'kc-btn-secondary border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] text-[var(--kc-accent-text)] hover:bg-[var(--kc-accent)] hover:text-[var(--kc-accent-fg)]'
                }`}
              >
                <Zap className="h-3 w-3" />
                {isViralFormulaActive ? 'Viral Shorts Formula Active' : '1-Click Viral Shorts Formula'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. TIMING */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('timing')}
          aria-expanded={openSections.timing}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Timing</span>
            <span className="font-mono-tech block text-[11px] text-[var(--kc-muted)] tabular-nums">
              {activePaceMeta.label} · {timeline.totalDurationSec.toFixed(1)}s
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.timing ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.timing && (
          <div className="space-y-3 border-t border-[var(--kc-border)] px-4 py-3.5">
            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-[var(--kc-body)]">Pace</span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                {PACE_OPTIONS.map((p) => {
                  const active = (timing.pace ?? 'normal') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateTiming({ pace: p.id })}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                          : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--kc-muted)]">{activePaceMeta.note}</p>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="text-[var(--kc-body)]">Base time per message</span>
                <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
                <span className="text-[var(--kc-body)]">Extra time per character</span>
                <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
              <span className="mb-1.5 block text-[11px] font-medium text-[var(--kc-body)]">Typing indicator</span>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'receiver', label: 'Received' },
                    { id: 'both', label: 'Both' },
                  ] as Array<{ id: TypingMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateTiming({ typingMode: m.id })}
                    className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                      timing.typingMode === m.id
                        ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[var(--kc-muted)]">Any message can override this from its menu.</p>
            </div>

            <p className="border-t border-[var(--kc-border)] pt-2 font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums">
              {totalMessages} messages, {timeline.totalDurationSec.toFixed(1)}s
            </p>
          </div>
        )}
      </section>

      {/* 4. BACKGROUND VIDEO */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('background')}
          aria-expanded={openSections.background}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Background</span>
            <span className="block text-[11px] text-[var(--kc-muted)]">
              {background.customVideoUrl ? background.customVideoName || 'Custom video loaded' : 'No background clip'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.background ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.background && (
          <div className="space-y-3 border-t border-[var(--kc-border)] px-4 py-3.5">
            {!background.customVideoUrl && (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--kc-warn-border)] bg-[var(--kc-warn-bg)] p-2.5 text-[11px] leading-snug text-[var(--kc-warn-text)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <span className="block font-semibold">No background video selected</span>
                  <span className="mt-0.5 block opacity-90">
                    Pick one of the 60fps Minecraft clips below or upload any 9:16 gameplay MP4.
                  </span>
                </div>
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-[var(--kc-body)]">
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
                      className={`group overflow-hidden rounded-xl border text-left transition-colors ${
                        active
                          ? 'border-[var(--kc-accent)] bg-[var(--kc-accent-soft)]'
                          : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] hover:border-[var(--kc-border-strong)]'
                      }`}
                    >
                      <div className="relative h-14 w-full overflow-hidden bg-black">
                        <img
                          src={clip.posterUrl}
                          alt={clip.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        {active && (
                          <span className="absolute top-1 right-1 rounded-md bg-[var(--kc-accent)] px-1.5 py-0.5 font-mono-tech text-[11px] font-bold text-[var(--kc-accent-fg)]">
                            ON
                          </span>
                        )}
                      </div>
                      <span className="block truncate px-2 py-1.5 text-[11px] font-semibold text-[var(--kc-ink)]">
                        {clip.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kc-ink)]">
                  <Film className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Custom Gameplay / 1h Clip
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
                    className="text-[11px] font-semibold text-[var(--kc-err-text)] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--kc-border-strong)] bg-[var(--kc-input)] px-2.5 py-2 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-accent-border)]"
              >
                <Upload className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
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
                <div className="mt-2.5 space-y-1.5 border-t border-[var(--kc-border)] pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] text-[var(--kc-muted)] tabular-nums">
                      Start {formatClock(background.videoStartOffsetSec ?? 0)} / {formatClock(videoDurationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={randomizeStart}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--kc-accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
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
                  <span className="text-[var(--kc-body)]">Dim</span>
                  <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
                  <span className="text-[var(--kc-body)]">Blur</span>
                  <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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

      {/* 5. EXPORT */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('export')}
          aria-expanded={openSections.export}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Export</span>
            <span className="font-mono-tech block text-[11px] text-[var(--kc-muted)]">
              {exportRes === '4k'
                ? '4K · 60 fps'
                : exportRes === '720p'
                  ? '720p · 30 fps'
                  : `1080p · ${exportFps} fps`}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.export ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.export && (
          <div className="space-y-2.5 border-t border-[var(--kc-border)] px-4 py-3.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setExportResolution('720p');
                  setExportFps(30);
                }}
                className={`font-mono-tech rounded-lg border py-2 text-[11px] font-semibold transition-colors ${
                  exportRes === '720p'
                    ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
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
                className={`font-mono-tech rounded-lg border py-2 text-[11px] font-semibold transition-colors ${
                  exportRes === '1080p' && exportFps === 30
                    ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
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
                className={`font-mono-tech rounded-lg border py-2 text-[11px] font-semibold transition-colors ${
                  exportRes === '1080p' && exportFps === 60
                    ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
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
                className={`font-mono-tech rounded-lg border py-2 text-[11px] font-semibold transition-colors ${
                  exportRes === '4k'
                    ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
                }`}
              >
                4K · 60
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--kc-muted)]">
              {exportRes === '4k'
                ? 'Vertical 2160 × 3840 at 60 fps. Auto-caps to 1080p on low-RAM laptops so tabs never crash.'
                : exportRes === '720p'
                  ? 'Vertical 720 × 1280 at 30 fps — 4× lighter RAM & fastest render for 4 GB laptops and mobile.'
                  : exportFps === 30
                    ? 'Vertical 1080 × 1920 at 30 fps — 2× faster export with crisp HD quality and zero watermark.'
                    : 'Vertical 1080 × 1920 at 60 fps — smooth offline rendering straight in your browser. Zero watermark.'}
            </p>

            <button
              type="button"
              onClick={onOpenExport}
              className="kc-btn-primary flex w-full items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-4 py-2 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export {exportRes.toUpperCase()} · {exportFps}fps
            </button>
          </div>
        )}
      </section>

      {/* 6. VOICE & AUDIO */}
      <section>
        <button
          type="button"
          onClick={() => toggleSection('audio')}
          aria-expanded={openSections.audio}
          className={sectionHeaderClass}
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--kc-ink)]">Voice & Audio</span>
            <span className="block text-[11px] text-[var(--kc-muted)]">
              {hasApiKey ? 'Custom ElevenLabs key active' : 'Built-in Eleven v3 · Ready to play'}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${openSections.audio ? 'rotate-180' : ''}`}
          />
        </button>

        {openSections.audio && (
          <div className="space-y-3 border-t border-[var(--kc-border)] px-4 py-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kc-ink)]">
                <Mic className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                Read messages aloud
              </span>
              <CreemSwitch
                checked={audio.voicesEnabled}
                onChange={(next) => updateAudio({ voicesEnabled: next })}
                label="Toggle AI voiceovers"
              />
            </div>

            {audio.voicesEnabled && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3 py-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kc-ok-text)]">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {hasApiKey
                      ? userVoices.length > 0
                        ? `${userVoices.length} custom voices loaded`
                        : 'Custom key connected'
                      : 'Built-in Eleven v3 active'}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={applyComedyContrastPreset}
                      className="font-semibold text-[var(--kc-ink)] underline underline-offset-2 hover:text-[var(--kc-accent-text)]"
                      title="Me = Deadpan, Contact = Dramatic, Auto-Boom ON, Music OFF"
                    >
                      Dry Viral Mix
                    </button>
                    <button
                      type="button"
                      onClick={applyViralVoicePreset}
                      className="font-semibold text-[var(--kc-body)] hover:text-[var(--kc-ink)]"
                      title="Reset voices to Eleven v3 Expressive Shouting (Adam + Jessica)"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="rail-voice-model" className="mb-1 block text-[11px] font-medium text-[var(--kc-body)]">
                    Model
                  </label>
                  <select
                    id="rail-voice-model"
                    value={audio.voiceModel || 'eleven_v3'}
                    onChange={(e) => updateAudio({ voiceModel: e.target.value as ElevenLabsModelId })}
                    className="w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
                  >
                    {VOICE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--kc-muted)]">
                    {(audio.voiceModel || 'eleven_v3') === 'eleven_v3'
                      ? 'Eleven v3 auto-reads ALL-CAPS, crying, panic, and laughing emojis with real emotion tags.'
                      : 'Switch to Eleven v3 above for true vocal shouting, crying, and panic cues.'}
                  </p>
                </div>

                {/* Character Voices Roster — independent voice & style for Me + every chat contact */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--kc-ink)]">
                      Character voices ({project.threads.length + 1})
                    </span>
                    {hasDuplicateCharacterVoices && (
                      <button
                        type="button"
                        onClick={assignDistinctVoicesToAll}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--kc-accent-text)] transition-colors hover:bg-[var(--kc-accent)] hover:text-[var(--kc-accent-fg)]"
                      >
                        <Shuffle className="h-3 w-3" />
                        Unique voices
                      </button>
                    )}
                  </div>

                  {/* Me (Right side) */}
                  <div className="rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="rail-sender-voice"
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kc-ink)]"
                      >
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--kc-accent)] text-[9px] font-bold text-[var(--kc-accent-fg)]">
                          M
                        </span>
                        Me (Right)
                      </label>
                      <button
                        type="button"
                        disabled={testingKey !== null}
                        onClick={() => handlePreviewVoice('sender')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline disabled:opacity-50"
                      >
                        {testingKey === 'sender' ? (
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
                      className="w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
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
                    <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                      {VOICE_STYLE_OPTIONS.map((st) => (
                        <button
                          key={`s-${st.id}`}
                          type="button"
                          onClick={() => updateAudio({ senderVoiceStyle: st.id })}
                          title={st.note}
                          className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                            senderStyle === st.id
                              ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                              : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Every Contact / Chat Character */}
                  {project.threads.map((thread, tIdx) => {
                    const tVoice = thread.voiceId || audio.receiverVoice;
                    const tStyle: VoiceStylePreset = thread.voiceStyle ?? receiverStyle;
                    const isCurrent = thread.id === activeThread.id;
                    return (
                      <div
                        key={thread.id}
                        className={`rounded-xl border p-2.5 transition-colors ${
                          isCurrent
                            ? 'border-[var(--kc-accent-border)] bg-[var(--kc-surface-2)]'
                            : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)]/70'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor={`rail-thread-voice-${thread.id}`}
                            className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[var(--kc-ink)]"
                          >
                            <span
                              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: thread.avatarColor }}
                            >
                              {thread.avatarInitial}
                            </span>
                            <span className="truncate">{thread.contactName}</span>
                            {project.threads.length > 1 && (
                              <span className="font-mono-tech shrink-0 text-[10px] font-normal text-[var(--kc-muted)]">
                                #{tIdx + 1}
                              </span>
                            )}
                          </label>
                          <button
                            type="button"
                            disabled={testingKey !== null}
                            onClick={() => handlePreviewVoice(thread.id, tVoice, tStyle)}
                            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline disabled:opacity-50"
                          >
                            {testingKey === thread.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Play className="h-3 w-3 fill-current" />
                            )}
                            Preview
                          </button>
                        </div>
                        <select
                          id={`rail-thread-voice-${thread.id}`}
                          value={tVoice}
                          onChange={(e) => updateThread(thread.id, { voiceId: e.target.value })}
                          className="w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
                        >
                          {userVoices.length > 0 && (
                            <optgroup label="Your ElevenLabs Voices">
                              {userVoices.map((v) => (
                                <option key={`u-${thread.id}-${v.id}`} value={v.id}>
                                  {v.label} ({v.gender})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Built-in Presets">
                            {CURATED_VOICES.map((v) => (
                              <option key={`${thread.id}-${v.id}`} value={v.id}>
                                {v.label} ({v.gender})
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
                          {VOICE_STYLE_OPTIONS.map((st) => (
                            <button
                              key={`${thread.id}-${st.id}`}
                              type="button"
                              onClick={() => updateThread(thread.id, { voiceStyle: st.id })}
                              title={st.note}
                              className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                                tStyle === st.id
                                  ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                                  : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={generatingLines || totalVoiceLines === 0}
                  onClick={handleGenerateAllLines}
                  className="kc-btn-secondary flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)] disabled:opacity-50"
                >
                  {generatingLines ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating {genProgress?.done ?? 0}/{genProgress?.total ?? totalVoiceLines}…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                      Generate {totalVoiceLines} {totalVoiceLines === 1 ? 'line' : 'lines'}
                    </>
                  )}
                </button>

                {genStatusNote && (
                  <p className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--kc-ok-text)]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{genStatusNote}</span>
                  </p>
                )}

                <p className="text-[11px] leading-snug text-[var(--kc-muted)]">
                  Clips are cached per line, so editing one message only regenerates that line.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-[var(--kc-body)]">Speed</span>
                      <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
                      <span className="text-[var(--kc-body)]">Volume</span>
                      <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
                  <p className="rounded-xl border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-2.5 py-2 text-[11px] font-medium text-[var(--kc-err-text)]">
                    {previewError}
                  </p>
                )}

                {/* Discreet Optional Custom Key Accordion for Power Users */}
                <div className="overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)]">
                  <button
                    type="button"
                    aria-expanded={showCustomKeyBox}
                    onClick={() => setShowCustomKeyBox((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-medium text-[var(--kc-body)] hover:text-[var(--kc-ink)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound className="h-3 w-3 text-[var(--kc-accent-text)]" />
                      Use my own ElevenLabs key (optional)
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[var(--kc-muted)] transition-transform ${showCustomKeyBox ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {showCustomKeyBox && (
                    <div className="space-y-2 border-t border-[var(--kc-border)] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--kc-muted)]">For custom cloned voices</span>
                        <a
                          href="https://elevenlabs.io/app/settings/api-keys"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline"
                        >
                          Get key
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="relative min-w-0 flex-1">
                          <input
                            id="rail-elevenlabs-key"
                            name="elevenlabs_api_token"
                            type="text"
                            inputMode="text"
                            value={apiKeyInput}
                            onChange={(e) => handleApiKeyChange(e.target.value)}
                            placeholder="sk_..."
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            data-1p-ignore="true"
                            data-lpignore="true"
                            data-bwignore="true"
                            data-form-type="other"
                            className={`font-mono-tech w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] py-1.5 pr-7 pl-2 text-xs text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none ${
                              showApiKey ? '' : 'kc-secret-mask'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey((v) => !v)}
                            aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                            className="absolute top-1/2 right-1.5 -translate-y-1/2 p-0.5 text-[var(--kc-muted)] hover:text-[var(--kc-ink)]"
                          >
                            {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={loadingVoices || !hasApiKey}
                          onClick={handleLoadVoices}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-3)] disabled:opacity-45"
                        >
                          {loadingVoices ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Load'}
                        </button>
                      </div>
                      {voiceKeyNote && (
                        <p className="rounded-lg border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-2 py-1 text-[11px] font-medium text-[var(--kc-ok-text)]">
                          {voiceKeyNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sound Effects */}
            <div className="space-y-2.5 border-t border-[var(--kc-border)] pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kc-ink)]">
                  <Bell className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Sound Effects (SFX)
                </span>
                <CreemSwitch
                  checked={audio.sfxEnabled}
                  onChange={(next) => updateAudio({ sfxEnabled: next })}
                  label="Toggle sound effects"
                />
              </div>

              {audio.sfxEnabled && (
                <div className="space-y-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="rail-sfx-pack" className="text-[11px] font-medium text-[var(--kc-body)]">
                        Messenger sound pack
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            previewSfx('send', audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)
                          }
                          className="text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline"
                        >
                          Send
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            previewSfx('receive', audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)
                          }
                          className="text-[11px] font-semibold text-[var(--kc-accent-text)] hover:underline"
                        >
                          Recv
                        </button>
                      </div>
                    </div>
                    <select
                      id="rail-sfx-pack"
                      value={audio.sfxPack ?? 'auto'}
                      onChange={(e) => updateAudio({ sfxPack: e.target.value as SfxPackId })}
                      className="w-full rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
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
                      <span className="text-[var(--kc-body)]">SFX Volume</span>
                      <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-2 text-[11px] font-medium text-[var(--kc-ink)]">
                      <span>Message send/receive pops</span>
                      <CreemSwitch
                        checked={audio.messagePopsEnabled ?? true}
                        onChange={(next) => updateAudio({ messagePopsEnabled: next })}
                        label="Toggle message send and receive pops"
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-2 text-[11px] font-medium text-[var(--kc-ink)]">
                      <span>Auto-Boom on punchlines</span>
                      <CreemSwitch
                        checked={Boolean(audio.autoBoom)}
                        onChange={(next) => updateAudio({ autoBoom: next })}
                        label="Toggle Auto-Boom on punchlines"
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-2 text-[11px] font-medium text-[var(--kc-ink)]">
                      <span>Whoosh on chat switches</span>
                      <CreemSwitch
                        checked={audio.sceneCutSfx ?? true}
                        onChange={(next) => updateAudio({ sceneCutSfx: next })}
                        label="Toggle whoosh on chat switches"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block text-[11px] font-medium text-[var(--kc-body)]">
                      Audition viral stingers (attach per bubble)
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {VIRAL_SFX_STINGERS.filter((s) => s.id !== 'none').map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => previewSfx(st.id, audio.sfxVolume, audio.sfxPack ?? 'auto', project.theme)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-1.5 py-1 text-[11px] font-semibold text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-accent-border)] hover:bg-[var(--kc-surface-3)]"
                          title={`Preview ${st.label}`}
                        >
                          <Play className="h-2.5 w-2.5 fill-current text-[var(--kc-accent-text)]" />
                          <span>{st.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Background Music */}
            <div className="space-y-2 border-t border-[var(--kc-border)] pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kc-ink)]">
                  <Music className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Background Music
                </span>
                <button
                  type="button"
                  onClick={() => musicInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]"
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
                    className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                      audio.musicTrack === t.id
                        ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                        : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]'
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
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    audio.musicTrack === 'custom'
                      ? 'border-[var(--kc-accent)] bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                      : 'border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)]'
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
                      <span className="text-[var(--kc-body)]">Music Vol</span>
                      <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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
                      <span className="text-[var(--kc-body)]">Ducking</span>
                      <span className="font-mono-tech font-semibold text-[var(--kc-ink)] tabular-nums">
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

      {/* Support email accessible inside Studio dashboard (Creem compliance) */}
      <div className="px-4 py-3 text-[11px] text-[var(--kc-muted)]">
        Need help?{' '}
        <a
          href={`mailto:${(import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app'}`}
          className="font-mono-tech font-medium text-[var(--kc-body)] hover:text-[var(--kc-ink)] hover:underline"
        >
          {(import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@klipchat.app'}
        </a>
      </div>
    </aside>
  );
}
