// 初期プリセット住人（4名）とランダム住人生成ユーティリティ
import type { ResidentData } from '../types/character';
import {
  CHEEK_STYLE_OPTIONS,
  CLOTH_PALETTE,
  EYEBROW_STYLE_OPTIONS,
  EYE_STYLE_OPTIONS,
  FACE_SHAPE_OPTIONS,
  GLASSES_STYLE_OPTIONS,
  HAIR_PALETTE,
  HAIR_STYLE_OPTIONS,
  MOUTH_STYLE_OPTIONS,
  NOSE_STYLE_OPTIONS,
  OUTFIT_PATTERN_OPTIONS,
  PERSONALITY_OPTIONS,
  SKIN_PALETTE,
} from './styleOptions';

export function createPresetResidents(): ResidentData[] {
  const now = Date.now();
  return [
    {
      id: 'res_haruka',
      name: 'ハルカ',
      nickname: 'ハルちゃん',
      bio: '島のカフェ巡りと朝ランが日課の元気印！',
      favoriteFood: 'いちごショートケーキ',
      personality: {
        type: 'energetic',
        energy: 92,
        kindness: 80,
        uniqueness: 64,
      },
      voice: { pitch: 1.65, rate: 1.38 },
      body: {
        skinColor: '#ffe0c6',
        faceShape: 'round',
        faceWidth: 1.02,
        faceLength: 0.96,
        height: 0.95,
        weight: 0.94,
      },
      hair: {
        style: 'bob',
        color: '#8c5531',
      },
      outfit: {
        pattern: 'border',
        primaryColor: '#ff6b6b',
        secondaryColor: '#fff8f0',
        pantsColor: '#3b6ca8',
        shoeColor: '#e74c3c',
      },
      face: {
        eyebrows: { style: 'arch', y: 0.1, spacing: 1.0, size: 1.0, angle: 6, color: '#6b3e22' },
        eyes: { style: 'sparkle', y: 0.05, spacing: 1.02, size: 1.15, angle: 0, color: '#3b2416' },
        nose: { style: 'button', y: -0.05, size: 0.9 },
        mouth: { style: 'open_smile', y: -0.1, size: 1.08, color: '#d9485b' },
        cheeks: { style: 'round', y: -0.05, spacing: 1.05, size: 1.05, color: '#ff7c98', opacity: 0.52 },
        glasses: { style: 'none', y: 0, size: 1.0, color: '#333333' },
      },
      facePaintDataUrl: null,
      createdAt: now - 40000,
      updatedAt: now - 40000,
    },
    {
      id: 'res_ren',
      name: 'レン',
      nickname: 'レンくん',
      bio: '読書とコーヒーと星観察が好きなクール系エンジニア。',
      favoriteFood: '特製カレーライス',
      personality: {
        type: 'cool',
        energy: 54,
        kindness: 68,
        uniqueness: 76,
      },
      voice: { pitch: 1.12, rate: 1.26 },
      body: {
        skinColor: '#f7cfa9',
        faceShape: 'long',
        faceWidth: 0.94,
        faceLength: 1.08,
        height: 1.12,
        weight: 0.92,
      },
      hair: {
        style: 'sidepart',
        color: '#232023',
      },
      outfit: {
        pattern: 'suit',
        primaryColor: '#34495e',
        secondaryColor: '#4d96ff',
        pantsColor: '#253342',
        shoeColor: '#1f2328',
      },
      face: {
        eyebrows: { style: 'straight', y: 0.08, spacing: 0.96, size: 1.05, angle: -4, color: '#222222' },
        eyes: { style: 'sharp', y: 0.02, spacing: 0.98, size: 0.95, angle: 5, color: '#1b263b' },
        nose: { style: 'line', y: 0.0, size: 1.05 },
        mouth: { style: 'smile', y: -0.08, size: 0.92, color: '#a84a4a' },
        cheeks: { style: 'none', y: 0, spacing: 1.0, size: 1.0, color: '#ff8fa3', opacity: 0.35 },
        glasses: { style: 'square', y: 0.02, size: 1.02, color: '#222831' },
      },
      facePaintDataUrl: null,
      createdAt: now - 30000,
      updatedAt: now - 30000,
    },
    {
      id: 'res_momo',
      name: 'モモ',
      nickname: 'モモっち',
      bio: '雲を眺めて詩を書くのが趣味のふんわり系住人。',
      favoriteFood: 'ふわふわパンケーキ',
      personality: {
        type: 'romantic',
        energy: 64,
        kindness: 90,
        uniqueness: 84,
      },
      voice: { pitch: 1.85, rate: 1.28 },
      body: {
        skinColor: '#ffebda',
        faceShape: 'oval',
        faceWidth: 0.98,
        faceLength: 1.0,
        height: 0.9,
        weight: 0.9,
      },
      hair: {
        style: 'twintail',
        color: '#e877a8',
      },
      outfit: {
        pattern: 'stars',
        primaryColor: '#ec6ead',
        secondaryColor: '#ffe066',
        pantsColor: '#7b5ea7',
        shoeColor: '#f78fb3',
      },
      face: {
        eyebrows: { style: 'worried', y: 0.14, spacing: 1.05, size: 0.95, angle: 10, color: '#b54c7b' },
        eyes: { style: 'droopy', y: 0.0, spacing: 1.05, size: 1.18, angle: -4, color: '#5c2a4a' },
        nose: { style: 'round', y: -0.06, size: 0.82 },
        mouth: { style: 'cat', y: -0.1, size: 1.02, color: '#d6456b' },
        cheeks: { style: 'oval', y: -0.08, spacing: 1.06, size: 1.15, color: '#ff7096', opacity: 0.56 },
        glasses: { style: 'none', y: 0, size: 1.0, color: '#555555' },
      },
      facePaintDataUrl: null,
      createdAt: now - 20000,
      updatedAt: now - 20000,
    },
    {
      id: 'res_gonta',
      name: 'ゴンタ',
      nickname: 'ゴンちゃん',
      bio: 'ダジャレとバーベキューで島を盛り上げる頼れる兄貴分！',
      favoriteFood: '特盛やきそば',
      personality: {
        type: 'playful',
        energy: 89,
        kindness: 78,
        uniqueness: 92,
      },
      voice: { pitch: 1.02, rate: 1.34 },
      body: {
        skinColor: '#e2a072',
        faceShape: 'square',
        faceWidth: 1.14,
        faceLength: 0.98,
        height: 1.06,
        weight: 1.24,
      },
      hair: {
        style: 'spiky',
        color: '#4e3425',
      },
      outfit: {
        pattern: 'hoodie',
        primaryColor: '#2ecc71',
        secondaryColor: '#ffd166',
        pantsColor: '#4a5568',
        shoeColor: '#d35400',
      },
      face: {
        eyebrows: { style: 'thick', y: 0.08, spacing: 0.96, size: 1.28, angle: -8, color: '#3b2416' },
        eyes: { style: 'happy_arc', y: 0.0, spacing: 1.04, size: 1.12, angle: 0, color: '#2b1b12' },
        nose: { style: 'triangle', y: -0.04, size: 1.22 },
        mouth: { style: 'grin', y: -0.12, size: 1.2, color: '#b03a2e' },
        cheeks: { style: 'blush_lines', y: -0.06, spacing: 1.1, size: 1.0, color: '#ff6b6b', opacity: 0.45 },
        glasses: { style: 'none', y: 0, size: 1.0, color: '#222222' },
      },
      facePaintDataUrl: null,
      createdAt: now - 10000,
      updatedAt: now - 10000,
    },
  ];
}

const RANDOM_NAMES = [
  'ソラ', 'ユイ', 'タクミ', 'カナデ', 'リク', 'ヒナタ', 'ケンジ', 'サクラ',
  'アオイ', 'マコト', 'ミライ', 'コハル', 'ユウト', 'ナナミ', 'ダイチ', 'ツムギ',
];

const RANDOM_FOODS = [
  'たこ焼き', 'メロンパン', 'オムライス', '抹茶パフェ', 'ラーメン',
  'チーズバーガー', 'フルーツタルト', 'おにぎり', 'プリンアラモード',
];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randRange(min: number, max: number, digits = 2): number {
  const v = min + Math.random() * (max - min);
  return Number(v.toFixed(digits));
}

export function createRandomResident(existingCount: number): ResidentData {
  const now = Date.now();
  const name = pick(RANDOM_NAMES) + (existingCount > 8 ? `${existingCount}` : '');
  const personalityMeta = pick(PERSONALITY_OPTIONS);
  const hairColor = pick(HAIR_PALETTE);
  const primaryColor = pick(CLOTH_PALETTE);
  let secondaryColor = pick(CLOTH_PALETTE);
  if (secondaryColor === primaryColor) secondaryColor = '#ffffff';

  return {
    id: `res_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    nickname: `${name}っち`,
    bio: `${personalityMeta.label}な新入り住人。島での新生活にワクワク中！`,
    favoriteFood: pick(RANDOM_FOODS),
    personality: {
      type: personalityMeta.type,
      energy: Math.min(100, Math.max(10, personalityMeta.defaultTraits.energy + Math.round(randRange(-15, 15, 0)))),
      kindness: Math.min(100, Math.max(10, personalityMeta.defaultTraits.kindness + Math.round(randRange(-15, 15, 0)))),
      uniqueness: Math.min(100, Math.max(10, personalityMeta.defaultTraits.uniqueness + Math.round(randRange(-15, 15, 0)))),
    },
    voice: {
      pitch: randRange(1.05, 1.92),
      rate: randRange(1.2, 1.55),
    },
    body: {
      skinColor: pick(SKIN_PALETTE),
      faceShape: pick(FACE_SHAPE_OPTIONS).value,
      faceWidth: randRange(0.88, 1.15),
      faceLength: randRange(0.88, 1.15),
      height: randRange(0.86, 1.18),
      weight: randRange(0.86, 1.22),
    },
    hair: {
      style: pick(HAIR_STYLE_OPTIONS).value,
      color: hairColor,
    },
    outfit: {
      pattern: pick(OUTFIT_PATTERN_OPTIONS).value,
      primaryColor,
      secondaryColor,
      pantsColor: pick(['#34495e', '#3b6ca8', '#5c5470', '#6d4c41', '#2f3640']),
      shoeColor: pick(['#e74c3c', '#2c3e50', '#d35400', '#27ae60', '#8e44ad', '#f1c40f']),
    },
    face: {
      eyebrows: {
        style: pick(EYEBROW_STYLE_OPTIONS).value,
        y: randRange(-0.1, 0.25),
        spacing: randRange(0.88, 1.15),
        size: randRange(0.85, 1.2),
        angle: randRange(-15, 15, 0),
        color: hairColor === '#e6e8ec' ? '#555555' : hairColor,
      },
      eyes: {
        style: pick(EYE_STYLE_OPTIONS).value,
        y: randRange(-0.1, 0.15),
        spacing: randRange(0.9, 1.15),
        size: randRange(0.88, 1.22),
        angle: randRange(-10, 10, 0),
        color: pick(['#222222', '#3b2416', '#1f4e79', '#2e5d4b', '#5b2c6f']),
      },
      nose: {
        style: pick(NOSE_STYLE_OPTIONS).value,
        y: randRange(-0.15, 0.1),
        size: randRange(0.8, 1.2),
      },
      mouth: {
        style: pick(MOUTH_STYLE_OPTIONS).value,
        y: randRange(-0.2, 0.05),
        size: randRange(0.85, 1.2),
        color: pick(['#d9485b', '#c0392b', '#e07a5f', '#a84a4a']),
      },
      cheeks: {
        style: pick(CHEEK_STYLE_OPTIONS).value,
        y: randRange(-0.15, 0.05),
        spacing: randRange(0.95, 1.15),
        size: randRange(0.85, 1.2),
        color: '#ff7597',
        opacity: randRange(0.35, 0.65),
      },
      glasses: {
        style: Math.random() < 0.28 ? pick(GLASSES_STYLE_OPTIONS.filter((g) => g.value !== 'none')).value : 'none',
        y: 0,
        size: randRange(0.92, 1.12),
        color: pick(['#222222', '#c0392b', '#2980b9', '#8e44ad', '#d4ac0d']),
      },
    },
    facePaintDataUrl: null,
    createdAt: now,
    updatedAt: now,
  };
}
