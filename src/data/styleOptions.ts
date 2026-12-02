// 髪型・服・顔パーツ・性格・カラーの選択肢カタログ
import type {
  CheekStyleType,
  EyebrowStyleType,
  EyeStyleType,
  FaceShapeType,
  GlassesStyleType,
  HairStyleType,
  MouthStyleType,
  NoseStyleType,
  OutfitPatternType,
  PersonalityType,
} from '../types/character';

export interface OptionItem<T extends string> {
  value: T;
  label: string;
}

export const FACE_SHAPE_OPTIONS: OptionItem<FaceShapeType>[] = [
  { value: 'round', label: '丸顔' },
  { value: 'oval', label: 'たまご型' },
  { value: 'long', label: '面長' },
  { value: 'square', label: '四角・しっかり' },
  { value: 'triangle', label: '逆三角・シャープ' },
];

export const HAIR_STYLE_OPTIONS: OptionItem<HairStyleType>[] = [
  { value: 'short', label: 'ショート' },
  { value: 'bob', label: 'ボブ' },
  { value: 'long', label: 'ロング' },
  { value: 'spiky', label: 'ツンツン' },
  { value: 'twintail', label: 'ツインテール' },
  { value: 'afro', label: 'アフロ' },
  { value: 'bun', label: 'おだんご' },
  { value: 'sidepart', label: '七三パート' },
  { value: 'mohawk', label: 'モヒカン' },
  { value: 'bald', label: 'スキンヘッド' },
];

export const OUTFIT_PATTERN_OPTIONS: OptionItem<OutfitPatternType>[] = [
  { value: 'solid', label: '無地Tシャツ' },
  { value: 'border', label: 'ボーダー' },
  { value: 'stripe', label: 'ストライプ' },
  { value: 'dots', label: 'みずたま' },
  { value: 'stars', label: 'スター柄' },
  { value: 'check', label: 'チェック柄' },
  { value: 'hoodie', label: 'パーカー風' },
  { value: 'suit', label: 'スーツ＆ネクタイ' },
];

export const EYEBROW_STYLE_OPTIONS: OptionItem<EyebrowStyleType>[] = [
  { value: 'arch', label: 'アーチ' },
  { value: 'straight', label: 'ストレート' },
  { value: 'thick', label: '太眉' },
  { value: 'worried', label: '困り眉' },
  { value: 'sharp', label: 'キリ眉' },
  { value: 'thin', label: '細眉' },
];

export const EYE_STYLE_OPTIONS: OptionItem<EyeStyleType>[] = [
  { value: 'round', label: 'ぱっちり丸目' },
  { value: 'droopy', label: 'たれ目' },
  { value: 'sharp', label: 'つり目' },
  { value: 'half', label: 'ジト目' },
  { value: 'sparkle', label: 'キラキラ目' },
  { value: 'dot', label: 'つぶらな瞳' },
  { value: 'happy_arc', label: '糸目スマイル' },
  { value: 'wide', label: 'くりくりワイド' },
];

export const NOSE_STYLE_OPTIONS: OptionItem<NoseStyleType>[] = [
  { value: 'triangle', label: 'さんかく' },
  { value: 'round', label: 'まる鼻' },
  { value: 'line', label: 'スマートライン' },
  { value: 'button', label: 'ボタン鼻' },
  { value: 'hook', label: 'くっきり鼻' },
];

export const MOUTH_STYLE_OPTIONS: OptionItem<MouthStyleType>[] = [
  { value: 'smile', label: 'にっこり' },
  { value: 'cat', label: 'ねこ口 (ω)' },
  { value: 'small', label: 'おちょぼ口' },
  { value: 'grin', label: 'ニヤリ歯見せ' },
  { value: 'open_smile', label: 'わはは笑顔' },
  { value: 'straight', label: 'むすっと一文字' },
  { value: 'wavy', label: 'ふにゃ口' },
];

export const CHEEK_STYLE_OPTIONS: OptionItem<CheekStyleType>[] = [
  { value: 'none', label: 'なし' },
  { value: 'round', label: 'まるチーク' },
  { value: 'oval', label: 'ふんわり楕円' },
  { value: 'freckles', label: 'そばかす' },
  { value: 'blush_lines', label: 'アニメ照れ線' },
];

export const GLASSES_STYLE_OPTIONS: OptionItem<GlassesStyleType>[] = [
  { value: 'none', label: 'なし' },
  { value: 'round', label: '丸メガネ' },
  { value: 'square', label: 'スクエア' },
  { value: 'sunglasses', label: 'サングラス' },
  { value: 'star', label: 'スターメガネ' },
];

export interface PersonalityMeta {
  type: PersonalityType;
  label: string;
  badgeColor: string;
  description: string;
  defaultTraits: { energy: number; kindness: number; uniqueness: number };
}

export const PERSONALITY_OPTIONS: PersonalityMeta[] = [
  {
    type: 'energetic',
    label: '元気ハツラツ',
    badgeColor: '#ff7849',
    description: 'いつも前向きで声が大きいムードメーカー。',
    defaultTraits: { energy: 92, kindness: 74, uniqueness: 60 },
  },
  {
    type: 'gentle',
    label: 'おっとり癒し',
    badgeColor: '#52c48c',
    description: 'マイペースでみんなを和ませるやさしい存在。',
    defaultTraits: { energy: 45, kindness: 95, uniqueness: 50 },
  },
  {
    type: 'cool',
    label: 'クール理論派',
    badgeColor: '#4c8bf5',
    description: '冷静で知的な観察者。たまにボソッと面白い。',
    defaultTraits: { energy: 55, kindness: 62, uniqueness: 72 },
  },
  {
    type: 'romantic',
    label: 'ロマンチスト',
    badgeColor: '#e86fa5',
    description: '星や音楽や恋バナが大好きな夢見がちタイプ。',
    defaultTraits: { energy: 68, kindness: 84, uniqueness: 85 },
  },
  {
    type: 'playful',
    label: 'お調子者',
    badgeColor: '#f5b027',
    description: 'ボケとツッコミを愛する島のエンターテイナー。',
    defaultTraits: { energy: 88, kindness: 68, uniqueness: 94 },
  },
  {
    type: 'reliable',
    label: 'しっかり者',
    badgeColor: '#7c65e0',
    description: '頼れるまとめ役。予定や整理整頓が得意。',
    defaultTraits: { energy: 72, kindness: 82, uniqueness: 45 },
  },
];

export const SKIN_PALETTE = [
  '#ffe5cf',
  '#ffd5b5',
  '#f5be95',
  '#e2a072',
  '#c47e52',
  '#8f5534',
  '#fff1e4',
  '#f0c8d2',
];

export const HAIR_PALETTE = [
  '#232023',
  '#4e3425',
  '#8c5531',
  '#d7a554',
  '#c8463a',
  '#3566b8',
  '#429972',
  '#8952c4',
  '#e877a8',
  '#e6e8ec',
];

export const CLOTH_PALETTE = [
  '#ff6b6b',
  '#ff9f43',
  '#ffd166',
  '#2ecc71',
  '#2ec4b6',
  '#4d96ff',
  '#6c5ce7',
  '#ec6ead',
  '#34495e',
  '#f8f9fa',
];

export const PAINT_PALETTE = [
  '#ff4d6d',
  '#ff922b',
  '#ffd43b',
  '#51cf66',
  '#339af0',
  '#9775fa',
  '#212529',
  '#ffffff',
];

export function getPersonalityMeta(type: PersonalityType): PersonalityMeta {
  return PERSONALITY_OPTIONS.find((p) => p.type === type) ?? PERSONALITY_OPTIONS[0];
}
