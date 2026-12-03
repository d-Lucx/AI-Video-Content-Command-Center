import { Channel, DayKey } from './types';

export const CHANNEL_HISTORY_ID = 'ch_history_mysteries';
export const CHANNEL_TECH_ID = 'ch_tech_ai_news';

export const CHANNEL_PREVIEW_IMAGES: Record<string, string> = {
  [CHANNEL_HISTORY_ID]: '/src/assets/images/channel_history_archivist_1796309512105.jpg',
  [CHANNEL_TECH_ID]: '/src/assets/images/channel_tech_core_1796309512416.jpg',
};

export function createDefaultChannels(ownerId: string): Omit<Channel, 'createdAt' | 'updatedAt'>[] {
  return [
    {
      id: CHANNEL_HISTORY_ID,
      ownerId,
      name: 'History Mysteries & Visual Storytelling',
      niche: 'History Mysteries & Unsolved Events',
      platforms: ['YouTube Shorts', 'TikTok', 'Instagram Reels'],
      visualStylePreset:
        'Cinematic dark-academia historical documentary, dramatic chiaroscuro candlelight, 35mm film grain, slow dolly push-in, moody atmospheric fog, hyper-detailed period-accurate textures, 9:16 vertical.',
      recurringHost:
        'The Archivist — a mysterious silhouetted historian in a weathered wool coat holding a brass lantern inside a candlelit library of ancient maps and scrolls.',
      storytellingFormula:
        'Cold-open mystery hook (0–3s) → Historical context & twist (3–45s) → Unsolved lingering question (45–60s).',
      useSearchGrounding: false,
      accentTheme: 'amber',
      isDefault: true,
    },
    {
      id: CHANNEL_TECH_ID,
      ownerId,
      name: 'Tech Advancements & AI News',
      niche: 'Breaking AI & Future Tech',
      platforms: ['YouTube Shorts', 'TikTok', 'Instagram Reels'],
      visualStylePreset:
        'Sleek cyberpunk-minimalist tech studio, glowing cyan and amber volumetric lighting, macro shots of neural processors and holographic interfaces, smooth gimbal camera motion, crisp ultra-modern aesthetic, 9:16 vertical.',
      recurringHost:
        'A sleek translucent glass-and-chrome humanoid AI core floating above a dark obsidian desk, pulsing with soft blue light waves when speaking.',
      storytellingFormula:
        'Mind-blowing breakthrough stat/demo hook (0–3s) → How it works in plain English (3–40s) → How it changes everyday life next (40–60s).',
      useSearchGrounding: true,
      accentTheme: 'cyan',
      isDefault: true,
    },
  ];
}

export interface DefaultPlannerTemplate {
  dayKey: DayKey;
  dayLabel: string;
  dayOrder: number;
  channelId: string;
  channelName: string;
}

export const DEFAULT_PLANNER_SCHEDULE: DefaultPlannerTemplate[] = [
  {
    dayKey: 'mon',
    dayLabel: 'Monday',
    dayOrder: 1,
    channelId: CHANNEL_HISTORY_ID,
    channelName: 'History Mysteries & Visual Storytelling',
  },
  {
    dayKey: 'tue',
    dayLabel: 'Tuesday',
    dayOrder: 2,
    channelId: CHANNEL_TECH_ID,
    channelName: 'Tech Advancements & AI News',
  },
  {
    dayKey: 'wed',
    dayLabel: 'Wednesday',
    dayOrder: 3,
    channelId: CHANNEL_HISTORY_ID,
    channelName: 'History Mysteries & Visual Storytelling',
  },
  {
    dayKey: 'thu',
    dayLabel: 'Thursday',
    dayOrder: 4,
    channelId: CHANNEL_TECH_ID,
    channelName: 'Tech Advancements & AI News',
  },
  {
    dayKey: 'fri',
    dayLabel: 'Friday',
    dayOrder: 5,
    channelId: CHANNEL_HISTORY_ID,
    channelName: 'History Mysteries & Visual Storytelling',
  },
  {
    dayKey: 'sat',
    dayLabel: 'Saturday',
    dayOrder: 6,
    channelId: CHANNEL_TECH_ID,
    channelName: 'Tech Advancements & AI News',
  },
  {
    dayKey: 'sun',
    dayLabel: 'Sunday',
    dayOrder: 7,
    channelId: CHANNEL_HISTORY_ID,
    channelName: 'History Mysteries & Visual Storytelling',
  },
];

export const EVERGREEN_BROLL_IDEAS: Record<string, string[]> = {
  [CHANNEL_HISTORY_ID]: [
    'Slow dolly push-in across ancient dusty parchment maps under flickering brass lantern glow, 35mm grain, 9:16 vertical.',
    'The Archivist turning a heavy iron-bound ledger page in slow motion inside a candlelit stone archive, 9:16 vertical.',
    'Atmospheric fog drifting over cobblestone medieval alleyway illuminated by warm torchlight, 35mm documentary style, 9:16 vertical.',
  ],
  [CHANNEL_TECH_ID]: [
    'Macro gimbal orbit around an illuminated glass-and-silicon neural processor wafer with cyan data pulses, 9:16 vertical.',
    'Translucent glass-and-chrome humanoid AI core pulsing calmly above an obsidian studio desk with subtle cyan rim light, 9:16 vertical.',
    'Minimalist dark server hall with crisp amber and cyan volumetric light beams moving cleanly through glass racks, 9:16 vertical.',
  ],
};

export const PLANNER_STEPS = [
  { key: 'stepGeneratePackage', label: 'Generate Package' },
  { key: 'stepNotebookMp4', label: 'Create Notebook Short MP4' },
  { key: 'stepFlowClips', label: 'Generate 3 Flow Clips (30 credits) + Free 1080p Upscale' },
  { key: 'stepCapcutAssemble', label: 'Assemble in CapCut' },
  { key: 'stepUploadAiLabel', label: 'Upload & Toggle AI Label' },
] as const;
