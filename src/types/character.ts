// キャラクター・住人データの型定義

export type EmotionType = 'neutral' | 'happy' | 'angry' | 'sad' | 'surprised';

export type EmotionIconType = 'none' | 'heart' | 'music' | 'anger' | 'sweat' | 'sparkle' | 'chat' | 'sleep';

export type FaceShapeType = 'round' | 'oval' | 'long' | 'square' | 'triangle';

export type HairStyleType =
  | 'short'
  | 'bob'
  | 'long'
  | 'spiky'
  | 'twintail'
  | 'afro'
  | 'bun'
  | 'sidepart'
  | 'mohawk'
  | 'bald';

export type OutfitPatternType =
  | 'solid'
  | 'border'
  | 'stripe'
  | 'dots'
  | 'stars'
  | 'check'
  | 'hoodie'
  | 'suit';

export type EyebrowStyleType = 'arch' | 'straight' | 'thick' | 'worried' | 'sharp' | 'thin';
export type EyeStyleType = 'round' | 'droopy' | 'sharp' | 'half' | 'sparkle' | 'dot' | 'happy_arc' | 'wide';
export type NoseStyleType = 'triangle' | 'round' | 'line' | 'button' | 'hook';
export type MouthStyleType = 'smile' | 'cat' | 'small' | 'grin' | 'open_smile' | 'straight' | 'wavy';
export type CheekStyleType = 'none' | 'round' | 'oval' | 'freckles' | 'blush_lines';
export type GlassesStyleType = 'none' | 'round' | 'square' | 'sunglasses' | 'star';

export type PersonalityType =
  | 'energetic'   // 元気ハツラツ
  | 'gentle'      // おっとり癒し
  | 'cool'        // クール理論派
  | 'romantic'    // ロマンチスト
  | 'playful'     // お調子者
  | 'reliable';   // しっかり者

export interface EyebrowConfig {
  style: EyebrowStyleType;
  y: number;       // -1 .. 1
  spacing: number; // 0.5 .. 1.5
  size: number;    // 0.5 .. 1.6
  angle: number;   // -45 .. 45 (度)
  color: string;
}

export interface EyeConfig {
  style: EyeStyleType;
  y: number;       // -1 .. 1
  spacing: number; // 0.5 .. 1.5
  size: number;    // 0.5 .. 1.6
  angle: number;   // -35 .. 35 (度)
  color: string;
}

export interface NoseConfig {
  style: NoseStyleType;
  y: number;       // -1 .. 1
  size: number;    // 0.5 .. 1.6
}

export interface MouthConfig {
  style: MouthStyleType;
  y: number;       // -1 .. 1
  size: number;    // 0.5 .. 1.6
  color: string;
}

export interface CheekConfig {
  style: CheekStyleType;
  y: number;       // -1 .. 1
  spacing: number; // 0.5 .. 1.5
  size: number;    // 0.5 .. 1.6
  color: string;
  opacity: number; // 0 .. 1
}

export interface GlassesConfig {
  style: GlassesStyleType;
  y: number;       // -1 .. 1
  size: number;    // 0.6 .. 1.5
  color: string;
}

export interface FaceConfig {
  eyebrows: EyebrowConfig;
  eyes: EyeConfig;
  nose: NoseConfig;
  mouth: MouthConfig;
  cheeks: CheekConfig;
  glasses: GlassesConfig;
}

export interface BodyConfig {
  skinColor: string;
  faceShape: FaceShapeType;
  faceWidth: number;  // 0.75 .. 1.3
  faceLength: number; // 0.75 .. 1.35
  height: number;     // 0.75 .. 1.3
  weight: number;     // 0.75 .. 1.35
}

export interface HairConfig {
  style: HairStyleType;
  color: string;
}

export interface OutfitConfig {
  pattern: OutfitPatternType;
  primaryColor: string;
  secondaryColor: string;
  pantsColor: string;
  shoeColor: string;
}

export interface VoiceConfig {
  pitch: number; // 0.5 .. 2.0
  rate: number;  // 0.6 .. 2.2
}

export interface PersonalityTraits {
  type: PersonalityType;
  energy: number;     // 0 .. 100
  kindness: number;   // 0 .. 100
  uniqueness: number; // 0 .. 100
}

export interface ResidentData {
  id: string;
  name: string;
  nickname: string;
  bio: string;
  favoriteFood: string;
  personality: PersonalityTraits;
  voice: VoiceConfig;
  body: BodyConfig;
  hair: HairConfig;
  outfit: OutfitConfig;
  face: FaceConfig;
  facePaintDataUrl: string | null;
  createdAt: number;
  updatedAt: number;
}
