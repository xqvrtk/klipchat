export type ChatTheme = 'imessage' | 'whatsapp' | 'instagram' | 'snapchat' | 'custom';
export type ThemeAppearance = 'dark' | 'light';
export type OverlayLayout = 'floating' | 'fullscreen';
export type SenderRole = 'sender' | 'receiver';
export type TypingMode = 'off' | 'receiver' | 'both';
export type PacePreset = 'normal' | 'fast' | 'very-fast' | 'turbo';
export type ElevenLabsModelId =
  | 'eleven_v3'
  | 'eleven_multilingual_v2'
  | 'eleven_turbo_v2_5'
  | 'eleven_flash_v2_5';
export type VoiceStylePreset = 'dramatic' | 'natural' | 'calm' | 'deadpan';
export type VoiceToneOverride = 'auto' | 'shout' | 'whisper' | 'normal';
export type MascotMood =
  | 'auto'
  | 'smug'
  | 'happy'
  | 'angry'
  | 'shocked'
  | 'worried'
  | 'crying'
  | 'skeptical'
  | 'sad'
  | 'eyeroll';
export type ResolvedMascotMood = Exclude<MascotMood, 'auto'>;
export type BgPresetId = 'none' | 'custom';
export type SfxPackId = 'auto' | 'imessage' | 'whatsapp' | 'instagram' | 'minimal';
export type MessageSfxId =
  | 'none'
  | 'vine-boom'
  | 'dramatic-hit'
  | 'whoosh'
  | 'record-scratch'
  | 'glitch-zap'
  | 'ding';
export type MusicTrackId = 'none' | 'dramatic-piano' | 'suspense-pulse' | 'lofi-chill' | 'custom';
export type ExportResolution = '720p' | '1080p' | '4k';
export type ExportFps = 30 | 60;

export interface CustomThemeColors {
  cardBg: string;
  headerBg: string;
  sentBg: string;
  sentText: string;
  recvBg: string;
  recvText: string;
  bubbleRadius: number;
}

export interface ChatMessage {
  id: string;
  role: SenderRole;
  text: string;
  imageUrl?: string;
  imageLabel?: string;
  /** Optional explicit pause BEFORE this message (seconds). Overrides global base delay if set. */
  delaySec?: number;
  /** Optional explicit duration to hold AFTER voiceover/read time (seconds). */
  holdSec?: number;
  /** Optional explicit voice override id */
  voiceId?: string;
  /** Optional delivery emotion override (auto detects ALL-CAPS shouting automatically) */
  voiceTone?: VoiceToneOverride;
  /** Optional reactive mascot facial expression override (auto detects from emoji & tone) */
  mood?: MascotMood;
  /** Trigger typing bubble before this message appears */
  showTyping?: boolean;
  /** Optional viral SFX stinger fired when this message lands (e.g. vine-boom, record-scratch) */
  sfxStinger?: MessageSfxId;
}

export interface ChatThread {
  id: string;
  contactName: string;
  avatarInitial: string;
  avatarColor: string;
  avatarUrl?: string;
  subtitle?: string;
  /** Optional character voice override for this contact */
  voiceId?: string;
  messages: ChatMessage[];
}

export interface AudioConfig {
  voicesEnabled: boolean;
  voiceModel: ElevenLabsModelId;
  voiceEngineV3Migrated?: boolean;
  voiceStyle?: VoiceStylePreset;
  /** Per-speaker delivery style overrides (e.g. Me = deadpan, Contact = dramatic) */
  senderVoiceStyle?: VoiceStylePreset;
  receiverVoiceStyle?: VoiceStylePreset;
  senderVoice: string;
  receiverVoice: string;
  voiceRate: number;
  voiceVolume: number;
  sfxEnabled: boolean;
  /** Toggle regular send/receive bubble pops (turn off for Punchline-Only viral mix) */
  messagePopsEnabled?: boolean;
  /** Automatically fire rate-limited 808 Vine Booms on punchlines, photos & ALL-CAPS twists */
  autoBoom?: boolean;
  sfxVolume: number;
  sfxPack?: SfxPackId;
  sceneCutSfx?: boolean;
  musicTrack: MusicTrackId;
  musicVolume: number;
  /** Multiplier applied to background music when a voiceover is actively speaking (e.g. 0.25) */
  musicDuckRatio: number;
  customMusicUrl?: string;
  customMusicName?: string;
}

export interface BackgroundConfig {
  preset: BgPresetId;
  customVideoUrl?: string;
  customVideoName?: string;
  /** Start timestamp offset (seconds) inside long custom clips like 1h Minecraft parkour */
  videoStartOffsetSec?: number;
  dimOpacity: number;
  blurPx: number;
  speed: number;
}

export interface TimingConfig {
  pace: PacePreset;
  /** Base time before each message if no TTS audio duration is measured (seconds) */
  baseDelaySec: number;
  /** Additional reading time per character (seconds) */
  secPerChar: number;
  /** Duration of typing indicator before bubble pops in (seconds) */
  typingDurationSec: number;
  typingMode: TypingMode;
  /** Max bubbles visible on one floating card page before cleanly clearing for retention */
  maxBubblesPerPage: number;
  /** Transition pause between chat threads (seconds) */
  chatSwitchPauseSec: number;
}

export interface StudioProject {
  id: string;
  title: string;
  theme: ChatTheme;
  appearance: ThemeAppearance;
  overlayLayout: OverlayLayout;
  /** Compact sharp-cornered viral Shorts card (3 bubbles per continuation page + fresh page on photos) */
  compactCard?: boolean;
  /** Glossy reactive speech-bubble mascot avatars on the active speaker's edge */
  mascotAvatars?: boolean;
  customTheme?: CustomThemeColors;
  selfAvatarUrl?: string;
  exportResolution?: ExportResolution;
  exportFps?: ExportFps;
  threads: ChatThread[];
  timing: TimingConfig;
  audio: AudioConfig;
  background: BackgroundConfig;
  updatedAt: number;
}

/** Computed timeline event for deterministic playback + frame-exact export */
export interface TimelineMessageEvent {
  threadIndex: number;
  threadId: string;
  messageIndex: number;
  message: ChatMessage;
  pageIndex: number;
  isFirstOnPage: boolean;
  showHeaderOnPage: boolean;
  typingStartSec: number;
  appearSec: number;
  endSec: number;
  voiceDurationSec: number;
}

export interface ComputedTimeline {
  events: TimelineMessageEvent[];
  threadRanges: Array<{
    threadIndex: number;
    threadId: string;
    startSec: number;
    endSec: number;
  }>;
  totalDurationSec: number;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  payoutEmail: string | null;
  credits: number;
  hasPurchased: boolean;
  referralCode: string;
  referredBy: string | null;
  votedFeatureKey: string | null;
}

export interface CreditPack {
  id: 'starter' | 'creator' | 'viral';
  name: string;
  credits: number;
  priceUsd: number;
  perExportLabel: string;
  badge?: string;
  description: string;
}

export interface ReferralStats {
  referralCode: string;
  referralLink: string;
  signupsCount: number;
  conversionsCount: number;
  totalEarnedCents: number;
  pendingCents: number;
  recentReferrals: Array<{
    id: string;
    status: 'signed_up' | 'converted';
    createdAt: string;
    commissionCents: number;
  }>;
}
