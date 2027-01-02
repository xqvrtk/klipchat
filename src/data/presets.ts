import type {
  ChatTheme,
  CustomThemeColors,
  ElevenLabsModelId,
  MessageSfxId,
  MusicTrackId,
  SfxPackId,
  StudioProject,
} from '../types/klipchat';

export interface RealParkourClip {
  id: string;
  name: string;
  biome: string;
  videoUrl: string;
  posterUrl: string;
}

export const PARKOUR_CLIPS: RealParkourClip[] = [
  {
    id: 'city-slime',
    name: 'City Slime Track',
    biome: '1080p · 60fps',
    videoUrl: '/media/parkour/city-slime.mp4',
    posterUrl: '/media/parkour/city-slime.jpg',
  },
  {
    id: 'magma-pit',
    name: 'Magma Glow Pit',
    biome: '1080p · 60fps',
    videoUrl: '/media/parkour/magma-pit.mp4',
    posterUrl: '/media/parkour/magma-pit.jpg',
  },
  {
    id: 'sandstone-ice',
    name: 'Sandstone Ice',
    biome: '1080p · 60fps',
    videoUrl: '/media/parkour/sandstone-ice.mp4',
    posterUrl: '/media/parkour/sandstone-ice.jpg',
  },
  {
    id: 'deepslate-tunnel',
    name: 'Deepslate Tunnel',
    biome: '1080p · 60fps',
    videoUrl: '/media/parkour/deepslate-tunnel.mp4',
    posterUrl: '/media/parkour/deepslate-tunnel.jpg',
  },
];

export const SFX_PACKS: Array<{ id: SfxPackId; label: string }> = [
  { id: 'auto', label: 'Auto (Match Messenger)' },
  { id: 'imessage', label: 'iMessage Swoop & Pop' },
  { id: 'whatsapp', label: 'WhatsApp Tick & Pop' },
  { id: 'instagram', label: 'Instagram Glass Pluck' },
  { id: 'minimal', label: 'Minimal Crisp Tap' },
];

export const VIRAL_SFX_STINGERS: Array<{ id: MessageSfxId; label: string; shortLabel: string; tag: string }> = [
  { id: 'none', label: 'None (Normal pop)', shortLabel: 'None', tag: '' },
  { id: 'vine-boom', label: 'Vine Boom (50Hz Viral)', shortLabel: 'Boom', tag: 'boom' },
  { id: 'sub-thud', label: 'Sub Thud (Tight Punch)', shortLabel: 'Thud', tag: 'thud' },
  { id: 'dramatic-hit', label: 'Dramatic Tension Hit', shortLabel: 'Hit', tag: 'hit' },
  { id: 'record-scratch', label: 'Record Scratch', shortLabel: 'Scratch', tag: 'scratch' },
  { id: 'whoosh', label: 'Fast Cut Whoosh', shortLabel: 'Whoosh', tag: 'whoosh' },
  { id: 'glitch-zap', label: 'Horror Glitch Zap', shortLabel: 'Glitch', tag: 'glitch' },
  { id: 'ding', label: 'Bright Plot Ding', shortLabel: 'Ding', tag: 'ding' },
];

export const DEFAULT_CUSTOM_THEME: CustomThemeColors = {
  cardBg: '#0E1015',
  headerBg: '#191C24',
  sentBg: '#0060CC',
  sentText: '#FFFFFF',
  recvBg: '#272A34',
  recvText: '#FFFFFF',
  bubbleRadius: 24,
};

export const VOICE_MODELS: Array<{
  id: ElevenLabsModelId;
  label: string;
}> = [
  { id: 'eleven_v3', label: 'Eleven v3 (best — shouts & emotions)' },
  { id: 'eleven_multilingual_v2', label: 'Multilingual v2 (classic)' },
  { id: 'eleven_turbo_v2_5', label: 'Turbo v2.5 (fast & cheaper)' },
  { id: 'eleven_flash_v2_5', label: 'Flash v2.5 (lowest latency)' },
];

export const KLIPCHAT_AI_SCRIPT_PROMPT = `Write a viral 45–60 second vertical texting-story script formatted strictly for KlipChat.

FORMAT RULES (follow exactly, no markdown bold, no bullets, no stage directions):
- Start each chat thread with: [CHAT: Contact Name] (or [CHAT: Contact Name | voice=brian] to pick a character voice: adam, jessica, brian, chris, eric, sarah, laura, liam, matilda)
- Prefix every message from the main person (right side / blue) with: A:
- Prefix every reply from the contact (left side / gray) with: B:
- Keep lines short and punchy (3–12 words each) for fast Shorts retention.
- Write shouted or panicked lines/words in ALL CAPS with !? — KlipChat automatically shouts them with Eleven v3.
- Optional tags on their own line before a message:
  [TYPING]            -> shows typing dots before the next message
  [WAIT: 1.0]         -> adds a 1-second dramatic pause
  [VOICE: brian]      -> overrides the voice for just the next message (great when a 3rd person grabs the phone)
  [TONE: shout]       -> forces shouting or [TONE: whisper] for suspenseful whispers
  [MOOD: crying]      -> sets the reactive mascot face (smug | cool | happy | angry | shocked | worried | crying | skeptical | sad | eyeroll)
  [SFX: boom]         -> fires a viral stinger (boom | thud | hit | scratch | whoosh | glitch | ding)
  [IMG: photo.jpg | Short Caption]  -> attaches a photo bubble (starts a fresh page in Compact mode)

STORY RULES:
- First line (0:00) MUST be an instant absurd/high-stakes hook.
- Build tension fast, add a second chat cut ([CHAT: Contact Name]) around the midpoint if the story switches chats, and end on a sharp cliffhanger twist.
- Output ONLY the raw script inside a plain text block so I can paste it straight into KlipChat.

TOPIC: [replace this with your story idea]`;

export interface PollOption {
  key: 'auto_subtitles' | 'ai_story_writer' | 'batch_export' | 'custom_sound_pack' | 'voice_cloning';
  code: string;
  label: string;
  description: string;
}

export const FEATURE_POLL_OPTIONS: PollOption[] = [
  {
    key: 'batch_export',
    code: 'F-01',
    label: '1-Hour Parkour Auto-Slicer & Biome Cuts',
    description: 'Drop one long Minecraft or GTA video and auto-assign fresh non-repeating 60s segments per Short.',
  },
  {
    key: 'ai_story_writer',
    code: 'F-02',
    label: 'Built-In Drama Hook & Cliffhanger Generator',
    description: 'Generate ready-to-render A/B scripts with 2-second hooks, photo drops, and Part 2 twists right in Studio.',
  },
  {
    key: 'custom_sound_pack',
    code: 'F-03',
    label: 'Discord DM, Tinder & Lock-Screen Notification Themes',
    description: 'Unlock viral Discord server chats, dating-app matches, and stacked iOS lock-screen notification hooks.',
  },
  {
    key: 'voice_cloning',
    code: 'F-04',
    label: '1-Click Voice Cloning & Multi-Language Auto-Dub',
    description: 'Clone any character voice from a 10-second clip and auto-dub finished Shorts into Spanish, French & Portuguese.',
  },
  {
    key: 'auto_subtitles',
    code: 'F-05',
    label: 'Multi-Part Series Splitter (Part 1 / 2 / 3 Export)',
    description: 'Automatically split long 3-minute scripts into three linked vertical exports with cliffhanger cuts.',
  },
];

export const THEME_META: Record<
  ChatTheme,
  {
    name: string;
    shortName: string;
    accentColor: string;
    description: string;
  }
> = {
  imessage: {
    name: 'iMessage',
    shortName: 'iMessage',
    accentColor: '#0A84FF',
    description: 'Classic Apple blue & dark gray tails with FaceTime header.',
  },
  whatsapp: {
    name: 'WhatsApp',
    shortName: 'WhatsApp',
    accentColor: '#00A884',
    description: 'Emerald green sent bubbles, timestamps & double blue checks.',
  },
  instagram: {
    name: 'Instagram DM',
    shortName: 'Instagram',
    accentColor: '#8B5CF6',
    description: 'Gradient violet-blue DM pills with IG video & phone bar.',
  },
  snapchat: {
    name: 'Snapchat',
    shortName: 'Snapchat',
    accentColor: '#FFFC00',
    description: 'Red ME / blue THEM vertical bar chat feed with Snap header.',
  },
  custom: {
    name: 'Custom',
    shortName: 'Custom',
    accentColor: '#0060CC',
    description: 'Dial in your own card, header, and bubble colors.',
  },
};

export const MUSIC_TRACKS: Array<{
  id: Exclude<MusicTrackId, 'custom'>;
  name: string;
  mood: string;
}> = [
  { id: 'dramatic-piano', name: 'Midnight Piano', mood: 'Somber & gripping' },
  { id: 'suspense-pulse', name: 'Dark Tension Pulse', mood: 'Mystery & twist' },
  { id: 'lofi-chill', name: 'Late Night Lo-Fi', mood: 'Chill storytime' },
  { id: 'none', name: 'No Music (Dry Mix)', mood: 'Voices + Booms only' },
];

export interface CuratedVoice {
  id: string;
  elevenLabsId: string;
  label: string;
  gender: 'Male' | 'Female' | 'Neutral';
  style: string;
  requiresPaidLibrary?: boolean;
}

export const CURATED_VOICES: CuratedVoice[] = [
  { id: 'adam', elevenLabsId: 'pNInz6obpgDQGcFmaJgB', label: 'Adam — Viral Narrator', gender: 'Male', style: 'Iconic deep Shorts male' },
  { id: 'jessica', elevenLabsId: 'cgSgspJ2msm6clMCkdW9', label: 'Jessica — Expressive Girl', gender: 'Female', style: 'Bright young viral female' },
  { id: 'amir', elevenLabsId: 'CUvmi6RSy4BQr6vnMyEw', label: 'Amir — Indian Guy #1 (Starter+)', gender: 'Male', style: 'ElevenLabs Voice Library Amir', requiresPaidLibrary: true },
  { id: 'amir-hyped', elevenLabsId: 'r1KmysJdVYZjJCm4mL3b', label: 'Amir — Indian Guy #2 (Starter+)', gender: 'Male', style: 'ElevenLabs Voice Library Amir', requiresPaidLibrary: true },
  { id: 'eric', elevenLabsId: 'cjVigY5qzO86Huf0OWal', label: 'Eric — Smooth, Trustworthy', gender: 'Male', style: 'Natural young male' },
  { id: 'chris', elevenLabsId: 'iP95p4xoKVk53GoZ742B', label: 'Chris — Charming, Casual', gender: 'Male', style: 'Down-to-earth guy' },
  { id: 'sarah', elevenLabsId: 'EXAVITQu4vr4xnSDxMaL', label: 'Sarah — Soft & Calm', gender: 'Female', style: 'Warm conversational female' },
  { id: 'brian', elevenLabsId: 'nPczCjzI2devNBz1zQrb', label: 'Brian — Deep Dramatic', gender: 'Male', style: 'Low suspense narrator' },
  { id: 'laura', elevenLabsId: 'FGY2WhTYpPnrIDTdsKH5', label: 'Laura — Upbeat Sassy', gender: 'Female', style: 'Energetic reactions' },
  { id: 'liam', elevenLabsId: 'TX3LPaxmHKxFdv7VOQHJ', label: 'Liam — Energetic Guy', gender: 'Male', style: 'Fast storyteller' },
  { id: 'matilda', elevenLabsId: 'XrExE9yKIg1WjnnlVkGX', label: 'Matilda — Warm Clear', gender: 'Female', style: 'Clean modern tone' },
];

export const SAMPLE_SCRIPTS: Array<{ name: string; tag: string; script: string }> = [
  {
    name: 'The Stolen Safe (Viral Comedy)',
    tag: 'Comedy',
    script: `[CHAT: Unknown]
[IMG: stolen-safe.jpg | Gray Keypad Safe]
B: LOOK WHAT FOLLOWED ME HOME 😈
B: i carried your safe right out of your house lil bro
[SFX: boom]
B: give me the code or i'm cutting it open 😤
A: oh you don't have to cut it
A: it's 1-2-3-4
B: YOUR CODE IS 1234?? 💀
A: nobody's ever wanted to open it
B: why not?? 🤨
A: just don't open it indoors 🙏
A: or near anything you love
B: is it a BOMB?
A: lol no
[SFX: boom]
A: a bomb would be fine
B: bro stop 😂
A: you got any pets?
B: a cat. why
A: what's her name
B: princess
[SFX: boom]
A: aw. i'll remember her 🙁
B: STOP DOING THAT 😡
B: I'M NOT SCARED!!
[IMG: safe-blanket.jpg | Safe in Blankets & Beanie]
B: that's just so it doesn't get scratched 😤
A: you put a beanie on it
B: IT'S A COLD GARAGE 😡
A: wait how'd you carry it out? with your bare hands?
B: YES WITH MY HANDS
A: are your fingers tingly?
[SFX: boom]
B: no... wait... maybe?? 😳
[IMG: oven-mitts.jpg | Goggles & Red Oven Mitts]
B: THESE ARE FOR GRIP 😤
A: how are you even texting in oven mitts?
[SFX: boom]
B: WITH MY NOSE 😤
B: OK THAT'S IT I'M BRINGING IT BACK!!
A: nah you stole it fair and square 👍
[SFX: boom]
B: $2,000 AND I CARRY IT UP MYSELF 😭
A: deal 🤝
[IMG: open-safe-cash.jpg | $400,000 Cash Inside]
[SFX: boom]
B: THAT'S JUST MONEY?!
A: $400,000. well $402,000 now 🤷
B: I HAD THE CODE 😭
A: and oven mitts 💀`,
  },
  {
    name: 'Max in the Car (2-Part Viral)',
    tag: 'Drama',
    script: `[CHAT: Julie ❤️]
A: Babe where's our dog Max?
B: I left him in the car why?
A: Wait, how long ago?
B: I think it's been 10 minutes
B: nothing crazy
B: I'll just go pick him up in a bit
A: ARE YOU CRAZY!?
A: IT'S 2PM AND IT'S VERY HOT OUTSIDE!
B: And?
B: It's not like I left him there for an hour 🤷🏽‍♀️
A: Please go IMMEDIATELY and get him out of the car
B: Okay

[CHAT: Julie ❤️]
A: Sorry I yelled yesterday, but what you did was dangerous...
B: No you are just exaggerating
A: Wait... I just got home
B: Ok and?
[IMG: empty-bowl.jpg | Kitchen counter]
A: DID YOU FEED MAX CHOCOLATE ICE CREAM!?`,
  },
  {
    name: 'Check the Window (3AM Horror)',
    tag: 'Thriller',
    script: `[CHAT: Alex (Roommate)]
A: Bro why are you standing outside in the driveway??
B: What are you talking about?
B: I'm at my parents' house 2 hours away
A: Stop messing with me, I literally see your red hoodie
[IMG: driveway-cam.jpg | Front Porch Cam]
B: Lock the back door right now.
B: DO NOT look at the window again.

[CHAT: 911 Dispatch | voice=brian]
A: Someone is tapping on my bedroom glass from outside
B: Stay quiet. Officers are 90 seconds from your address.`,
  },
  {
    name: 'Amir — Uber Eats (Comedy)',
    tag: 'Comedy',
    script: `[CHAT: Amir (Uber Eats)]
B: Hello sir, I am Amir. I have your McDonald's order.
A: Awesome thanks, just leave it at the front door!
B: Sir I see you only tipped 2 dollar.
A: Bro the restaurant is 4 minutes away??
[SFX: scratch]
B: Sir I am sitting in your driveway eating your fries right now.
[SFX: boom]
A: AMIR DO NOT TOUCH MY BIG MAC
B: Send 50 dollar tip in 10 seconds or the burger is next sir.`,
  },
  {
    name: 'Wrong Number Billionaire',
    tag: 'Comedy',
    script: `[CHAT: Unknown Number]
B: Hey the yacht is fueled at Pier 4, don't be late
A: Sir I eat instant ramen for dinner
B: Wait who is this?
A: Someone who is definitely available at Pier 4
B: Honestly respect the hustle. Bring a jacket.`,
  },
];

export function createDefaultProject(): StudioProject {
  return {
    id: 'default-story',
    title: 'Where is Max?',
    theme: 'imessage',
    appearance: 'dark',
    overlayLayout: 'floating',
    compactCard: false,
    mascotAvatars: true,
    customTheme: { ...DEFAULT_CUSTOM_THEME },
    exportResolution: '1080p',
    exportFps: 30,
    threads: [
      {
        id: 'thread-1',
        contactName: 'Julie ❤️',
        avatarInitial: 'J',
        avatarColor: '#7A7A80',
        subtitle: 'iMessage',
        voiceId: 'jessica',
        messages: [
          { id: 'm1', role: 'sender', text: "Babe where's our dog Max?" },
          { id: 'm2', role: 'receiver', text: 'I left him in the car why?', showTyping: true },
          { id: 'm3', role: 'sender', text: 'Wait, how long ago?' },
          { id: 'm4', role: 'receiver', text: "I think it's been 10 minutes" },
          { id: 'm5', role: 'receiver', text: 'nothing crazy' },
          { id: 'm6', role: 'sender', text: 'ARE YOU CRAZY!?', sfxStinger: 'dramatic-hit' },
          { id: 'm7', role: 'sender', text: "IT'S 2PM AND IT'S VERY HOT OUTSIDE!" },
          { id: 'm8', role: 'receiver', text: "It's not like I left him there for an hour 🤷🏽‍♀️" },
          { id: 'm9', role: 'sender', text: 'Please go IMMEDIATELY and get him out' },
          { id: 'm10', role: 'receiver', text: 'Okay' },
        ],
      },
      {
        id: 'thread-2',
        contactName: 'Julie ❤️',
        avatarInitial: 'J',
        avatarColor: '#7A7A80',
        subtitle: 'iMessage',
        voiceId: 'jessica',
        messages: [
          { id: 'm11', role: 'sender', text: 'Wait... I just got home' },
          { id: 'm12', role: 'receiver', text: 'Ok and?' },
          {
            id: 'm13',
            role: 'sender',
            text: 'DID YOU FEED MAX ICE CREAM!?',
            imageLabel: 'Kitchen Counter',
            imageUrl: 'preset:photo-icecream',
            sfxStinger: 'vine-boom',
          },
        ],
      },
    ],
    timing: {
      pace: 'normal',
      baseDelaySec: 0.55,
      secPerChar: 0.042,
      typingDurationSec: 0.65,
      typingMode: 'receiver',
      maxBubblesPerPage: 6,
      chatSwitchPauseSec: 1.1,
    },
    audio: {
      voicesEnabled: true,
      voiceModel: 'eleven_v3',
      voiceEngineV3Migrated: true,
      voiceStyle: 'dramatic',
      senderVoiceStyle: 'dramatic',
      receiverVoiceStyle: 'dramatic',
      senderVoice: 'adam',
      receiverVoice: 'jessica',
      voiceRate: 1.0,
      voiceVolume: 0.95,
      sfxEnabled: true,
      messagePopsEnabled: true,
      autoBoom: false,
      sfxVolume: 0.72,
      sfxPack: 'auto',
      sceneCutSfx: true,
      musicTrack: 'dramatic-piano',
      musicVolume: 0.28,
      musicDuckRatio: 0.28,
    },
    background: {
      preset: 'custom',
      customVideoUrl: '/media/parkour/city-slime.mp4',
      customVideoName: 'City Slime Track',
      videoStartOffsetSec: 0,
      dimOpacity: 0.14,
      blurPx: 0,
      speed: 1.0,
    },
    updatedAt: Date.now(),
  };
}
