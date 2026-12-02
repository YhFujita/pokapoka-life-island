// アプリ全体の状態管理・localStorage自動保存・JSON入出力
import { useCallback, useEffect, useState } from 'react';
import { createPresetResidents, createRandomResident } from '../data/presets';
import type { ResidentData } from '../types/character';
import type {
  GeneratorConfig,
  NewsLogItem,
  RelationshipData,
  RelationshipStatus,
  SaveDataPayload,
  SpeechSettings,
} from '../types/island';

const STORAGE_KEY = 'pokapoka_life_island_save_v1';
const LEGACY_STORAGE_KEYS = ['tomodachi_life_web_save_v1'];
const SAVE_VERSION = 1;

export function makeRelationshipKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}__${idB}` : `${idB}__${idA}`;
}

export function deriveRelationshipStatus(affinity: number, talkCount: number): RelationshipStatus {
  if (talkCount === 0 && affinity === 0) return 'stranger';
  if (affinity >= 75) return 'best_friend';
  if (affinity >= 50) return 'crush';
  if (affinity >= 20) return 'friend';
  if (affinity >= -10) return 'acquaintance';
  if (affinity >= -40) return 'awkward';
  return 'rival';
}

export const RELATIONSHIP_STATUS_META: Record<
  RelationshipStatus,
  { label: string; color: string; emoji: string }
> = {
  stranger: { label: '初対面', color: '#8e9aaf', emoji: '👋' },
  acquaintance: { label: '知り合い', color: '#4c8bf5', emoji: '🙂' },
  friend: { label: 'ともだち', color: '#2ecc71', emoji: '😄' },
  best_friend: { label: '大親友', color: '#ff9f43', emoji: '🌟' },
  crush: { label: '気になる相手', color: '#ec6ead', emoji: '💖' },
  awkward: { label: 'ちょっと気まずい', color: '#95a5a6', emoji: '💦' },
  rival: { label: 'ライバル', color: '#e74c3c', emoji: '⚡' },
};

function createInitialRelationships(residents: ResidentData[]): Record<string, RelationshipData> {
  const map: Record<string, RelationshipData> = {};
  if (residents.length >= 2) {
    const pairs: Array<[number, number, number]> = [
      [0, 1, 24],
      [0, 2, 42],
      [0, 3, 30],
      [1, 2, 16],
      [1, 3, -5],
      [2, 3, 28],
    ];
    const now = Date.now();
    for (const [i, j, affinity] of pairs) {
      if (residents[i] && residents[j]) {
        const a = residents[i].id;
        const b = residents[j].id;
        const key = makeRelationshipKey(a, b);
        map[key] = {
          key,
          residentAId: a < b ? a : b,
          residentBId: a < b ? b : a,
          affinity,
          status: deriveRelationshipStatus(affinity, 2),
          talkCount: 2,
          lastTalkedAt: now - 60000,
        };
      }
    }
  }
  return map;
}

function createInitialNews(residents: ResidentData[]): NewsLogItem[] {
  const names = residents.map((r) => r.name).join('・');
  return [
    {
      id: `news_init_${Date.now()}`,
      timestamp: Date.now(),
      category: 'headline',
      title: 'ぽかぽか島へようこそ！',
      body: `島に ${names} の${residents.length}人が移住しました。箱庭タブで生活を見守ったり、キャラメイクで新しい住人を作ってみましょう！`,
      residentIds: residents.map((r) => r.id),
    },
  ];
}

interface StoredState {
  residents: ResidentData[];
  relationships: Record<string, RelationshipData>;
  newsLog: NewsLogItem[];
  speechSettings: SpeechSettings;
  generatorConfig: GeneratorConfig;
  lightweightMode?: boolean;
  voiceTunedV2?: boolean;
}

const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  enabled: true,
  volume: 0.85,
  voiceMode: 'tts',
};

function normalizeSpeechSettings(raw?: Partial<SpeechSettings>): SpeechSettings {
  return {
    enabled: raw?.enabled ?? DEFAULT_SPEECH_SETTINGS.enabled,
    volume: raw?.volume ?? DEFAULT_SPEECH_SETTINGS.volume,
    voiceMode: raw?.voiceMode === 'mumble' ? 'mumble' : 'tts',
  };
}

function loadInitialState(): StoredState {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    // 旧バージョンの保存キーが残っていれば自動で引き継ぐ
    if (!raw) {
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        const legacyRaw = localStorage.getItem(oldKey);
        if (legacyRaw) {
          raw = legacyRaw;
          localStorage.setItem(STORAGE_KEY, legacyRaw);
          break;
        }
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      if (Array.isArray(parsed.residents) && parsed.residents.length > 0) {
        // 既存セーブデータの住人も高め・早口チューニングを初回のみ自動適用
        const residents = parsed.voiceTunedV2
          ? parsed.residents
          : parsed.residents.map((r) => ({
              ...r,
              voice: {
                pitch: Math.min(2.0, Number((r.voice.pitch + 0.28).toFixed(2))),
                rate: Math.min(2.0, Number((r.voice.rate + 0.25).toFixed(2))),
              },
            }));
        return {
          residents,
          relationships: parsed.relationships ?? {},
          newsLog: Array.isArray(parsed.newsLog) ? parsed.newsLog : createInitialNews(residents),
          speechSettings: normalizeSpeechSettings(parsed.speechSettings),
          generatorConfig: parsed.generatorConfig ?? {
            mode: 'template',
            endpointUrl: '',
            modelName: 'template-v1',
          },
          lightweightMode: Boolean(parsed.lightweightMode),
          voiceTunedV2: true,
        };
      }
    }
  } catch (e) {
    console.warn('保存データの読み込みに失敗したため初期データを生成します:', e);
  }

  const residents = createPresetResidents();
  return {
    residents,
    relationships: createInitialRelationships(residents),
    newsLog: createInitialNews(residents),
    speechSettings: { ...DEFAULT_SPEECH_SETTINGS },
    generatorConfig: {
      mode: 'template',
      endpointUrl: '',
      modelName: 'template-v1',
    },
    lightweightMode: false,
    voiceTunedV2: true,
  };
}

export function useGameStore() {
  const [state, setState] = useState<StoredState>(() => loadInitialState());
  const [selectedResidentId, setSelectedResidentId] = useState<string>(() => state.residents[0]?.id ?? '');
  const [lastSavedAt, setLastSavedAt] = useState<number>(Date.now());

  // 変更時に localStorage へ自動保存（デバウンス）
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        setLastSavedAt(Date.now());
      } catch (e) {
        console.warn('localStorage への保存に失敗しました:', e);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  // 選択中住人が削除された場合のフォールバック
  useEffect(() => {
    if (!state.residents.some((r) => r.id === selectedResidentId) && state.residents.length > 0) {
      setSelectedResidentId(state.residents[0].id);
    }
  }, [state.residents, selectedResidentId]);

  const selectedResident =
    state.residents.find((r) => r.id === selectedResidentId) ?? state.residents[0] ?? null;

  const updateResident = useCallback((updated: ResidentData) => {
    setState((prev) => ({
      ...prev,
      residents: prev.residents.map((r) =>
        r.id === updated.id ? { ...updated, updatedAt: Date.now() } : r
      ),
    }));
  }, []);

  const addResident = useCallback((custom?: ResidentData) => {
    let created: ResidentData | null = null;
    setState((prev) => {
      created = custom ?? createRandomResident(prev.residents.length);
      const news: NewsLogItem = {
        id: `news_add_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        category: 'headline',
        title: `新住人「${created.name}」が移住！`,
        body: `${created.name}（${created.nickname}）がぽかぽか島の仲間入りをしました。`,
        residentIds: [created.id],
      };
      return {
        ...prev,
        residents: [...prev.residents, created],
        newsLog: [news, ...prev.newsLog].slice(0, 80),
      };
    });
    if (created) {
      setSelectedResidentId((created as ResidentData).id);
    }
  }, []);

  const duplicateResident = useCallback((sourceId: string) => {
    let newId = '';
    setState((prev) => {
      const source = prev.residents.find((r) => r.id === sourceId);
      if (!source) return prev;
      const now = Date.now();
      newId = `res_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const cloned: ResidentData = {
        ...structuredClone(source),
        id: newId,
        name: `${source.name}2`,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        residents: [...prev.residents, cloned],
      };
    });
    if (newId) setSelectedResidentId(newId);
  }, []);

  const deleteResident = useCallback((targetId: string) => {
    setState((prev) => {
      if (prev.residents.length <= 1) return prev;
      const nextResidents = prev.residents.filter((r) => r.id !== targetId);
      const nextRelationships: Record<string, RelationshipData> = {};
      for (const [k, rel] of Object.entries(prev.relationships)) {
        if (rel.residentAId !== targetId && rel.residentBId !== targetId) {
          nextRelationships[k] = rel;
        }
      }
      return {
        ...prev,
        residents: nextResidents,
        relationships: nextRelationships,
      };
    });
  }, []);

  const getRelationship = useCallback(
    (idA: string, idB: string): RelationshipData => {
      const key = makeRelationshipKey(idA, idB);
      const existing = state.relationships[key];
      if (existing) return existing;
      return {
        key,
        residentAId: idA < idB ? idA : idB,
        residentBId: idA < idB ? idB : idA,
        affinity: 0,
        status: 'stranger',
        talkCount: 0,
        lastTalkedAt: 0,
      };
    },
    [state.relationships]
  );

  const updateRelationship = useCallback(
    (idA: string, idB: string, delta: number): { prevStatus: RelationshipStatus; next: RelationshipData } => {
      const key = makeRelationshipKey(idA, idB);
      const a = idA < idB ? idA : idB;
      const b = idA < idB ? idB : idA;

      let resultPrev: RelationshipStatus = 'stranger';
      let resultNext: RelationshipData = {
        key,
        residentAId: a,
        residentBId: b,
        affinity: Math.max(-100, Math.min(100, delta)),
        status: deriveRelationshipStatus(delta, 1),
        talkCount: 1,
        lastTalkedAt: Date.now(),
      };

      setState((prev) => {
        const cur = prev.relationships[key];
        resultPrev = cur?.status ?? 'stranger';
        const nextAffinity = Math.max(-100, Math.min(100, (cur?.affinity ?? 0) + delta));
        const nextCount = (cur?.talkCount ?? 0) + 1;
        resultNext = {
          key,
          residentAId: a,
          residentBId: b,
          affinity: nextAffinity,
          status: deriveRelationshipStatus(nextAffinity, nextCount),
          talkCount: nextCount,
          lastTalkedAt: Date.now(),
        };
        return {
          ...prev,
          relationships: {
            ...prev.relationships,
            [key]: resultNext,
          },
        };
      });

      return { prevStatus: resultPrev, next: resultNext };
    },
    []
  );

  const appendNews = useCallback((item: NewsLogItem) => {
    setState((prev) => ({
      ...prev,
      newsLog: [item, ...prev.newsLog].slice(0, 100),
    }));
  }, []);

  const clearNews = useCallback(() => {
    setState((prev) => ({
      ...prev,
      newsLog: [],
    }));
  }, []);

  const setSpeechSettings = useCallback((patch: Partial<SpeechSettings>) => {
    setState((prev) => ({
      ...prev,
      speechSettings: { ...prev.speechSettings, ...patch },
    }));
  }, []);

  const setGeneratorConfig = useCallback((patch: Partial<GeneratorConfig>) => {
    setState((prev) => ({
      ...prev,
      generatorConfig: { ...prev.generatorConfig, ...patch },
    }));
  }, []);

  const setLightweightMode = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      lightweightMode: enabled,
    }));
  }, []);

  const exportJson = useCallback((): string => {
    const payload: SaveDataPayload = {
      version: SAVE_VERSION,
      exportedAt: Date.now(),
      residents: state.residents,
      relationships: state.relationships,
      newsLog: state.newsLog,
      speechSettings: state.speechSettings,
    };
    return JSON.stringify(payload, null, 2);
  }, [state]);

  const importJson = useCallback((jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<SaveDataPayload>;
      if (!Array.isArray(parsed.residents) || parsed.residents.length === 0) {
        return { ok: false, message: '住人データが含まれていません。' };
      }
      // 簡易バリデーション
      for (const r of parsed.residents) {
        if (!r.id || !r.name || !r.body || !r.face || !r.hair || !r.outfit) {
          return { ok: false, message: '住人データの形式が正しくありません。' };
        }
      }
      setState((prev) => ({
        residents: parsed.residents!,
        relationships: parsed.relationships ?? {},
        newsLog: Array.isArray(parsed.newsLog) ? parsed.newsLog : createInitialNews(parsed.residents!),
        speechSettings: parsed.speechSettings
          ? normalizeSpeechSettings(parsed.speechSettings)
          : prev.speechSettings,
        generatorConfig: prev.generatorConfig,
        lightweightMode: prev.lightweightMode ?? false,
        voiceTunedV2: true,
      }));
      setSelectedResidentId(parsed.residents[0].id);
      return { ok: true, message: `${parsed.residents.length}人の住人データを読み込みました！` };
    } catch (e) {
      return {
        ok: false,
        message: `JSONの解析に失敗しました: ${e instanceof Error ? e.message : '不明なエラー'}`,
      };
    }
  }, []);

  const resetToPresets = useCallback(() => {
    const residents = createPresetResidents();
    setState((prev) => ({
      residents,
      relationships: createInitialRelationships(residents),
      newsLog: createInitialNews(residents),
      speechSettings: prev.speechSettings,
      generatorConfig: prev.generatorConfig,
      lightweightMode: prev.lightweightMode ?? false,
      voiceTunedV2: true,
    }));
    setSelectedResidentId(residents[0].id);
  }, []);

  return {
    residents: state.residents,
    relationships: state.relationships,
    newsLog: state.newsLog,
    speechSettings: state.speechSettings,
    generatorConfig: state.generatorConfig,
    lightweightMode: Boolean(state.lightweightMode),
    selectedResidentId,
    selectedResident,
    lastSavedAt,
    setSelectedResidentId,
    updateResident,
    addResident,
    duplicateResident,
    deleteResident,
    getRelationship,
    updateRelationship,
    appendNews,
    clearNews,
    setSpeechSettings,
    setGeneratorConfig,
    setLightweightMode,
    exportJson,
    importJson,
    resetToPresets,
  };
}
