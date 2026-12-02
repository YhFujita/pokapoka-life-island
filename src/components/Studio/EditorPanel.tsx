// キャラメイクスタジオ右側のタブ式編集パネル
import React, { useState } from 'react';
import { Brush, Shirt, Smile, User, Volume2 } from 'lucide-react';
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
} from '../../data/styleOptions';
import { speechService } from '../../engine/speech/SpeechService';
import type { EyeStyleType, ResidentData } from '../../types/character';
import type { SpeechSettings } from '../../types/island';
import { FacePaintCanvas } from './FacePaintCanvas';

// 目の形を一目で比較できるミニSVGプレビューアイコン
const EyeStyleIcon: React.FC<{ styleType: EyeStyleType }> = ({ styleType }) => {
  switch (styleType) {
    case 'round':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <circle cx="18" cy="11" r="8" fill="#fff" stroke="currentColor" strokeWidth="2" />
          <circle cx="18" cy="11" r="4.5" fill="currentColor" />
          <circle cx="16.2" cy="9.2" r="1.5" fill="#fff" />
        </svg>
      );
    case 'droopy':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <path d="M6 10 C12 2, 23 5, 31 15 Q19 20, 6 13 Z" fill="#fff" stroke="currentColor" strokeWidth="2" />
          <circle cx="17" cy="12" r="4" fill="currentColor" />
          <circle cx="15.5" cy="10.5" r="1.3" fill="#fff" />
        </svg>
      );
    case 'sharp':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <path d="M5 15 Q17 4, 32 5 Q24 18, 5 15 Z" fill="#fff" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="18" cy="11" r="3.8" fill="currentColor" />
        </svg>
      );
    case 'half':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <path d="M6 9 L30 9 Q28 19, 18 19 Q8 19, 6 9 Z" fill="#fff" stroke="currentColor" strokeWidth="2" />
          <circle cx="18" cy="13" r="3.6" fill="currentColor" />
          <line x1="4" y1="9" x2="32" y2="9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <ellipse cx="18" cy="12" rx="7.5" ry="8.5" fill="#fff" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="18" cy="12" rx="4.8" ry="5.5" fill="currentColor" />
          <circle cx="15.8" cy="9.5" r="2" fill="#fff" />
          <circle cx="20.2" cy="14.5" r="1.1" fill="#fff" />
          <path d="M25 6 L29 3 M26 9 L31 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'dot':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <ellipse cx="18" cy="11" rx="4" ry="5.5" fill="currentColor" />
          <circle cx="16.8" cy="9.3" r="1.3" fill="#fff" />
        </svg>
      );
    case 'happy_arc':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <path d="M7 15 Q18 3, 29 15" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'wide':
      return (
        <svg viewBox="0 0 36 22" width="24" height="15" aria-hidden="true">
          <ellipse cx="18" cy="11" rx="11" ry="7.5" fill="#fff" stroke="currentColor" strokeWidth="2" />
          <circle cx="18" cy="11" r="3.4" fill="currentColor" />
          <circle cx="16.8" cy="9.8" r="1.1" fill="#fff" />
        </svg>
      );
  }
};

interface EditorPanelProps {
  resident: ResidentData;
  speechSettings: SpeechSettings;
  onChangeSpeechSettings: (patch: Partial<SpeechSettings>) => void;
  onChange: (updated: ResidentData) => void;
}

type EditorTab = 'profile' | 'body' | 'style' | 'face' | 'paint';
type FaceSubTab = 'eyes' | 'eyebrows' | 'mouth' | 'nose' | 'cheeks' | 'glasses';

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit = '',
}) => (
  <label className="slider-field">
    <div className="slider-header">
      <span>{label}</span>
      <span className="slider-value">
        {Number(value).toFixed(step >= 1 ? 0 : 2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </label>
);

export const EditorPanel: React.FC<EditorPanelProps> = ({
  resident,
  speechSettings,
  onChangeSpeechSettings,
  onChange,
}) => {
  const [tab, setTab] = useState<EditorTab>('face');
  const [faceSub, setFaceSub] = useState<FaceSubTab>('eyes');

  const patchBody = (patch: Partial<ResidentData['body']>) => {
    onChange({ ...resident, body: { ...resident.body, ...patch } });
  };

  const patchHair = (patch: Partial<ResidentData['hair']>) => {
    onChange({ ...resident, hair: { ...resident.hair, ...patch } });
  };

  const patchOutfit = (patch: Partial<ResidentData['outfit']>) => {
    onChange({ ...resident, outfit: { ...resident.outfit, ...patch } });
  };

  const patchFace = <K extends keyof ResidentData['face']>(
    key: K,
    patch: Partial<ResidentData['face'][K]>
  ) => {
    onChange({
      ...resident,
      face: {
        ...resident.face,
        [key]: { ...resident.face[key], ...patch },
      },
    });
  };

  const testVoice = () => {
    speechService.speak({
      text: `こんにちは！${resident.name}です。好きな食べ物は${resident.favoriteFood || 'おにぎり'}だよ！`,
      voice: resident.voice,
      settings: { ...speechSettings, enabled: true },
    });
  };

  return (
    <div className="editor-panel">
      <div className="editor-tab-bar">
        <button
          type="button"
          className={`editor-tab ${tab === 'profile' ? 'active' : ''}`}
          onClick={() => setTab('profile')}
        >
          <User size={15} /> 基本・声
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'body' ? 'active' : ''}`}
          onClick={() => setTab('body')}
        >
          輪郭・体型
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'style' ? 'active' : ''}`}
          onClick={() => setTab('style')}
        >
          <Shirt size={15} /> 髪・服
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'face' ? 'active' : ''}`}
          onClick={() => setTab('face')}
        >
          <Smile size={15} /> 顔パーツ
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'paint' ? 'active' : ''}`}
          onClick={() => setTab('paint')}
        >
          <Brush size={15} /> ペイント
        </button>
      </div>

      <div className="editor-body">
        {tab === 'profile' && (
          <div className="section-stack">
            <div className="field-group">
              <label className="text-label">
                名前
                <input
                  type="text"
                  maxLength={14}
                  value={resident.name}
                  onChange={(e) => onChange({ ...resident, name: e.target.value })}
                />
              </label>
              <label className="text-label">
                ニックネーム
                <input
                  type="text"
                  maxLength={14}
                  value={resident.nickname}
                  onChange={(e) => onChange({ ...resident, nickname: e.target.value })}
                />
              </label>
              <label className="text-label">
                大好物
                <input
                  type="text"
                  maxLength={20}
                  value={resident.favoriteFood}
                  onChange={(e) => onChange({ ...resident, favoriteFood: e.target.value })}
                />
              </label>
              <label className="text-label">
                ひとこと紹介
                <textarea
                  rows={2}
                  maxLength={80}
                  value={resident.bio}
                  onChange={(e) => onChange({ ...resident, bio: e.target.value })}
                />
              </label>
            </div>

            <div className="field-block">
              <h3 className="block-title">性格タイプ</h3>
              <div className="choice-grid cols-2">
                {PERSONALITY_OPTIONS.map((p) => (
                  <button
                    key={p.type}
                    type="button"
                    className={`choice-card ${resident.personality.type === p.type ? 'selected' : ''}`}
                    onClick={() =>
                      onChange({
                        ...resident,
                        personality: {
                          type: p.type,
                          ...p.defaultTraits,
                        },
                      })
                    }
                  >
                    <span className="personality-dot" style={{ backgroundColor: p.badgeColor }} />
                    <div>
                      <div className="choice-card-title">{p.label}</div>
                      <div className="choice-card-desc">{p.description}</div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="slider-stack">
                <SliderField
                  label="元気さ"
                  value={resident.personality.energy}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(v) =>
                    onChange({
                      ...resident,
                      personality: { ...resident.personality, energy: v },
                    })
                  }
                />
                <SliderField
                  label="やさしさ"
                  value={resident.personality.kindness}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(v) =>
                    onChange({
                      ...resident,
                      personality: { ...resident.personality, kindness: v },
                    })
                  }
                />
                <SliderField
                  label="ユニークさ"
                  value={resident.personality.uniqueness}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(v) =>
                    onChange({
                      ...resident,
                      personality: { ...resident.personality, uniqueness: v },
                    })
                  }
                />
              </div>
            </div>

            <div className="field-block">
              <div className="block-header-row">
                <h3 className="block-title">声の設定</h3>
                <button type="button" className="mini-btn active" onClick={testVoice}>
                  <Volume2 size={14} /> 声を試聴
                </button>
              </div>
              <div className="chip-grid" style={{ marginBottom: '10px' }}>
                <button
                  type="button"
                  className={`chip-btn ${speechSettings.voiceMode === 'tts' ? 'selected' : ''}`}
                  onClick={() => onChangeSpeechSettings({ voiceMode: 'tts' })}
                >
                  🗣️ 日本語読み上げ
                </button>
                <button
                  type="button"
                  className={`chip-btn ${speechSettings.voiceMode === 'mumble' ? 'selected' : ''}`}
                  onClick={() => onChangeSpeechSettings({ voiceMode: 'mumble' })}
                >
                  🎵 モゴモゴ声（合成）
                </button>
              </div>
              <div className="slider-stack">
                <SliderField
                  label="声の高さ（ピッチ）"
                  value={resident.voice.pitch}
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  onChange={(v) => onChange({ ...resident, voice: { ...resident.voice, pitch: v } })}
                />
                <SliderField
                  label="話す速さ（スピード）"
                  value={resident.voice.rate}
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  onChange={(v) => onChange({ ...resident, voice: { ...resident.voice, rate: v } })}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'body' && (
          <div className="section-stack">
            <div className="field-block">
              <h3 className="block-title">肌の色</h3>
              <div className="swatch-row">
                {SKIN_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${resident.body.skinColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => patchBody({ skinColor: c })}
                  />
                ))}
                <input
                  type="color"
                  className="color-picker-inline"
                  value={resident.body.skinColor}
                  onChange={(e) => patchBody({ skinColor: e.target.value })}
                />
              </div>
            </div>

            <div className="field-block">
              <h3 className="block-title">顔の輪郭タイプ</h3>
              <div className="chip-grid">
                {FACE_SHAPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip-btn ${resident.body.faceShape === opt.value ? 'selected' : ''}`}
                    onClick={() => patchBody({ faceShape: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <h3 className="block-title">輪郭・体型の微調整</h3>
              <div className="slider-stack">
                <SliderField
                  label="顔の横幅"
                  value={resident.body.faceWidth}
                  min={0.75}
                  max={1.3}
                  step={0.02}
                  onChange={(v) => patchBody({ faceWidth: v })}
                />
                <SliderField
                  label="顔の縦の長さ"
                  value={resident.body.faceLength}
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  onChange={(v) => patchBody({ faceLength: v })}
                />
                <SliderField
                  label="身長"
                  value={resident.body.height}
                  min={0.75}
                  max={1.3}
                  step={0.02}
                  onChange={(v) => patchBody({ height: v })}
                />
                <SliderField
                  label="体の太さ"
                  value={resident.body.weight}
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  onChange={(v) => patchBody({ weight: v })}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'style' && (
          <div className="section-stack">
            <div className="field-block">
              <h3 className="block-title">髪型</h3>
              <div className="chip-grid">
                {HAIR_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip-btn ${resident.hair.style === opt.value ? 'selected' : ''}`}
                    onClick={() => patchHair({ style: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <h3 className="block-title">髪の色</h3>
              <div className="swatch-row">
                {HAIR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${resident.hair.color === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => patchHair({ color: c })}
                  />
                ))}
                <input
                  type="color"
                  className="color-picker-inline"
                  value={resident.hair.color}
                  onChange={(e) => patchHair({ color: e.target.value })}
                />
              </div>
            </div>

            <div className="field-block">
              <h3 className="block-title">服のデザイン・柄</h3>
              <div className="chip-grid">
                {OUTFIT_PATTERN_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip-btn ${resident.outfit.pattern === opt.value ? 'selected' : ''}`}
                    onClick={() => patchOutfit({ pattern: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <h3 className="block-title">服のカラー</h3>
              <div className="sub-label">メインカラー</div>
              <div className="swatch-row">
                {CLOTH_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${resident.outfit.primaryColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => patchOutfit({ primaryColor: c })}
                  />
                ))}
                <input
                  type="color"
                  className="color-picker-inline"
                  value={resident.outfit.primaryColor}
                  onChange={(e) => patchOutfit({ primaryColor: e.target.value })}
                />
              </div>

              <div className="sub-label">柄・サブカラー</div>
              <div className="swatch-row">
                {CLOTH_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${resident.outfit.secondaryColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => patchOutfit({ secondaryColor: c })}
                  />
                ))}
                <input
                  type="color"
                  className="color-picker-inline"
                  value={resident.outfit.secondaryColor}
                  onChange={(e) => patchOutfit({ secondaryColor: e.target.value })}
                />
              </div>

              <div className="dual-color-row">
                <label className="color-field-box">
                  <span>ズボン色</span>
                  <input
                    type="color"
                    value={resident.outfit.pantsColor}
                    onChange={(e) => patchOutfit({ pantsColor: e.target.value })}
                  />
                </label>
                <label className="color-field-box">
                  <span>くつ色</span>
                  <input
                    type="color"
                    value={resident.outfit.shoeColor}
                    onChange={(e) => patchOutfit({ shoeColor: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {tab === 'face' && (
          <div className="section-stack">
            <div className="sub-tab-row">
              {(
                [
                  ['eyes', '目'],
                  ['eyebrows', 'まゆ'],
                  ['mouth', '口'],
                  ['nose', '鼻'],
                  ['cheeks', 'ほっぺ'],
                  ['glasses', 'メガネ'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`sub-tab-btn ${faceSub === key ? 'active' : ''}`}
                  onClick={() => setFaceSub(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {faceSub === 'eyes' && (
              <div className="field-block">
                <h3 className="block-title">目の形</h3>
                <div className="chip-grid">
                  {EYE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn chip-with-icon ${resident.face.eyes.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('eyes', { style: opt.value })}
                    >
                      <EyeStyleIcon styleType={opt.value} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.eyes.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('eyes', { y: v })} />
                  <SliderField label="左右の間隔" value={resident.face.eyes.spacing} min={0.6} max={1.45} step={0.03} onChange={(v) => patchFace('eyes', { spacing: v })} />
                  <SliderField label="大きさ" value={resident.face.eyes.size} min={0.55} max={1.55} step={0.03} onChange={(v) => patchFace('eyes', { size: v })} />
                  <SliderField label="角度" value={resident.face.eyes.angle} min={-35} max={35} step={1} unit="°" onChange={(v) => patchFace('eyes', { angle: v })} />
                </div>
                <label className="color-field-box">
                  <span>瞳の色</span>
                  <input type="color" value={resident.face.eyes.color} onChange={(e) => patchFace('eyes', { color: e.target.value })} />
                </label>
              </div>
            )}

            {faceSub === 'eyebrows' && (
              <div className="field-block">
                <h3 className="block-title">まゆの形</h3>
                <div className="chip-grid">
                  {EYEBROW_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${resident.face.eyebrows.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('eyebrows', { style: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.eyebrows.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('eyebrows', { y: v })} />
                  <SliderField label="左右の間隔" value={resident.face.eyebrows.spacing} min={0.6} max={1.45} step={0.03} onChange={(v) => patchFace('eyebrows', { spacing: v })} />
                  <SliderField label="大きさ" value={resident.face.eyebrows.size} min={0.55} max={1.55} step={0.03} onChange={(v) => patchFace('eyebrows', { size: v })} />
                  <SliderField label="角度" value={resident.face.eyebrows.angle} min={-40} max={40} step={1} unit="°" onChange={(v) => patchFace('eyebrows', { angle: v })} />
                </div>
                <label className="color-field-box">
                  <span>まゆの色</span>
                  <input type="color" value={resident.face.eyebrows.color} onChange={(e) => patchFace('eyebrows', { color: e.target.value })} />
                </label>
              </div>
            )}

            {faceSub === 'mouth' && (
              <div className="field-block">
                <h3 className="block-title">口の形</h3>
                <div className="chip-grid">
                  {MOUTH_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${resident.face.mouth.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('mouth', { style: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.mouth.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('mouth', { y: v })} />
                  <SliderField label="大きさ" value={resident.face.mouth.size} min={0.55} max={1.55} step={0.03} onChange={(v) => patchFace('mouth', { size: v })} />
                </div>
                <label className="color-field-box">
                  <span>口の色</span>
                  <input type="color" value={resident.face.mouth.color} onChange={(e) => patchFace('mouth', { color: e.target.value })} />
                </label>
              </div>
            )}

            {faceSub === 'nose' && (
              <div className="field-block">
                <h3 className="block-title">鼻の形</h3>
                <div className="chip-grid">
                  {NOSE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${resident.face.nose.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('nose', { style: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.nose.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('nose', { y: v })} />
                  <SliderField label="大きさ" value={resident.face.nose.size} min={0.55} max={1.55} step={0.03} onChange={(v) => patchFace('nose', { size: v })} />
                </div>
              </div>
            )}

            {faceSub === 'cheeks' && (
              <div className="field-block">
                <h3 className="block-title">ほっぺ・チーク</h3>
                <div className="chip-grid">
                  {CHEEK_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${resident.face.cheeks.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('cheeks', { style: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.cheeks.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('cheeks', { y: v })} />
                  <SliderField label="左右の間隔" value={resident.face.cheeks.spacing} min={0.65} max={1.45} step={0.03} onChange={(v) => patchFace('cheeks', { spacing: v })} />
                  <SliderField label="大きさ" value={resident.face.cheeks.size} min={0.55} max={1.55} step={0.03} onChange={(v) => patchFace('cheeks', { size: v })} />
                  <SliderField label="濃さ" value={resident.face.cheeks.opacity} min={0.1} max={1.0} step={0.05} onChange={(v) => patchFace('cheeks', { opacity: v })} />
                </div>
                <label className="color-field-box">
                  <span>チーク色</span>
                  <input type="color" value={resident.face.cheeks.color} onChange={(e) => patchFace('cheeks', { color: e.target.value })} />
                </label>
              </div>
            )}

            {faceSub === 'glasses' && (
              <div className="field-block">
                <h3 className="block-title">メガネ・サングラス</h3>
                <div className="chip-grid">
                  {GLASSES_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${resident.face.glasses.style === opt.value ? 'selected' : ''}`}
                      onClick={() => patchFace('glasses', { style: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="slider-stack">
                  <SliderField label="上下位置" value={resident.face.glasses.y} min={-1} max={1} step={0.05} onChange={(v) => patchFace('glasses', { y: v })} />
                  <SliderField label="大きさ" value={resident.face.glasses.size} min={0.65} max={1.4} step={0.03} onChange={(v) => patchFace('glasses', { size: v })} />
                </div>
                <label className="color-field-box">
                  <span>フレーム色</span>
                  <input type="color" value={resident.face.glasses.color} onChange={(e) => patchFace('glasses', { color: e.target.value })} />
                </label>
              </div>
            )}
          </div>
        )}

        {tab === 'paint' && (
          <FacePaintCanvas
            dataUrl={resident.facePaintDataUrl}
            skinColor={resident.body.skinColor}
            onChange={(url) => onChange({ ...resident, facePaintDataUrl: url })}
          />
        )}
      </div>
    </div>
  );
};
