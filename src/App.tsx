// メインアプリケーション（タブ切替・永続化・JSON入出力統合）
import React, { useState } from 'react';
import { HeaderNav, type AppTab } from './components/HeaderNav';
import { IslandView } from './components/Island/IslandView';
import { StudioView } from './components/Studio/StudioView';
import { useGameStore } from './store/useGameStore';

export const App: React.FC = () => {
  const store = useGameStore();
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const handleExportJson = () => {
    const json = store.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pokapoka-island-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSONファイルを書き出しました！');
  };

  const handleImportJson = (text: string) => {
    const res = store.importJson(text);
    showToast(res.message);
  };

  const handleResetPresets = () => {
    if (window.confirm('住人と関係性を初期プリセット（4名）に戻しますか？')) {
      store.resetToPresets();
      showToast('初期プリセット住人4名に戻しました。');
    }
  };

  const handleToggleLightweightMode = () => {
    const next = !store.lightweightMode;
    store.setLightweightMode(next);
    showToast(
      next
        ? '軽量モードを ON にしました（影OFF・解像度1倍・30fps省負荷）'
        : '通常モードに戻しました（影ON・高解像度・60fps）'
    );
  };

  return (
    <div className="app-shell">
      <HeaderNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        residentCount={store.residents.length}
        speechSettings={store.speechSettings}
        lightweightMode={store.lightweightMode}
        onToggleSpeech={() =>
          store.setSpeechSettings({ enabled: !store.speechSettings.enabled })
        }
        onToggleVoiceMode={() =>
          store.setSpeechSettings({
            voiceMode: store.speechSettings.voiceMode === 'tts' ? 'mumble' : 'tts',
          })
        }
        onToggleLightweightMode={handleToggleLightweightMode}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetPresets={handleResetPresets}
        lastSavedAt={store.lastSavedAt}
      />

      {toast && <div className="toast-banner">{toast}</div>}

      <main className="app-main">
        {activeTab === 'studio' ? (
          <StudioView
            residents={store.residents}
            selectedResident={store.selectedResident}
            speechSettings={store.speechSettings}
            lightweightMode={store.lightweightMode}
            onChangeSpeechSettings={store.setSpeechSettings}
            onSelectResident={store.setSelectedResidentId}
            onUpdateResident={store.updateResident}
            onAddResident={() => {
              store.addResident();
              showToast('新しい住人を追加しました！');
            }}
            onDuplicateResident={(id) => {
              store.duplicateResident(id);
              showToast('住人を複製しました！');
            }}
            onDeleteResident={(id) => {
              store.deleteResident(id);
              showToast('住人を削除しました。');
            }}
          />
        ) : (
          <IslandView
            residents={store.residents}
            relationships={store.relationships}
            newsLog={store.newsLog}
            speechSettings={store.speechSettings}
            generatorConfig={store.generatorConfig}
            lightweightMode={store.lightweightMode}
            getRelationship={store.getRelationship}
            onUpdateRelationship={store.updateRelationship}
            onAppendNews={store.appendNews}
            onClearNews={store.clearNews}
            onUpdateGeneratorConfig={store.setGeneratorConfig}
          />
        )}
      </main>
    </div>
  );
};

export default App;
