// Phase 2 & 3 統合：箱庭（島・部屋）・自律生活・会話・Web Speech API音声・好感度・島ニュース
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cpu,
  Crosshair,
  Heart,
  Home,
  MessageCircle,
  Newspaper,
  RotateCcw,
  Trash2,
  Trees,
  Users,
} from 'lucide-react';
import { getPersonalityMeta } from '../../data/styleOptions';
import {
  ExternalApiDialogueGenerator,
  type DialogueGenerator,
} from '../../engine/dialogue/DialogueGenerator';
import { TemplateDialogueGenerator } from '../../engine/dialogue/TemplateDialogueGenerator';
import { IslandSceneManager } from '../../engine/island/IslandSceneManager';
import { speechService } from '../../engine/speech/SpeechService';
import {
  makeRelationshipKey,
  RELATIONSHIP_STATUS_META,
} from '../../store/useGameStore';
import type { ResidentData } from '../../types/character';
import type {
  GeneratorConfig,
  IslandEnvironmentMode,
  NewsLogItem,
  RelationshipData,
  RelationshipStatus,
  SpeechBubbleOverlay,
  SpeechSettings,
} from '../../types/island';
import { SpeechBubbles } from './SpeechBubbles';

interface IslandViewProps {
  residents: ResidentData[];
  relationships: Record<string, RelationshipData>;
  newsLog: NewsLogItem[];
  speechSettings: SpeechSettings;
  generatorConfig: GeneratorConfig;
  lightweightMode: boolean;
  getRelationship: (idA: string, idB: string) => RelationshipData;
  onUpdateRelationship: (
    idA: string,
    idB: string,
    delta: number
  ) => { prevStatus: RelationshipStatus; next: RelationshipData };
  onAppendNews: (item: NewsLogItem) => void;
  onClearNews: () => void;
  onUpdateGeneratorConfig: (patch: Partial<GeneratorConfig>) => void;
}

type SidebarTab = 'residents' | 'relationships' | 'news';

export const IslandView: React.FC<IslandViewProps> = ({
  residents,
  relationships,
  newsLog,
  speechSettings,
  generatorConfig,
  lightweightMode,
  getRelationship,
  onUpdateRelationship,
  onAppendNews,
  onClearNews,
  onUpdateGeneratorConfig,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<IslandSceneManager | null>(null);

  const [envMode, setEnvMode] = useState<IslandEnvironmentMode>('island');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('news');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [residentStates, setResidentStates] = useState<Record<string, string>>({});
  const [bubbles, setBubbles] = useState<SpeechBubbleOverlay[]>([]);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);

  // 最新propsを非同期会話コールバックから安全に参照するためのref
  const residentsRef = useRef(residents);
  residentsRef.current = residents;
  const speechSettingsRef = useRef(speechSettings);
  speechSettingsRef.current = speechSettings;
  const envModeRef = useRef(envMode);
  envModeRef.current = envMode;
  const getRelRef = useRef(getRelationship);
  getRelRef.current = getRelationship;
  const updateRelRef = useRef(onUpdateRelationship);
  updateRelRef.current = onUpdateRelationship;
  const appendNewsRef = useRef(onAppendNews);
  appendNewsRef.current = onAppendNews;

  // 会話実行制御ref
  const isConversingRef = useRef(false);
  const conversationSessionRef = useRef(0);
  const nextLineTimerRef = useRef<number | null>(null);

  // 疎結合 DialogueGenerator インスタンス構築
  const dialogueGenerator: DialogueGenerator = useMemo(() => {
    const templateGen = new TemplateDialogueGenerator();
    if (generatorConfig.mode === 'external_placeholder') {
      return new ExternalApiDialogueGenerator(generatorConfig, templateGen);
    }
    return templateGen;
  }, [generatorConfig]);

  const generatorRef = useRef<DialogueGenerator>(dialogueGenerator);
  generatorRef.current = dialogueGenerator;

  const stopActiveConversation = useCallback(() => {
    conversationSessionRef.current += 1;
    isConversingRef.current = false;
    setActiveTopic(null);
    if (nextLineTimerRef.current !== null) {
      window.clearTimeout(nextLineTimerRef.current);
      nextLineTimerRef.current = null;
    }
    speechService.stop();
  }, []);

  const triggerConversation = useCallback(
    async (idA: string, idB: string, trigger: 'proximity' | 'drop' | 'manual') => {
      if (isConversingRef.current) return;
      const manager = managerRef.current;
      if (!manager) return;

      const resA = residentsRef.current.find((r) => r.id === idA);
      const resB = residentsRef.current.find((r) => r.id === idB);
      if (!resA || !resB) return;

      if (!manager.beginConversationVisuals(idA, idB)) return;

      isConversingRef.current = true;
      const sessionId = ++conversationSessionRef.current;

      try {
        const rel = getRelRef.current(idA, idB);
        const script = await generatorRef.current.generateConversation({
          residentA: resA,
          residentB: resB,
          relationship: rel,
          trigger,
          environment: envModeRef.current,
        });

        if (conversationSessionRef.current !== sessionId) return;
        setActiveTopic(`${resA.name} × ${resB.name}：「${script.topic}」`);

        const playLine = (index: number) => {
          if (conversationSessionRef.current !== sessionId) return;

          if (index >= script.lines.length) {
            // 会話終了 → 好感度更新 & ニュース記録
            manager.clearConversationVisuals(idA, idB);
            isConversingRef.current = false;
            setActiveTopic(null);

            const { prevStatus, next } = updateRelRef.current(idA, idB, script.affinityDelta);

            void generatorRef.current
              .generateNewsArticle({
                type: 'conversation_finished',
                residentA: resA,
                residentB: resB,
                topic: script.topic,
                summary: script.summary,
                affinityDelta: script.affinityDelta,
              })
              .then((news) => appendNewsRef.current(news));

            if (prevStatus !== next.status) {
              void generatorRef.current
                .generateNewsArticle({
                  type: 'relationship_changed',
                  residentA: resA,
                  residentB: resB,
                  prevStatus,
                  nextStatus: next.status,
                  nextAffinity: next.affinity,
                  affinityDelta: script.affinityDelta,
                })
                .then((news) => appendNewsRef.current(news));
            }
            return;
          }

          const line = script.lines[index];
          const speaker = line.speakerId === resA.id ? resA : resB;
          const listener = line.speakerId === resA.id ? resB : resA;

          manager.setSpeakerLine(
            speaker.id,
            listener.id,
            speaker.name,
            line.text,
            line.emotion,
            line.icon
          );

          speechService.speak({
            text: line.text,
            voice: speaker.voice,
            settings: speechSettingsRef.current,
            onEnd: () => {
              if (conversationSessionRef.current !== sessionId) return;
              nextLineTimerRef.current = window.setTimeout(() => {
                playLine(index + 1);
              }, 220);
            },
          });
        };

        playLine(0);
      } catch (e) {
        console.error('会話生成に失敗しました:', e);
        manager.clearConversationVisuals(idA, idB);
        isConversingRef.current = false;
        setActiveTopic(null);
      }
    },
    []
  );

  // 3D箱庭シーン初期化
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const manager = new IslandSceneManager(
      container,
      residents,
      envMode,
      {
        onEncounter: (idA, idB, trigger) => {
          void triggerConversation(idA, idB, trigger);
        },
        onFocusChange: (id) => setFocusedId(id),
        onBubblesUpdate: (nextBubbles) => setBubbles(nextBubbles),
        onResidentStatesUpdate: (states) => setResidentStates(states),
      },
      lightweightMode
    );
    managerRef.current = manager;

    return () => {
      stopActiveConversation();
      manager.dispose();
      managerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    managerRef.current?.setLightweightMode(lightweightMode);
  }, [lightweightMode]);

  useEffect(() => {
    managerRef.current?.syncResidents(residents);
  }, [residents]);

  useEffect(() => {
    stopActiveConversation();
    managerRef.current?.setEnvironmentMode(envMode);
  }, [envMode, stopActiveConversation]);

  const handleFocus = (id: string) => {
    if (focusedId === id) {
      managerRef.current?.focusResident(null);
    } else {
      managerRef.current?.focusResident(id);
    }
  };

  const handleForceTalk = () => {
    const pair = managerRef.current?.getAgentPairForForcedTalk();
    if (!pair) return;
    void triggerConversation(pair[0], pair[1], 'manual');
  };

  // 全住人ペアの関係性リストを作成
  const pairList = useMemo(() => {
    const items: Array<{ a: ResidentData; b: ResidentData; rel: RelationshipData }> = [];
    for (let i = 0; i < residents.length; i++) {
      for (let j = i + 1; j < residents.length; j++) {
        const a = residents[i];
        const b = residents[j];
        const key = makeRelationshipKey(a.id, b.id);
        const rel = relationships[key] ?? getRelationship(a.id, b.id);
        items.push({ a, b, rel });
      }
    }
    return items.sort((x, y) => y.rel.affinity - x.rel.affinity);
  }, [residents, relationships, getRelationship]);

  return (
    <div className="island-layout">
      <div className="island-stage">
        <div className="island-hud-top">
          <div className="hud-pill-group">
            <button
              type="button"
              className={`hud-chip ${envMode === 'island' ? 'active' : ''}`}
              onClick={() => setEnvMode('island')}
            >
              <Trees size={14} /> ぽかぽか島広場
            </button>
            <button
              type="button"
              className={`hud-chip ${envMode === 'room' ? 'active' : ''}`}
              onClick={() => setEnvMode('room')}
            >
              <Home size={14} /> 共同ルーム
            </button>
            <button
              type="button"
              className="hud-chip"
              onClick={handleForceTalk}
              disabled={residents.length < 2 || Boolean(activeTopic)}
            >
              <MessageCircle size={14} /> 会話を発生させる
            </button>
            <button
              type="button"
              className="hud-chip"
              onClick={() => managerRef.current?.resetCamera()}
            >
              <RotateCcw size={14} /> 視点リセット
            </button>
          </div>

          <div className="hud-pill-group">
            {activeTopic ? (
              <span className="hud-chip active">💬 {activeTopic}</span>
            ) : (
              <span className="hud-chip info">
                ✋ 住人をドラッグでつまんで他の住人の近くに落とすと会話発生！
              </span>
            )}
          </div>
        </div>

        <div ref={mountRef} className="island-canvas-mount" />
        <SpeechBubbles bubbles={bubbles} />
      </div>

      <aside className="island-sidebar">
        <div className="sidebar-tabs">
          <button
            type="button"
            className={`sidebar-tab-btn ${sidebarTab === 'news' ? 'active' : ''}`}
            onClick={() => setSidebarTab('news')}
          >
            <Newspaper size={14} /> 島ニュース
          </button>
          <button
            type="button"
            className={`sidebar-tab-btn ${sidebarTab === 'residents' ? 'active' : ''}`}
            onClick={() => setSidebarTab('residents')}
          >
            <Users size={14} /> 住人 ({residents.length})
          </button>
          <button
            type="button"
            className={`sidebar-tab-btn ${sidebarTab === 'relationships' ? 'active' : ''}`}
            onClick={() => setSidebarTab('relationships')}
          >
            <Heart size={14} /> 関係性
          </button>
        </div>

        <div className="sidebar-content">
          {sidebarTab === 'news' && (
            <>
              <div className="block-header-row">
                <span className="block-title">島内ニュース / 出来事ログ</span>
                {newsLog.length > 0 && (
                  <button type="button" className="mini-btn" onClick={onClearNews}>
                    <Trash2 size={12} /> クリア
                  </button>
                )}
              </div>

              {newsLog.length === 0 ? (
                <div className="empty-state">まだニュースがありません。住人たちを見守りましょう！</div>
              ) : (
                newsLog.map((item) => {
                  const timeStr = new Date(item.timestamp).toLocaleTimeString('ja-JP', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });
                  return (
                    <article key={item.id} className={`news-card cat-${item.category}`}>
                      <div className="news-meta">
                        <span>{timeStr}</span>
                        {typeof item.affinityDelta === 'number' && (
                          <span className={item.affinityDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                            好感度 {item.affinityDelta >= 0 ? `+${item.affinityDelta}` : item.affinityDelta}
                          </span>
                        )}
                      </div>
                      <div className="news-title">{item.title}</div>
                      <div className="news-body">{item.body}</div>
                    </article>
                  );
                })
              )}

              <div className="generator-box">
                <div className="block-header-row">
                  <strong>
                    <Cpu size={13} style={{ verticalAlign: 'middle' }} /> 会話エンジン (DialogueGenerator)
                  </strong>
                </div>
                <div>現在: {dialogueGenerator.displayName}</div>
                <label className="text-label">
                  エンジン切替（将来AI接続口）
                  <select
                    value={generatorConfig.mode}
                    onChange={(e) =>
                      onUpdateGeneratorConfig({
                        mode: e.target.value as GeneratorConfig['mode'],
                      })
                    }
                    style={{
                      padding: '6px 8px',
                      borderRadius: '8px',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <option value="template">内蔵テンプレート生成（デフォルト）</option>
                    <option value="external_placeholder">外部LLM / APIアダプタ（未接続時フォールバック）</option>
                  </select>
                </label>
                {generatorConfig.mode === 'external_placeholder' && (
                  <label className="text-label">
                    エンドポイントURL（任意）
                    <input
                      type="text"
                      placeholder="http://localhost:11434/api/chat など"
                      value={generatorConfig.endpointUrl}
                      onChange={(e) => onUpdateGeneratorConfig({ endpointUrl: e.target.value })}
                    />
                  </label>
                )}
              </div>
            </>
          )}

          {sidebarTab === 'residents' && (
            <>
              <div className="block-title">クリックでカメラ注目・追従</div>
              {residents.map((r) => {
                const meta = getPersonalityMeta(r.personality.type);
                const isFocused = focusedId === r.id;
                return (
                  <div
                    key={r.id}
                    className={`resident-focus-card ${isFocused ? 'focused' : ''}`}
                    onClick={() => handleFocus(r.id)}
                  >
                    <div className="focus-card-left">
                      <div
                        className="focus-avatar"
                        style={{
                          backgroundColor: r.body.skinColor,
                          borderColor: r.outfit.primaryColor,
                        }}
                      >
                        {r.name.slice(0, 1)}
                      </div>
                      <div>
                        <div className="focus-name">{r.name}</div>
                        <div className="focus-meta">
                          {meta.label} ・ {residentStates[r.id] ?? 'おさんぽ中'}
                        </div>
                      </div>
                    </div>
                    <Crosshair size={16} color={isFocused ? '#2563eb' : '#94a3b8'} />
                  </div>
                );
              })}
            </>
          )}

          {sidebarTab === 'relationships' && (
            <>
              <div className="block-title">住人同士の好感度・関係性</div>
              {pairList.length === 0 ? (
                <div className="empty-state">2人以上の住人がいると関係性が生まれます。</div>
              ) : (
                pairList.map(({ a, b, rel }) => {
                  const meta = RELATIONSHIP_STATUS_META[rel.status];
                  const pct = Math.max(4, Math.min(100, ((rel.affinity + 100) / 200) * 100));
                  return (
                    <div key={rel.key} className="rel-card">
                      <div className="rel-header">
                        <span>
                          {a.name} × {b.name}
                        </span>
                        <span className="rel-badge" style={{ backgroundColor: meta.color }}>
                          {meta.emoji} {meta.label}
                        </span>
                      </div>
                      <div className="affinity-bar-track">
                        <div
                          className="affinity-bar-fill"
                          style={{ width: `${pct}%`, backgroundColor: meta.color }}
                        />
                      </div>
                      <div className="rel-footer">
                        <span>
                          好感度: <strong>{rel.affinity}</strong>（会話 {rel.talkCount}回）
                        </span>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={Boolean(activeTopic)}
                          onClick={() => void triggerConversation(a.id, b.id, 'manual')}
                        >
                          💬 話す
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
