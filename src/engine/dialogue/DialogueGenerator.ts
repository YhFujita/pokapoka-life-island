// 将来のローカルLLM / 外部AI API接続を見据えた疎結合インターフェース（DialogueGenerator）
import type { ResidentData } from '../../types/character';
import type {
  ConversationScript,
  GeneratorConfig,
  NewsLogItem,
  RelationshipData,
  RelationshipStatus,
} from '../../types/island';

export interface ConversationContext {
  residentA: ResidentData;
  residentB: ResidentData;
  relationship: RelationshipData;
  trigger: 'proximity' | 'drop' | 'manual';
  environment: 'island' | 'room';
}

export interface IslandEventContext {
  type: 'conversation_finished' | 'relationship_changed' | 'dropped_near';
  residentA: ResidentData;
  residentB: ResidentData;
  topic?: string;
  summary?: string;
  affinityDelta?: number;
  prevStatus?: RelationshipStatus;
  nextStatus?: RelationshipStatus;
  nextAffinity?: number;
}

/**
 * 会話スクリプト・島内ニュース生成の抽象インターフェース。
 * 実装を差し替えることでテンプレート生成からローカルLLM（Ollama等）や外部AI APIへ移行可能。
 */
export interface DialogueGenerator {
  readonly id: string;
  readonly displayName: string;
  generateConversation(context: ConversationContext): Promise<ConversationScript>;
  generateNewsArticle(context: IslandEventContext): Promise<NewsLogItem>;
}

/**
 * 将来拡張用：OpenAI互換API / ローカルLLMエンドポイント向けアダプタの骨組み。
 * エンドポイント未設定・通信失敗時はフォールバック生成器に安全に委譲する。
 */
export class ExternalApiDialogueGenerator implements DialogueGenerator {
  public readonly id = 'external-llm-adapter';
  public readonly displayName = '外部AI / ローカルLLM（フォールバック付き）';

  constructor(
    private readonly config: GeneratorConfig,
    private readonly fallback: DialogueGenerator
  ) {}

  public async generateConversation(context: ConversationContext): Promise<ConversationScript> {
    if (!this.config.endpointUrl.trim()) {
      return this.fallback.generateConversation(context);
    }
    try {
      const response = await fetch(this.config.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.config.modelName || 'local-llm',
          type: 'conversation',
          context,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as Partial<ConversationScript>;
      if (Array.isArray(data.lines) && data.lines.length > 0) {
        return data as ConversationScript;
      }
    } catch (err) {
      console.warn('外部AIエンドポイント接続に失敗したためテンプレート生成にフォールバックします:', err);
    }
    return this.fallback.generateConversation(context);
  }

  public async generateNewsArticle(context: IslandEventContext): Promise<NewsLogItem> {
    return this.fallback.generateNewsArticle(context);
  }
}
