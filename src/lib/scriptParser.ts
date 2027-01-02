import type {
  ChatMessage,
  ChatThread,
  MascotMood,
  MessageSfxId,
  SenderRole,
  VoiceToneOverride,
} from '../types/klipchat';
import { pickDistinctVoiceForContact, resolveVoiceKeyFromTag } from './ttsCache';

const SFX_TAG_MAP: Record<string, MessageSfxId> = {
  boom: 'vine-boom',
  'vine-boom': 'vine-boom',
  vineboom: 'vine-boom',
  'vine boom': 'vine-boom',
  bass: 'vine-boom',
  thud: 'sub-thud',
  'sub-thud': 'sub-thud',
  sub: 'sub-thud',
  hit: 'dramatic-hit',
  dramatic: 'dramatic-hit',
  'dramatic-hit': 'dramatic-hit',
  impact: 'dramatic-hit',
  dun: 'dramatic-hit',
  whoosh: 'whoosh',
  swoosh: 'whoosh',
  swipe: 'whoosh',
  scratch: 'record-scratch',
  'record-scratch': 'record-scratch',
  'record scratch': 'record-scratch',
  record: 'record-scratch',
  glitch: 'glitch-zap',
  'glitch-zap': 'glitch-zap',
  zap: 'glitch-zap',
  static: 'glitch-zap',
  ding: 'ding',
  bell: 'ding',
  chime: 'ding',
  notif: 'ding',
};

const SFX_TO_SHORT_TAG: Record<MessageSfxId, string> = {
  none: '',
  'vine-boom': 'boom',
  'sub-thud': 'thud',
  'dramatic-hit': 'hit',
  whoosh: 'whoosh',
  'record-scratch': 'scratch',
  'glitch-zap': 'glitch',
  ding: 'ding',
};

const TONE_TAG_MAP: Record<string, VoiceToneOverride> = {
  shout: 'shout',
  shouting: 'shout',
  yell: 'shout',
  yelling: 'shout',
  scream: 'shout',
  angry: 'shout',
  panic: 'shout',
  panicked: 'shout',
  whisper: 'whisper',
  whispering: 'whisper',
  whispers: 'whisper',
  quiet: 'whisper',
  normal: 'normal',
  calm: 'normal',
  auto: 'auto',
};

const MOOD_TAG_MAP: Record<string, MascotMood> = {
  auto: 'auto',
  smug: 'smug',
  grin: 'smug',
  devil: 'smug',
  cool: 'cool',
  sunglasses: 'cool',
  shades: 'cool',
  happy: 'happy',
  smile: 'happy',
  calm: 'happy',
  angry: 'angry',
  mad: 'angry',
  furious: 'angry',
  shocked: 'shocked',
  gasp: 'shocked',
  skull: 'shocked',
  worried: 'worried',
  sweat: 'worried',
  sweating: 'worried',
  nervous: 'worried',
  panic: 'worried',
  crying: 'crying',
  cry: 'crying',
  sobbing: 'crying',
  skeptical: 'skeptical',
  sus: 'skeptical',
  sideeye: 'skeptical',
  sad: 'sad',
  pity: 'sad',
  eyeroll: 'eyeroll',
  'eye-roll': 'eyeroll',
  unimpressed: 'eyeroll',
};

const AVATAR_PALETTE = ['#7A7A80', '#0060CC', '#6B4EFF', '#059669', '#D97706', '#E11D48'];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function initialFromName(name: string): string {
  const clean = name.replace(/[^\p{L}\p{N}]/gu, '');
  return (clean[0] ?? 'C').toUpperCase();
}

function stripMarkdownNoise(rawLine: string): string {
  return rawLine
    .trim()
    .replace(/^[-*•]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/^\*\*([^*]+)\*\*\s*:/, '$1:')
    .replace(/^__([^_]+)__\s*:/, '$1:')
    .replace(/^\*([^*]+)\*\s*:/, '$1:')
    .trim();
}

function stripOuterQuotes(text: string): string {
  const trimmed = text.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('“') && trimmed.endsWith('”'))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export interface ParsedScriptResult {
  threads: ChatThread[];
  messageCount: number;
  warnings: string[];
}

/**
 * Forgiving Smart Script Paste parser designed to handle raw ChatGPT, Claude, and Gemini output cleanly.
 * Supports:
 *   [CHAT: Mom] or ### Chat 2: Mom
 *   A: / Me: / You: / Blue: / Sender:  -> sender (right)
 *   B: / Them: / Gray: / Receiver:     -> receiver (left)
 *   Markdown bold (**A:**), bullets (- Me:), numbered lines (1. B:), and surrounding quotes ("...")
 *   Arbitrary two-character dialogues (first speaker -> right, second speaker -> left & contact header)
 *   [IMG: photo.jpg | Caption], [WAIT: 1.5], [TYPING]
 */
export function parseSmartScript(raw: string): ParsedScriptResult {
  const lines = raw.split(/\r?\n/);
  const threads: ChatThread[] = [];
  const warnings: string[] = [];

  let currentThread: ChatThread | null = null;
  let threadAutoNamed = false;
  let firstCustomSpeakerLower: string | null = null;
  let pendingDelay: number | undefined;
  let pendingTyping = false;
  let pendingImage: { url: string; label: string } | undefined;
  let pendingSfx: MessageSfxId | undefined;
  let pendingTone: VoiceToneOverride | undefined;
  let pendingMood: MascotMood | undefined;
  let pendingVoice: string | undefined;

  const ensureThread = (name = 'Alex', auto = false, explicitVoice?: string): ChatThread => {
    const t: ChatThread = {
      id: uid('thread'),
      contactName: name,
      avatarInitial: initialFromName(name),
      avatarColor: AVATAR_PALETTE[threads.length % AVATAR_PALETTE.length],
      voiceId: explicitVoice,
      messages: [],
    };
    threads.push(t);
    currentThread = t;
    threadAutoNamed = auto;
    firstCustomSpeakerLower = null;
    return t;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('```')) continue;

    const line = stripMarkdownNoise(rawLine);
    if (!line) continue;

    // [CHAT: Name] or [CHAT: Name | voice=brian]
    const chatMatch = line.match(/^\[(?:CHAT|THREAD|CONTACT)\s*:\s*([^\]]+)\]$/i);
    if (chatMatch) {
      const parts = chatMatch[1].split('|').map((s) => s.trim());
      const name = parts[0] || 'Contact';
      let explicitVoice: string | undefined;
      for (const extra of parts.slice(1)) {
        const kv = extra.match(/^voice\s*[:=]\s*(.+)$/i);
        const parsedVoice = resolveVoiceKeyFromTag(kv ? kv[1] : extra);
        if (parsedVoice) explicitVoice = parsedVoice;
      }
      ensureThread(name, false, explicitVoice);
      pendingDelay = undefined;
      pendingTyping = false;
      pendingImage = undefined;
      pendingSfx = undefined;
      pendingTone = undefined;
      pendingMood = undefined;
      pendingVoice = undefined;
      continue;
    }

    // Markdown heading chat switches: "### Chat 2: Mom" or "--- CHAT: Mom ---"
    const mdChatMatch = line.match(/^(?:#{1,4}|---+)\s*(?:CHAT\s*\d*\s*[:\-]\s*)?(.+?)(?:\s*---+)?$/i);
    if (mdChatMatch && !/^(A|B|Me|You|Them|Sender|Receiver)\s*:/i.test(line)) {
      const inner = mdChatMatch[1].replace(/\*\*/g, '').trim();
      if (inner && inner.length <= 50 && !/[?!.]{1}$/.test(inner)) {
        const parts = inner.split(/\s*[|—–]\s*/).map((s) => s.trim());
        ensureThread(parts[0] || 'Contact', false);
        pendingDelay = undefined;
        pendingTyping = false;
        pendingImage = undefined;
        pendingSfx = undefined;
        pendingTone = undefined;
        pendingMood = undefined;
        pendingVoice = undefined;
        continue;
      }
    }

    // [MOOD: crying] / [FACE: angry]
    const moodMatch = line.match(/^\[(?:MOOD|FACE|EXPRESSION)\s*:\s*([^\]]+)\]$/i);
    if (moodMatch) {
      const mappedMood = MOOD_TAG_MAP[moodMatch[1].trim().toLowerCase()];
      if (mappedMood) {
        pendingMood = mappedMood === 'auto' ? undefined : mappedMood;
        continue;
      }
    }

    // [VOICE: brian] / [VOICE: jessica] -> per-message voice override (or fallback to tone if shout/whisper)
    const voiceMatch = line.match(/^\[VOICE\s*:\s*([^\]]+)\]$/i);
    if (voiceMatch) {
      const rawVal = voiceMatch[1].trim();
      const mappedVoice = resolveVoiceKeyFromTag(rawVal);
      if (mappedVoice) {
        pendingVoice = mappedVoice;
        continue;
      }
      const mappedTone = TONE_TAG_MAP[rawVal.toLowerCase()];
      if (mappedTone) {
        pendingTone = mappedTone === 'auto' ? undefined : mappedTone;
        continue;
      }
    }

    // [TONE: shout] / [TONE: whisper] / [SHOUT] / [WHISPER]
    const toneMatch = line.match(/^\[(?:TONE\s*:\s*)?([a-z]+)\]$/i);
    if (toneMatch) {
      const mappedTone = TONE_TAG_MAP[toneMatch[1].trim().toLowerCase()];
      if (mappedTone) {
        pendingTone = mappedTone === 'auto' ? undefined : mappedTone;
        continue;
      }
    }

    // [SFX: boom] / [SOUND: scratch]
    const sfxMatch = line.match(/^\[(?:SFX|SOUND)\s*:\s*([^\]]+)\]$/i);
    if (sfxMatch) {
      const key = sfxMatch[1].trim().toLowerCase();
      const mapped = SFX_TAG_MAP[key];
      if (mapped) pendingSfx = mapped;
      continue;
    }

    // [WAIT: 1.5] or [DELAY: 2s] or [PAUSE: 1]
    const waitMatch = line.match(/^\[(?:WAIT|DELAY|PAUSE)\s*:\s*([0-9.]+)\s*s?\]$/i);
    if (waitMatch) {
      const val = parseFloat(waitMatch[1]);
      if (!Number.isNaN(val) && val >= 0) pendingDelay = Math.min(val, 10);
      continue;
    }

    // [TYPING]
    if (/^\[TYPING\]$/i.test(line)) {
      pendingTyping = true;
      continue;
    }

    // [IMG: filename.jpg] or [IMG: filename.jpg | Caption]
    const imgMatch = line.match(/^\[(?:IMG|IMAGE|PHOTO)\s*:\s*([^\]]+)\]$/i);
    if (imgMatch) {
      const parts = imgMatch[1].split('|').map((s) => s.trim());
      const src = parts[0] || 'photo.jpg';
      const label = parts[1] || src.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
      const url = /^https?:\/\/|^data:|^preset:/i.test(src)
        ? src
        : `preset:photo-${label.toLowerCase().replace(/\s+/g, '-')}`;

      const nextLine = stripMarkdownNoise(
        lines.slice(i + 1).find((l) => l.trim().length > 0 && !l.trim().startsWith('```')) ?? '',
      );
      if (/^([^:]{1,28}):\s*(.+)$/.test(nextLine)) {
        pendingImage = { url, label };
      } else {
        if (!currentThread) ensureThread('Alex', true);
        const lastRole: SenderRole =
          currentThread!.messages.length > 0
            ? currentThread!.messages[currentThread!.messages.length - 1].role
            : 'sender';
        currentThread!.messages.push({
          id: uid('msg'),
          role: lastRole,
          text: '',
          imageUrl: url,
          imageLabel: label,
          delaySec: pendingDelay,
          showTyping: pendingTyping || undefined,
        });
        pendingDelay = undefined;
        pendingTyping = false;
      }
      continue;
    }

    // Speaker line: A: ..., B: ..., Me: ..., Them: ..., Name: ...
    const speakerMatch = line.match(/^([^:]{1,28}):\s*(.+)$/);
    let role: SenderRole = 'sender';
    let text = stripOuterQuotes(line);

    if (speakerMatch) {
      const rawSpeaker = speakerMatch[1].replace(/\*\*/g, '').trim();
      const speakerLower = rawSpeaker.toLowerCase();
      text = stripOuterQuotes(speakerMatch[2]);

      if (['a', 'me', 'sender', 'blue', 'you', 'right', '1'].includes(speakerLower)) {
        role = 'sender';
      } else if (['b', 'them', 'receiver', 'gray', 'grey', 'left', '2'].includes(speakerLower)) {
        role = 'receiver';
      } else {
        const existing = currentThread as ChatThread | null;
        const hasAnyMessages = Boolean(existing && existing.messages.length > 0);
        if (!hasAnyMessages && !firstCustomSpeakerLower && (!existing || threadAutoNamed)) {
          // If the script uses two custom names (e.g. "Alex: hi" / "Maya: hey"), map 2nd custom speaker to Contact
          firstCustomSpeakerLower = speakerLower;
          role = 'receiver';
          if (!existing) {
            ensureThread(rawSpeaker, false);
          } else if (threadAutoNamed) {
            existing.contactName = rawSpeaker;
            existing.avatarInitial = initialFromName(rawSpeaker);
            threadAutoNamed = false;
          }
        } else if (firstCustomSpeakerLower && speakerLower !== firstCustomSpeakerLower) {
          role = 'sender';
        } else {
          role = 'receiver';
          if (!existing) {
            ensureThread(rawSpeaker, false);
          } else if (threadAutoNamed) {
            existing.contactName = rawSpeaker;
            existing.avatarInitial = initialFromName(rawSpeaker);
            threadAutoNamed = false;
          }
        }
      }
    } else {
      warnings.push(`Line ${i + 1}: no "A:" or "B:" prefix found — added as Sender.`);
    }

    if (!currentThread) ensureThread('Alex', true);

    const msg: ChatMessage = {
      id: uid('msg'),
      role,
      text,
      imageUrl: pendingImage?.url,
      imageLabel: pendingImage?.label,
      delaySec: pendingDelay,
      showTyping: pendingTyping || undefined,
      sfxStinger: pendingSfx,
      voiceTone: pendingTone,
      mood: pendingMood,
      voiceId: pendingVoice,
    };

    currentThread!.messages.push(msg);
    pendingDelay = undefined;
    pendingTyping = false;
    pendingImage = undefined;
    pendingSfx = undefined;
    pendingTone = undefined;
    pendingMood = undefined;
    pendingVoice = undefined;
  }

  const nonEmptyThreads = threads.filter((t) => t.messages.length > 0);

  // Auto-assign a distinct voice per unique contact name (keep same contact name on the same voice across scenes)
  const contactVoiceMap = new Map<string, string>();
  const usedVoices = new Set<string>(['adam']);
  for (const t of nonEmptyThreads) {
    const key = t.contactName.trim().toLowerCase();
    if (t.voiceId) {
      contactVoiceMap.set(key, t.voiceId);
      usedVoices.add(t.voiceId.toLowerCase());
    }
  }
  for (const t of nonEmptyThreads) {
    if (t.voiceId) continue;
    const key = t.contactName.trim().toLowerCase();
    const existing = contactVoiceMap.get(key);
    if (existing) {
      t.voiceId = existing;
    } else {
      const assigned = pickDistinctVoiceForContact(t.contactName, usedVoices);
      t.voiceId = assigned;
      contactVoiceMap.set(key, assigned);
      usedVoices.add(assigned.toLowerCase());
    }
  }

  const messageCount = nonEmptyThreads.reduce((sum, t) => sum + t.messages.length, 0);

  return {
    threads: nonEmptyThreads,
    messageCount,
    warnings,
  };
}

export function serializeThreadsToScript(threads: ChatThread[]): string {
  return threads
    .map((thread) => {
      const header = thread.voiceId
        ? `[CHAT: ${thread.contactName} | voice=${thread.voiceId}]`
        : `[CHAT: ${thread.contactName}]`;
      const lines = [header];
      for (const m of thread.messages) {
        if (m.delaySec !== undefined && m.delaySec > 0) {
          lines.push(`[WAIT: ${m.delaySec}]`);
        }
        if (m.showTyping) {
          lines.push('[TYPING]');
        }
        if (m.voiceId) {
          lines.push(`[VOICE: ${m.voiceId}]`);
        }
        if (m.voiceTone && m.voiceTone !== 'auto') {
          lines.push(`[TONE: ${m.voiceTone}]`);
        }
        if (m.mood && m.mood !== 'auto') {
          lines.push(`[MOOD: ${m.mood}]`);
        }
        if (m.sfxStinger && m.sfxStinger !== 'none') {
          lines.push(`[SFX: ${SFX_TO_SHORT_TAG[m.sfxStinger] || m.sfxStinger}]`);
        }
        if (m.imageUrl) {
          lines.push(`[IMG: ${m.imageLabel || 'photo.jpg'}]`);
        }
        if (m.text.trim()) {
          lines.push(`${m.role === 'sender' ? 'A' : 'B'}: ${m.text}`);
        }
      }
      return lines.join('\n');
    })
    .join('\n\n');
}
