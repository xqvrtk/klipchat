import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createDefaultProject, DEFAULT_CUSTOM_THEME } from '../data/presets';
import { getRecommendedExportPreset, isLowRamDevice } from '../lib/exporter';
import { computeTimeline } from '../lib/timeline';
import { pickDistinctVoiceForContact } from '../lib/ttsCache';
import type {
  AudioConfig,
  BackgroundConfig,
  ChatMessage,
  ChatTheme,
  ChatThread,
  ComputedTimeline,
  CustomThemeColors,
  ElevenLabsModelId,
  ExportFps,
  ExportResolution,
  OverlayLayout,
  PacePreset,
  SenderRole,
  StudioProject,
  ThemeAppearance,
  TimingConfig,
} from '../types/klipchat';

const STORAGE_KEY = 'klipchat_studio_project_v1';
const EXPORT_TUNED_KEY = 'klipchat_export_tuned_v1';

interface StudioContextValue {
  project: StudioProject;
  timeline: ComputedTimeline;
  activeThreadId: string;
  activeThread: ChatThread;
  setActiveThreadId: (id: string) => void;
  currentTimeSec: number;
  setCurrentTimeSec: (t: number) => void;
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  videoElRef: React.RefObject<HTMLVideoElement | null>;
  customVideoFileRef: React.RefObject<File | null>;
  imageCacheRef: React.MutableRefObject<Map<string, HTMLImageElement>>;
  customMusicBuffer: AudioBuffer | null;
  setCustomMusicFile: (file: File) => Promise<void>;
  setCustomVideoFile: (file: File) => void;
  registerImageUrl: (url: string) => void;
  // Project mutations
  updateProject: (patch: Partial<StudioProject>) => void;
  setTheme: (theme: ChatTheme) => void;
  setAppearance: (appearance: ThemeAppearance) => void;
  setOverlayLayout: (layout: OverlayLayout) => void;
  updateCustomTheme: (patch: Partial<CustomThemeColors>) => void;
  setExportResolution: (res: ExportResolution) => void;
  setExportFps: (fps: ExportFps) => void;
  measuredDurations: Record<string, number>;
  setMeasuredDurations: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  updateTiming: (patch: Partial<TimingConfig>) => void;
  updateAudio: (patch: Partial<AudioConfig>) => void;
  updateBackground: (patch: Partial<BackgroundConfig>) => void;
  // Thread mutations
  addThread: (name?: string) => void;
  updateThread: (threadId: string, patch: Partial<ChatThread>) => void;
  deleteThread: (threadId: string) => void;
  replaceAllThreads: (threads: ChatThread[]) => void;
  // Message mutations
  addMessage: (role?: SenderRole, text?: string) => string;
  insertMessageAt: (index: number, role?: SenderRole, text?: string) => string;
  updateMessage: (msgId: string, patch: Partial<ChatMessage>) => void;
  deleteMessage: (msgId: string) => void;
  moveMessage: (msgId: string, direction: 'up' | 'down') => void;
  resetProject: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

function createDeviceTunedProject(): StudioProject {
  const rec = getRecommendedExportPreset();
  return {
    ...createDefaultProject(),
    exportResolution: rec.resolution,
    exportFps: rec.fps,
  };
}

function loadInitialProject(): StudioProject {
  if (typeof window === 'undefined') return createDefaultProject();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDeviceTunedProject();
    const parsed = JSON.parse(raw) as StudioProject;
    if (!parsed || !Array.isArray(parsed.threads) || parsed.threads.length === 0) {
      return createDeviceTunedProject();
    }
    // Migrate untouched legacy "Where is Max?" starter project to the clean empty Studio
    if (
      parsed.id === 'default-story' &&
      parsed.title === 'Where is Max?' &&
      parsed.threads.length === 2 &&
      parsed.threads[0]?.messages?.[0]?.id === 'm1' &&
      parsed.threads[1]?.messages?.[2]?.id === 'm13'
    ) {
      return createDeviceTunedProject();
    }
    // Strip legacy scene-cut banner labels (e.g. "THE NEXT DAY") from saved projects
    parsed.threads = parsed.threads.map((t) => {
      const copy = { ...t } as ChatThread & { transitionLabel?: string };
      delete copy.transitionLabel;
      return copy;
    });
    // Strip stale blob URLs and migrate old removed Spiral 3 clips to the new parkour library
    if (parsed.background) {
      const legacyClips = new Set([
        '/media/parkour/desert-lava.mp4',
        '/media/parkour/sky-forest.mp4',
        '/media/parkour/lava-rails.mp4',
        '/media/parkour/warped-edge.mp4',
      ]);
      if (parsed.background.customVideoUrl?.startsWith('blob:')) {
        parsed.background.customVideoUrl = undefined;
        parsed.background.customVideoName = undefined;
        parsed.background.preset = 'none';
      } else if (parsed.background.customVideoUrl && legacyClips.has(parsed.background.customVideoUrl)) {
        parsed.background.customVideoUrl = '/media/parkour/city-slime.mp4';
        parsed.background.customVideoName = 'City Slime Track';
        parsed.background.preset = 'custom';
      } else if (parsed.background.preset !== 'custom') {
        parsed.background.preset = 'none';
      }
    }
    if (parsed.audio?.customMusicUrl?.startsWith('blob:')) {
      parsed.audio.customMusicUrl = undefined;
      parsed.audio.customMusicName = undefined;
      if (parsed.audio.musicTrack === 'custom') parsed.audio.musicTrack = 'dramatic-piano';
    }
    const rawAudio = parsed.audio as unknown as Record<string, unknown> | undefined;
    if (rawAudio) {
      const legacyOff = rawAudio.ttsProvider === 'off';
      const voiceMigration: Record<string, string> = {
        rachel: 'sarah',
        josh: 'chris',
        emma: 'matilda',
        'en-US-AndrewNeural': 'adam',
        'en-US-AndrewMultilingualNeural': 'liam',
        'en-US-GuyNeural': 'adam',
        'en-US-ChristopherNeural': 'brian',
        'en-US-BrianNeural': 'chris',
        'en-US-AvaNeural': 'sarah',
        'en-US-JennyNeural': 'jessica',
        'en-US-AriaNeural': 'laura',
        'en-US-EmmaNeural': 'matilda',
      };
      const validVoiceIds = new Set([
        'adam',
        'jessica',
        'amir',
        'amir-hyped',
        'eric',
        'chris',
        'sarah',
        'brian',
        'laura',
        'liam',
        'matilda',
      ]);
      const normalizeVoice = (v: unknown, fallback: string) => {
        if (typeof v !== 'string') return fallback;
        const trimmed = v.trim();
        const mapped = voiceMigration[trimmed] ?? trimmed;
        if (validVoiceIds.has(mapped)) return mapped;
        // Preserve custom ElevenLabs voice_ids imported via "Load voices"
        if (/^[A-Za-z0-9]{15,32}$/.test(trimmed)) return trimmed;
        return fallback;
      };
      const sender = normalizeVoice(rawAudio.senderVoice, 'adam');
      const receiver = normalizeVoice(rawAudio.receiverVoice, 'jessica');
      const rawModel = rawAudio.voiceModel;
      const alreadyMigratedV3 = rawAudio.voiceEngineV3Migrated === true;
      const validModels = new Set<ElevenLabsModelId>([
        'eleven_v3',
        'eleven_multilingual_v2',
        'eleven_turbo_v2_5',
        'eleven_flash_v2_5',
      ]);
      const voiceModel: ElevenLabsModelId =
        alreadyMigratedV3 && typeof rawModel === 'string' && validModels.has(rawModel as ElevenLabsModelId)
          ? (rawModel as ElevenLabsModelId)
          : rawModel === 'eleven_turbo_v2_5' || rawModel === 'eleven_flash_v2_5'
            ? rawModel
            : 'eleven_v3';
      const normalizeStyle = (val: unknown, fallback: StudioProject['audio']['voiceStyle']) =>
        val === 'natural' || val === 'calm' || val === 'deadpan' || val === 'dramatic'
          ? val
          : fallback;
      const voiceStyle = normalizeStyle(rawAudio.voiceStyle, 'dramatic');
      const senderVoiceStyle = normalizeStyle(rawAudio.senderVoiceStyle, voiceStyle);
      const receiverVoiceStyle = normalizeStyle(rawAudio.receiverVoiceStyle, voiceStyle);
      const rawPack = rawAudio.sfxPack;
      const validSfxPacks = new Set(['auto', 'imessage', 'whatsapp', 'instagram', 'minimal']);
      const sfxPack =
        typeof rawPack === 'string' && validSfxPacks.has(rawPack)
          ? (rawPack as StudioProject['audio']['sfxPack'])
          : 'auto';
      parsed.audio = {
        voicesEnabled: typeof rawAudio.voicesEnabled === 'boolean' ? rawAudio.voicesEnabled : !legacyOff,
        voiceModel,
        voiceEngineV3Migrated: true,
        voiceStyle,
        senderVoiceStyle,
        receiverVoiceStyle,
        senderVoice: sender,
        receiverVoice: receiver,
        voiceRate: typeof rawAudio.voiceRate === 'number' ? rawAudio.voiceRate : 1.0,
        voiceVolume: typeof rawAudio.voiceVolume === 'number' ? rawAudio.voiceVolume : 0.95,
        sfxEnabled: typeof rawAudio.sfxEnabled === 'boolean' ? rawAudio.sfxEnabled : true,
        messagePopsEnabled:
          typeof rawAudio.messagePopsEnabled === 'boolean' ? rawAudio.messagePopsEnabled : true,
        autoBoom: typeof rawAudio.autoBoom === 'boolean' ? rawAudio.autoBoom : false,
        sfxVolume: typeof rawAudio.sfxVolume === 'number' ? rawAudio.sfxVolume : 0.72,
        sfxPack,
        sceneCutSfx: typeof rawAudio.sceneCutSfx === 'boolean' ? rawAudio.sceneCutSfx : true,
        musicTrack: (rawAudio.musicTrack as StudioProject['audio']['musicTrack']) || 'dramatic-piano',
        musicVolume: typeof rawAudio.musicVolume === 'number' ? rawAudio.musicVolume : 0.28,
        musicDuckRatio: typeof rawAudio.musicDuckRatio === 'number' ? rawAudio.musicDuckRatio : 0.28,
        customMusicUrl: typeof rawAudio.customMusicUrl === 'string' ? rawAudio.customMusicUrl : undefined,
        customMusicName: typeof rawAudio.customMusicName === 'string' ? rawAudio.customMusicName : undefined,
      };
    }
    if (parsed.timing) {
      const p = parsed.timing.pace;
      const validPace: PacePreset =
        p === 'fast' || p === 'very-fast' || p === 'turbo' ? p : 'normal';
      parsed.timing = { ...parsed.timing, pace: validPace };
    }
    if (typeof parsed.compactCard !== 'boolean') {
      parsed.compactCard = false;
    }
    if (typeof parsed.mascotAvatars !== 'boolean') {
      parsed.mascotAvatars = true;
    }
    if (!parsed.customTheme) {
      parsed.customTheme = { ...DEFAULT_CUSTOM_THEME };
    }
    const rec = getRecommendedExportPreset();
    if (
      parsed.exportResolution !== '720p' &&
      parsed.exportResolution !== '1080p' &&
      parsed.exportResolution !== '4k'
    ) {
      parsed.exportResolution = rec.resolution;
    }
    if (parsed.exportFps !== 30 && parsed.exportFps !== 60) {
      parsed.exportFps = rec.fps;
    }
    // One-time auto-tune for low-RAM/2-core laptops stuck on legacy 1080p60 defaults
    if (isLowRamDevice() && !localStorage.getItem(EXPORT_TUNED_KEY)) {
      localStorage.setItem(EXPORT_TUNED_KEY, '1');
      if (parsed.exportResolution === '1080p' && parsed.exportFps === 60) {
        parsed.exportResolution = '720p';
        parsed.exportFps = 30;
      }
    }
    return parsed;
  } catch {
    return createDeviceTunedProject();
  }
}

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<StudioProject>(loadInitialProject);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => project.threads[0]?.id ?? 'thread-1');
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [customMusicBuffer, setCustomMusicBuffer] = useState<AudioBuffer | null>(null);
  const [measuredDurations, setMeasuredDurations] = useState<Record<string, number>>({});

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const customVideoFileRef = useRef<File | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const timeline = useMemo(
    () => computeTimeline(project, Object.keys(measuredDurations).length > 0 ? measuredDurations : undefined),
    [project, measuredDurations],
  );

  const activeThread = useMemo(
    () => project.threads.find((t) => t.id === activeThreadId) ?? project.threads[0],
    [project.threads, activeThreadId],
  );

  // Auto-save studio state to localStorage (excluding large transient data URLs if quota exceeded)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota overflow if user embeds huge data URLs
    }
  }, [project]);

  const registerImageUrl = useCallback((url: string) => {
    if (!url || url.startsWith('preset:') || imageCacheRef.current.has(url)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imageCacheRef.current.set(url, img);
  }, []);

  // Preload any existing message / avatar image URLs
  useEffect(() => {
    for (const thread of project.threads) {
      if (thread.avatarUrl) registerImageUrl(thread.avatarUrl);
      for (const m of thread.messages) {
        if (m.imageUrl) registerImageUrl(m.imageUrl);
      }
    }
  }, [project.threads, registerImageUrl]);

  const updateProject = useCallback((patch: Partial<StudioProject>) => {
    setProject((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  }, []);

  const setTheme = useCallback((theme: ChatTheme) => updateProject({ theme }), [updateProject]);
  const setAppearance = useCallback((appearance: ThemeAppearance) => updateProject({ appearance }), [updateProject]);
  const setOverlayLayout = useCallback((overlayLayout: OverlayLayout) => updateProject({ overlayLayout }), [updateProject]);

  const updateCustomTheme = useCallback((patch: Partial<CustomThemeColors>) => {
    setProject((prev) => ({
      ...prev,
      customTheme: { ...(prev.customTheme ?? DEFAULT_CUSTOM_THEME), ...patch },
      updatedAt: Date.now(),
    }));
  }, []);

  const setExportResolution = useCallback(
    (exportResolution: ExportResolution) => updateProject({ exportResolution }),
    [updateProject],
  );

  const setExportFps = useCallback(
    (exportFps: ExportFps) => updateProject({ exportFps }),
    [updateProject],
  );

  const updateTiming = useCallback((patch: Partial<TimingConfig>) => {
    setProject((prev) => ({ ...prev, timing: { ...prev.timing, ...patch }, updatedAt: Date.now() }));
  }, []);

  const updateAudio = useCallback((patch: Partial<AudioConfig>) => {
    setProject((prev) => ({ ...prev, audio: { ...prev.audio, ...patch }, updatedAt: Date.now() }));
  }, []);

  const updateBackground = useCallback((patch: Partial<BackgroundConfig>) => {
    if (patch.customVideoUrl !== undefined && !patch.customVideoUrl.startsWith('blob:')) {
      customVideoFileRef.current = null;
    } else if (patch.preset === 'none') {
      customVideoFileRef.current = null;
    }
    setProject((prev) => ({ ...prev, background: { ...prev.background, ...patch }, updatedAt: Date.now() }));
  }, []);

  const setCustomVideoFile = useCallback((file: File) => {
    customVideoFileRef.current = file;
    const url = URL.createObjectURL(file);
    setProject((prev) => ({
      ...prev,
      background: {
        ...prev.background,
        preset: 'custom',
        customVideoUrl: url,
        customVideoName: file.name,
      },
      updatedAt: Date.now(),
    }));
  }, []);

  const setCustomMusicFile = useCallback(async (file: File) => {
    const url = URL.createObjectURL(file);
    const arrayBuf = await file.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    await ctx.close();
    setCustomMusicBuffer(decoded);
    setProject((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        musicTrack: 'custom',
        customMusicUrl: url,
        customMusicName: file.name,
      },
      updatedAt: Date.now(),
    }));
  }, []);

  const addThread = useCallback((name?: string) => {
    const palette = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#E11D48', '#7A7A80'];
    const id = `thread-${Math.random().toString(36).slice(2, 8)}`;
    setProject((prev) => {
      const idx = prev.threads.length;
      const contactName = name || `Chat ${idx + 1}`;
      const usedVoices = [
        prev.audio.senderVoice,
        ...prev.threads.map((t) => t.voiceId || prev.audio.receiverVoice),
      ];
      const assignedVoice = pickDistinctVoiceForContact(contactName, usedVoices);
      const newThread: ChatThread = {
        id,
        contactName,
        avatarInitial: (contactName.replace(/[^\p{L}\p{N}]/gu, '')[0] || 'C').toUpperCase(),
        avatarColor: palette[idx % palette.length],
        voiceId: assignedVoice,
        messages: [
          {
            id: `msg-${Math.random().toString(36).slice(2, 8)}`,
            role: 'sender',
            text: 'You will not believe what just happened...',
          },
        ],
      };
      return { ...prev, threads: [...prev.threads, newThread], updatedAt: Date.now() };
    });
    setActiveThreadId(id);
  }, []);

  const updateThread = useCallback((threadId: string, patch: Partial<ChatThread>) => {
    setProject((prev) => ({
      ...prev,
      threads: prev.threads.map((t) => {
        if (t.id !== threadId) return t;
        const nextName = patch.contactName ?? t.contactName;
        const autoInit =
          patch.contactName !== undefined && patch.avatarInitial === undefined
            ? (nextName.replace(/[^\p{L}\p{N}]/gu, '')[0] || 'C').toUpperCase()
            : patch.avatarInitial ?? t.avatarInitial;
        return { ...t, ...patch, avatarInitial: autoInit };
      }),
      updatedAt: Date.now(),
    }));
  }, []);

  const deleteThread = useCallback(
    (threadId: string) => {
      setProject((prev) => {
        if (prev.threads.length <= 1) return prev;
        const remaining = prev.threads.filter((t) => t.id !== threadId);
        if (activeThreadId === threadId && remaining[0]) {
          setActiveThreadId(remaining[0].id);
        }
        return { ...prev, threads: remaining, updatedAt: Date.now() };
      });
    },
    [activeThreadId],
  );

  const replaceAllThreads = useCallback((threads: ChatThread[]) => {
    if (threads.length === 0) return;
    setProject((prev) => ({ ...prev, threads, updatedAt: Date.now() }));
    setActiveThreadId(threads[0].id);
    setCurrentTimeSec(0);
    setIsPlaying(false);
  }, []);

  const addMessage = useCallback(
    (role?: SenderRole, text = ''): string => {
      const id = `msg-${Math.random().toString(36).slice(2, 8)}`;
      setProject((prev) => ({
        ...prev,
        threads: prev.threads.map((t) => {
          if (t.id !== activeThread.id) return t;
          const lastRole = t.messages[t.messages.length - 1]?.role ?? 'receiver';
          const nextRole: SenderRole = role ?? (lastRole === 'sender' ? 'receiver' : 'sender');
          const msg: ChatMessage = {
            id,
            role: nextRole,
            text,
          };
          return { ...t, messages: [...t.messages, msg] };
        }),
        updatedAt: Date.now(),
      }));
      return id;
    },
    [activeThread.id],
  );

  const insertMessageAt = useCallback(
    (index: number, role?: SenderRole, text = ''): string => {
      const id = `msg-${Math.random().toString(36).slice(2, 8)}`;
      setProject((prev) => ({
        ...prev,
        threads: prev.threads.map((t) => {
          if (t.id !== activeThread.id) return t;
          const clampedIdx = Math.max(0, Math.min(t.messages.length, index));
          const neighborRole = t.messages[Math.max(0, clampedIdx - 1)]?.role ?? 'receiver';
          const nextRole: SenderRole = role ?? (neighborRole === 'sender' ? 'receiver' : 'sender');
          const msg: ChatMessage = {
            id,
            role: nextRole,
            text,
          };
          const nextMessages = [...t.messages];
          nextMessages.splice(clampedIdx, 0, msg);
          return { ...t, messages: nextMessages };
        }),
        updatedAt: Date.now(),
      }));
      return id;
    },
    [activeThread.id],
  );

  const updateMessage = useCallback(
    (msgId: string, patch: Partial<ChatMessage>) => {
      setProject((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id !== activeThread.id
            ? t
            : {
                ...t,
                messages: t.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
              },
        ),
        updatedAt: Date.now(),
      }));
    },
    [activeThread.id],
  );

  const deleteMessage = useCallback(
    (msgId: string) => {
      setProject((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id !== activeThread.id ? t : { ...t, messages: t.messages.filter((m) => m.id !== msgId) },
        ),
        updatedAt: Date.now(),
      }));
    },
    [activeThread.id],
  );

  const moveMessage = useCallback(
    (msgId: string, direction: 'up' | 'down') => {
      setProject((prev) => ({
        ...prev,
        threads: prev.threads.map((t) => {
          if (t.id !== activeThread.id) return t;
          const idx = t.messages.findIndex((m) => m.id === msgId);
          if (idx === -1) return t;
          const target = direction === 'up' ? idx - 1 : idx + 1;
          if (target < 0 || target >= t.messages.length) return t;
          const copy = [...t.messages];
          [copy[idx], copy[target]] = [copy[target], copy[idx]];
          return { ...t, messages: copy };
        }),
        updatedAt: Date.now(),
      }));
    },
    [activeThread.id],
  );

  const resetProject = useCallback(() => {
    const fresh = createDeviceTunedProject();
    setProject(fresh);
    setActiveThreadId(fresh.threads[0].id);
    setCurrentTimeSec(0);
    setIsPlaying(false);
  }, []);

  return (
    <StudioContext.Provider
      value={{
        project,
        timeline,
        activeThreadId,
        activeThread,
        setActiveThreadId,
        currentTimeSec,
        setCurrentTimeSec,
        isPlaying,
        setIsPlaying,
        videoElRef,
        customVideoFileRef,
        imageCacheRef,
        customMusicBuffer,
        setCustomMusicFile,
        setCustomVideoFile,
        registerImageUrl,
        updateProject,
        setTheme,
        setAppearance,
        setOverlayLayout,
        updateCustomTheme,
        setExportResolution,
        setExportFps,
        measuredDurations,
        setMeasuredDurations,
        updateTiming,
        updateAudio,
        updateBackground,
        addThread,
        updateThread,
        deleteThread,
        replaceAllThreads,
        addMessage,
        insertMessageAt,
        updateMessage,
        deleteMessage,
        moveMessage,
        resetProject,
      }}
    >
      {children}
      {/* Offscreen (never display:none!) backing video element so GPU decode stays awake during export */}
      {project.background.customVideoUrl && (
        <video
          ref={videoElRef}
          src={project.background.customVideoUrl}
          preload="auto"
          muted
          loop
          playsInline
          crossOrigin="anonymous"
          aria-hidden="true"
          className="pointer-events-none fixed right-0 bottom-0 -z-10 h-[2px] w-[2px] opacity-[0.001]"
        />
      )}
    </StudioContext.Provider>
  );
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
