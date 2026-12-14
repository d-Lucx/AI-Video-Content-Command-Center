import { Timestamp } from 'firebase/firestore';

export type AccentTheme = 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';

export type TabKey = 'command-center' | 'channels' | 'planner' | 'credits';

export interface Channel {
  id: string;
  ownerId: string;
  name: string;
  niche: string;
  platforms: string[];
  visualStylePreset: string;
  recurringHost: string;
  storytellingFormula: string;
  useSearchGrounding: boolean;
  accentTheme: AccentTheme;
  isDefault: boolean;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface FlowClipPrompt {
  sceneTitle: string;
  modelTag: string;
  durationLabel: string;
  prompt: string;
}

export interface VideoPackage {
  id: string;
  ownerId: string;
  channelId: string;
  channelName: string;
  topic: string;
  isAutoTopic: boolean;
  notebookQueries: string[];
  producerNotes: string;
  flowClip1: FlowClipPrompt;
  flowClip2: FlowClipPrompt;
  flowClip3: FlowClipPrompt;
  uploadTitle: string;
  uploadCaption: string;
  hashtags: string[];
  aiDisclosureReminder: string;
  groundingSources: string[];
  fallbackNotice?: string;
  createdAt?: Timestamp | unknown;
}

export interface CreditState {
  ownerId: string;
  dailyPoolLimit: number;
  dailyCreditsUsed: number;
  firstGenTimestampMs: number;
  dailyResetTimestampMs: number;
  monthlyBonusLimit: number;
  monthlyBonusUsed: number;
  billingCycleDay: number;
  monthlyCycleKey: string;
  notebookDailyLimit: number;
  notebookOverviewsToday: number;
  notebookDateKey: string;
  updatedAt?: Timestamp | unknown;
}

export type CreditActionType =
  | 'veo_lite'
  | 'omni_720p'
  | 'omni_extend'
  | 'upscale_1080p'
  | 'notebook_overview'
  | 'daily_reset'
  | 'monthly_reset';

export type CreditPoolUsed = 'daily' | 'monthly' | 'split' | 'free' | 'notebook';

export interface CreditLog {
  id: string;
  ownerId: string;
  actionType: CreditActionType;
  label: string;
  creditsDelta: number;
  poolUsed: CreditPoolUsed;
  seconds: number;
  notes: string;
  createdAt?: Timestamp | unknown;
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface PlannerDay {
  dayKey: DayKey;
  ownerId: string;
  dayLabel: string;
  dayOrder: number;
  channelId: string;
  channelName: string;
  topicNote: string;
  stepGeneratePackage: boolean;
  stepNotebookMp4: boolean;
  stepFlowClips: boolean;
  stepCapcutAssemble: boolean;
  stepUploadAiLabel: boolean;
  updatedAt?: Timestamp | unknown;
}

export type PastUploadStatus = 'generated' | 'uploaded';

export interface PastUpload {
  id: string;
  ownerId: string;
  channelId: string;
  topicTitle: string;
  normalizedTopicSlug: string;
  keywords: string[];
  status: PastUploadStatus;
  packageId: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface TopicSuggestion {
  topicTitle: string;
  hookAngle: string;
  keywords: string[];
  normalizedTopicSlug: string;
}

