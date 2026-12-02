// 箱庭・関係性・会話・ニュースの型定義
import type { EmotionIconType, EmotionType } from './character';

export type RelationshipStatus =
  | 'stranger'      // 初対面
  | 'acquaintance'  // 知り合い
  | 'friend'        // 友達
  | 'best_friend'   // 大親友
  | 'crush'         // 気になる相手
  | 'awkward'       // ちょっと気まずい
  | 'rival';        // ライバル

export interface RelationshipData {
  key: string; // `${minId}__${maxId}`
  residentAId: string;
  residentBId: string;
  affinity: number; // -100 .. 100
  status: RelationshipStatus;
  talkCount: number;
  lastTalkedAt: number;
}

export type NewsCategory = 'conversation' | 'relationship' | 'headline' | 'action';

export interface NewsLogItem {
  id: string;
  timestamp: number;
  category: NewsCategory;
  title: string;
  body: string;
  residentIds: string[];
  affinityDelta?: number;
}

export interface DialogueLine {
  speakerId: string;
  text: string;
  emotion: EmotionType;
  icon: EmotionIconType;
  durationMs: number;
}

export interface ConversationScript {
  id: string;
  residentAId: string;
  residentBId: string;
  topic: string;
  lines: DialogueLine[];
  affinityDelta: number;
  summary: string;
}

export interface SpeechBubbleOverlay {
  residentId: string;
  speakerName: string;
  text: string;
  emotion: EmotionType;
  screenX: number; // 0..100 (%) または px
  screenY: number;
  visible: boolean;
}

export type IslandEnvironmentMode = 'island' | 'room';

export type SpeechVoiceMode = 'tts' | 'mumble';

export interface SpeechSettings {
  enabled: boolean;
  volume: number; // 0 .. 1
  voiceMode: SpeechVoiceMode;
}

export interface GeneratorConfig {
  mode: 'template' | 'external_placeholder';
  endpointUrl: string;
  modelName: string;
}

export interface SaveDataPayload {
  version: number;
  exportedAt: number;
  residents: import('./character').ResidentData[];
  relationships: Record<string, RelationshipData>;
  newsLog: NewsLogItem[];
  speechSettings: SpeechSettings;
}
