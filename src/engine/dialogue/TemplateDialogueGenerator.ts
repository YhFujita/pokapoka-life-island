// 性格パラメータと好感度に応じた多彩なほのぼの会話・ニュース生成モック実装
import { getPersonalityMeta } from '../../data/styleOptions';
import { RELATIONSHIP_STATUS_META } from '../../store/useGameStore';
import type { EmotionIconType, EmotionType, PersonalityType, ResidentData } from '../../types/character';
import type { ConversationScript, DialogueLine, NewsLogItem } from '../../types/island';
import type {
  ConversationContext,
  DialogueGenerator,
  IslandEventContext,
} from './DialogueGenerator';

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// 性格ごとの語尾・口調バリエーション
const GREETINGS_BY_PERSONALITY: Record<PersonalityType, string[]> = {
  energetic: [
    'おーっす、{B}！きょうも元気いっぱいだね！',
    'やっほー{B}！ちょうど話したかったんだー！',
    '{B}！いい天気だし、なんか楽しいことしない？',
  ],
  gentle: [
    'あら、{B}さん。のんびりお散歩ですか？',
    'ふふ、{B}に会えてほっとしたよ〜。',
    '{B}、きょうは風がとっても気持ちいいね。',
  ],
  cool: [
    'よお、{B}。奇遇だな。',
    '{B}か。ちょっと気になることがあったんだ。',
    'お疲れさま、{B}。島の空気も悪くないな。',
  ],
  romantic: [
    'わぁ、{B}…！なんだか運命を感じる出会いね♪',
    '{B}！いま空の雲がハートに見えたんだよ〜！',
    'ねえ{B}、島の風ってちょっと詩的だと思わない？',
  ],
  playful: [
    'よっ、{B}！きょうの運勢、大吉っぽい顔してるね！',
    'おっ{B}じゃん！ちょっと聞いてよ、すごいネタ思いついた！',
    'ハロー{B}！ひまそうだったから突撃してみたよ〜！',
  ],
  reliable: [
    'おつかれさま、{B}。体調はどう？',
    '{B}、ちょうどよかった！ちょっと相談があるんだ。',
    'こんにちは、{B}。きょうも島は平和そうだね。',
  ],
};

interface ScenarioTemplate {
  topic: string;
  minAffinity: number;
  maxAffinity: number;
  affinityRange: [number, number];
  buildLines: (a: ResidentData, b: ResidentData, trigger: ConversationContext['trigger']) => DialogueLine[];
  buildSummary: (a: ResidentData, b: ResidentData) => string;
}

const SCENARIOS: ScenarioTemplate[] = [
  {
    topic: '大好物グルメ談義',
    minAffinity: -20,
    maxAffinity: 100,
    affinityRange: [6, 14],
    buildLines: (a, b) => [
      {
        speakerId: a.id,
        text: `ねえ${b.nickname}！ぼく、${a.favoriteFood}がどうしても食べたくてさ〜！`,
        emotion: 'happy',
        icon: 'sparkle',
        durationMs: 2800,
      },
      {
        speakerId: b.id,
        text: `うわぁ、${a.favoriteFood}いいよね！ちなみに私は${b.favoriteFood}派なんだ♪`,
        emotion: 'happy',
        icon: 'music',
        durationMs: 2900,
      },
      {
        speakerId: a.id,
        text: `じゃあ今度、${a.favoriteFood}と${b.favoriteFood}の食べ比べパーティーしようよ！`,
        emotion: 'happy',
        icon: 'heart',
        durationMs: 3000,
      },
      {
        speakerId: b.id,
        text: 'それ最高！おなかすいてきちゃった！',
        emotion: 'happy',
        icon: 'sparkle',
        durationMs: 2400,
      },
    ],
    buildSummary: (a, b) =>
      `${a.name}と${b.name}が「${a.favoriteFood}」と「${b.favoriteFood}」のグルメ談義で大盛り上がり！`,
  },
  {
    topic: '空から降ってきたドッキリ',
    minAffinity: -100,
    maxAffinity: 100,
    affinityRange: [4, 13],
    buildLines: (a, b, trigger) =>
      trigger === 'drop'
        ? [
            {
              speakerId: a.id,
              text: `うわわっ！急に空から運ばれて${b.name}の目の前に着地しちゃった！`,
              emotion: 'surprised',
              icon: 'sweat',
              durationMs: 3000,
            },
            {
              speakerId: b.id,
              text: `びっくりしたー！でも${a.name}とちょうど話したかったからナイス着地だよ！`,
              emotion: 'happy',
              icon: 'sparkle',
              durationMs: 3000,
            },
            {
              speakerId: a.id,
              text: 'えへへ、そう言ってもらえると安心したよ〜！',
              emotion: 'happy',
              icon: 'heart',
              durationMs: 2500,
            },
          ]
        : [
            {
              speakerId: a.id,
              text: `そういえば${b.name}、この島ってたまに空からつまみ上げられるよね？`,
              emotion: 'surprised',
              icon: 'sweat',
              durationMs: 3000,
            },
            {
              speakerId: b.id,
              text: 'わかる〜！手足が勝手にバタバタしちゃうんだよね！',
              emotion: 'happy',
              icon: 'music',
              durationMs: 2800,
            },
            {
              speakerId: a.id,
              text: 'あれ、ちょっとアトラクションみたいでクセになるかも？',
              emotion: 'happy',
              icon: 'sparkle',
              durationMs: 2700,
            },
          ],
    buildSummary: (a, b) => `${a.name}と${b.name}が「空からつまみ上げられる不思議体験」で意気投合した。`,
  },
  {
    topic: 'くだらないダジャレ勝負',
    minAffinity: -30,
    maxAffinity: 100,
    affinityRange: [-4, 12],
    buildLines: (a, b) => {
      const jokes = [
        '布団がふっとんだ！……どう、今の？',
        'アルミ缶の上にあるミカン！……キマったでしょ？',
        'パンダの好きな食べ物はパンだ！……なんちゃって！',
      ];
      const liked = (a.personality.uniqueness + b.personality.kindness) > 125 || Math.random() < 0.65;
      return [
        {
          speakerId: a.id,
          text: `${b.nickname}、とっておきのギャグ聞いて！${pick(jokes)}`,
          emotion: 'happy',
          icon: 'music',
          durationMs: 3100,
        },
        liked
          ? {
              speakerId: b.id,
              text: 'ぶっ…！くやしいけどちょっと笑っちゃったじゃん！',
              emotion: 'happy',
              icon: 'sparkle',
              durationMs: 2800,
            }
          : {
              speakerId: b.id,
              text: '……しーん。なんだか急に涼しくなった気がするよ。',
              emotion: 'sad',
              icon: 'sweat',
              durationMs: 2800,
            },
        liked
          ? {
              speakerId: a.id,
              text: 'やったー！また新作ができたら真っ先に披露するね！',
              emotion: 'happy',
              icon: 'heart',
              durationMs: 2700,
            }
          : {
              speakerId: a.id,
              text: 'うぅっ、次は絶対に笑わせてみせるからな〜！',
              emotion: 'angry',
              icon: 'anger',
              durationMs: 2700,
            },
      ];
    },
    buildSummary: (a, b) => `${a.name}が${b.name}にとっておきのダジャレを披露した。`,
  },
  {
    topic: 'ファッションチェック',
    minAffinity: 0,
    maxAffinity: 100,
    affinityRange: [7, 15],
    buildLines: (a, b) => [
      {
        speakerId: a.id,
        text: `ねえ${b.name}、きょうの服とっても似合ってるね！センスいいな〜！`,
        emotion: 'happy',
        icon: 'sparkle',
        durationMs: 2900,
      },
      {
        speakerId: b.id,
        text: `ほんと！？${a.name}に褒められるとめっちゃ嬉しいよ！`,
        emotion: 'happy',
        icon: 'heart',
        durationMs: 2700,
      },
      {
        speakerId: a.id,
        text: '今度いっしょにおそろいコーデでも考えてみようか♪',
        emotion: 'happy',
        icon: 'music',
        durationMs: 2800,
      },
    ],
    buildSummary: (a, b) => `${a.name}が${b.name}のファッションを絶賛し、仲がぐっと深まった！`,
  },
  {
    topic: 'ちょっとした意見のすれ違い',
    minAffinity: -100,
    maxAffinity: 45,
    affinityRange: [-14, -4],
    buildLines: (a, b) => [
      {
        speakerId: a.id,
        text: `ちょっと${b.name}！きのうの「きのこ派かたけのこ派か」論争、まだ決着ついてないよ！`,
        emotion: 'angry',
        icon: 'anger',
        durationMs: 3200,
      },
      {
        speakerId: b.id,
        text: 'むむっ、それだけは一歩も譲れないってば！',
        emotion: 'angry',
        icon: 'anger',
        durationMs: 2700,
      },
      {
        speakerId: a.id,
        text: 'ぷんぷん！もう、頭を冷やして出直してくる！',
        emotion: 'angry',
        icon: 'sweat',
        durationMs: 2600,
      },
    ],
    buildSummary: (a, b) => `${a.name}と${b.name}がお菓子の好み論争でちょっとした言い合いになってしまった…`,
  },
  {
    topic: '親友・なかよしトーク',
    minAffinity: 35,
    maxAffinity: 100,
    affinityRange: [9, 18],
    buildLines: (a, b) => [
      {
        speakerId: a.id,
        text: `${b.nickname}と一緒にいると、島での毎日がほんとに楽しいよ！`,
        emotion: 'happy',
        icon: 'heart',
        durationMs: 2900,
      },
      {
        speakerId: b.id,
        text: `私もだよ、${a.nickname}！これからもずっと仲良くしようね！`,
        emotion: 'happy',
        icon: 'heart',
        durationMs: 2800,
      },
      {
        speakerId: a.id,
        text: 'うん！今度いっしょに夕日を見にいこう♪',
        emotion: 'happy',
        icon: 'sparkle',
        durationMs: 2600,
      },
    ],
    buildSummary: (a, b) => `${a.name}と${b.name}が絆を確かめ合い、ハートがいっぱい飛び交っていた！`,
  },
  {
    topic: '仲直りのきっかけ',
    minAffinity: -100,
    maxAffinity: -5,
    affinityRange: [10, 20],
    buildLines: (a, b) => [
      {
        speakerId: a.id,
        text: `あのさ、${b.name}…こないだはちょっと言いすぎちゃってごめんね。`,
        emotion: 'sad',
        icon: 'sweat',
        durationMs: 3000,
      },
      {
        speakerId: b.id,
        text: `ううん、こっちも大人気なかったよ。${a.favoriteFood}でも食べながら仲直りしよう！`,
        emotion: 'happy',
        icon: 'sparkle',
        durationMs: 3100,
      },
      {
        speakerId: a.id,
        text: 'ありがとう！よかった〜、ほっとしたよ！',
        emotion: 'happy',
        icon: 'heart',
        durationMs: 2500,
      },
    ],
    buildSummary: (a, b) => `${a.name}と${b.name}が無事に仲直りし、笑顔が戻った！`,
  },
];

export class TemplateDialogueGenerator implements DialogueGenerator {
  public readonly id = 'template-mock-v1';
  public readonly displayName = '性格×好感度テンプレート生成エンジン';

  public async generateConversation(context: ConversationContext): Promise<ConversationScript> {
    const { residentA, residentB, relationship, trigger } = context;

    // つまみ上げドロップ時は一定確率でドッキリシナリオを優先
    let chosen: ScenarioTemplate;
    if (trigger === 'drop' && Math.random() < 0.55) {
      chosen = SCENARIOS[1];
    } else {
      const candidates = SCENARIOS.filter(
        (s) => relationship.affinity >= s.minAffinity && relationship.affinity <= s.maxAffinity
      );
      chosen = pick(candidates.length > 0 ? candidates : SCENARIOS);
    }

    // 性格相性ボーナス計算
    const energyDiff = Math.abs(residentA.personality.energy - residentB.personality.energy);
    const kindnessAvg = (residentA.personality.kindness + residentB.personality.kindness) / 2;
    const compatBonus = (kindnessAvg > 72 ? 3 : 0) + (energyDiff < 30 ? 2 : -1);

    const [minD, maxD] = chosen.affinityRange;
    const rawDelta = Math.round(minD + Math.random() * (maxD - minD)) + compatBonus;
    const affinityDelta = rawDelta === 0 ? 2 : rawDelta;

    // 冒頭に性格別のあいさつを1行差し込む（ドロップドッキリ以外）
    const baseLines = chosen.buildLines(residentA, residentB, trigger);
    const lines: DialogueLine[] = [];

    if (trigger !== 'drop') {
      const greetTpl = pick(GREETINGS_BY_PERSONALITY[residentA.personality.type]);
      const greetText = greetTpl.replaceAll('{B}', residentB.nickname || residentB.name);
      const greetEmotion: EmotionType = relationship.affinity < -20 ? 'neutral' : 'happy';
      const greetIcon: EmotionIconType = relationship.affinity < -20 ? 'chat' : 'music';
      lines.push({
        speakerId: residentA.id,
        text: greetText,
        emotion: greetEmotion,
        icon: greetIcon,
        durationMs: 2500,
      });
    }
    lines.push(...baseLines);

    return {
      id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      residentAId: residentA.id,
      residentBId: residentB.id,
      topic: chosen.topic,
      lines,
      affinityDelta,
      summary: chosen.buildSummary(residentA, residentB),
    };
  }

  public async generateNewsArticle(context: IslandEventContext): Promise<NewsLogItem> {
    const now = Date.now();
    const id = `news_${now}_${Math.random().toString(36).slice(2, 6)}`;

    if (context.type === 'relationship_changed' && context.nextStatus) {
      const meta = RELATIONSHIP_STATUS_META[context.nextStatus];
      const pA = getPersonalityMeta(context.residentA.personality.type).label;
      const pB = getPersonalityMeta(context.residentB.personality.type).label;
      return {
        id,
        timestamp: now,
        category: 'relationship',
        title: `【速報】${context.residentA.name}と${context.residentB.name}が「${meta.label}」に！ ${meta.emoji}`,
        body: `${pA}の${context.residentA.name}と${pB}の${context.residentB.name}の関係が「${meta.label}」（好感度 ${context.nextAffinity ?? 0}）へ変化しました！`,
        residentIds: [context.residentA.id, context.residentB.id],
        affinityDelta: context.affinityDelta,
      };
    }

    return {
      id,
      timestamp: now,
      category: 'conversation',
      title: `💬 ${context.topic ?? '島のおしゃべり'}`,
      body:
        context.summary ??
        `${context.residentA.name}と${context.residentB.name}が楽しくおしゃべりしました。`,
      residentIds: [context.residentA.id, context.residentB.id],
      affinityDelta: context.affinityDelta,
    };
  }
}
