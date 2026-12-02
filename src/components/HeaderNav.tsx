// 上部ナビゲーションバー（スタジオ / 箱庭切替・音声ON/OFF・軽量モード・JSON保存/読込）
import React, { useRef } from 'react';
import {
  Download,
  Feather,
  Mic,
  Music,
  Palette,
  RotateCcw,
  Trees,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SpeechSettings } from '../types/island';

export type AppTab = 'studio' | 'island';

interface HeaderNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  residentCount: number;
  speechSettings: SpeechSettings;
  lightweightMode: boolean;
  onToggleSpeech: () => void;
  onToggleVoiceMode: () => void;
  onToggleLightweightMode: () => void;
  onExportJson: () => void;
  onImportJson: (text: string) => void;
  onResetPresets: () => void;
  lastSavedAt: number;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  activeTab,
  onChangeTab,
  residentCount,
  speechSettings,
  lightweightMode,
  onToggleSpeech,
  onToggleVoiceMode,
  onToggleLightweightMode,
  onExportJson,
  onImportJson,
  onResetPresets,
  lastSavedAt,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const savedLabel = new Date(lastSavedAt).toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <header className="header-nav">
      <div className="header-brand">
        <div className="brand-badge">🏝️</div>
        <div>
          <h1 className="brand-title">ぽかぽかライフ島</h1>
          <span className="brand-sub">住人 {residentCount}人 ・ 自動保存 {savedLabel}</span>
        </div>
      </div>

      <nav className="header-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'studio'}
          className={`tab-btn ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => onChangeTab('studio')}
        >
          <Palette size={18} />
          <span>キャラメイクスタジオ</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'island'}
          className={`tab-btn ${activeTab === 'island' ? 'active' : ''}`}
          onClick={() => onChangeTab('island')}
        >
          <Trees size={18} />
          <span>箱庭（島・部屋）</span>
        </button>
      </nav>

      <div className="header-actions">
        <button
          type="button"
          className={`icon-pill ${speechSettings.enabled ? 'pill-on' : 'pill-off'}`}
          onClick={onToggleSpeech}
          title="音声読み上げのON/OFFを切り替え"
        >
          {speechSettings.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          <span>{speechSettings.enabled ? '音声 ON' : '音声 OFF'}</span>
        </button>

        <button
          type="button"
          className={`icon-pill ${speechSettings.voiceMode === 'mumble' ? 'pill-on' : ''}`}
          onClick={onToggleVoiceMode}
          title="日本語読み上げ（Web Speech API）とモゴモゴ声（Web Audio合成）を切り替え"
        >
          {speechSettings.voiceMode === 'mumble' ? <Music size={15} /> : <Mic size={15} />}
          <span>{speechSettings.voiceMode === 'mumble' ? 'モゴモゴ声' : '日本語読み上げ'}</span>
        </button>

        <button
          type="button"
          className={`icon-pill ${lightweightMode ? 'pill-on' : 'pill-off'}`}
          onClick={onToggleLightweightMode}
          aria-pressed={lightweightMode}
          title="影・高解像度描画・フレームレートを抑えて省メモリPC（Surface Go 2 等）で軽く動かします"
        >
          <Feather size={15} />
          <span>{lightweightMode ? '軽量 ON' : '軽量 OFF'}</span>
        </button>

        <button
          type="button"
          className="icon-pill"
          onClick={onExportJson}
          title="住人・関係性データをJSONファイルに書き出す"
        >
          <Download size={16} />
          <span>JSON出力</span>
        </button>

        <button
          type="button"
          className="icon-pill"
          onClick={() => fileInputRef.current?.click()}
          title="JSONファイルから住人データを読み込む"
        >
          <Upload size={16} />
          <span>JSON読込</span>
        </button>

        <button
          type="button"
          className="icon-pill pill-subtle"
          onClick={onResetPresets}
          title="初期プリセット住人4名に戻す"
        >
          <RotateCcw size={15} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>
    </header>
  );
};
