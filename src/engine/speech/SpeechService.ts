// Web Speech API ＆ Web Audio API（モゴモゴ声合成）による音声読み上げ＆口パク連動サービス
import type { VoiceConfig } from '../../types/character';
import type { SpeechSettings } from '../../types/island';

export interface SpeakOptions {
  text: string;
  voice: VoiceConfig;
  settings: SpeechSettings;
  onStart?: () => void;
  onEnd?: () => void;
}

type VowelKey = 'a' | 'i' | 'u' | 'e' | 'o';

// キャラクターボイス向けの母音フォルマント周波数（F1, F2）
const VOWEL_FORMANTS: Record<VowelKey, [number, number]> = {
  a: [860, 1420],
  i: [380, 2400],
  u: [420, 1180],
  e: [590, 2020],
  o: [540, 1020],
};

// かな文字から母音を推定するための文字テーブル
const VOWEL_A_CHARS = 'あかさたなはまやらわがざだばぱぁゃアカサタナハマヤラワガザダバパァャ';
const VOWEL_I_CHARS = 'いきしちにひみりぎじぢびぴぃイキシチニヒミリギジヂビピィ';
const VOWEL_U_CHARS = 'うくすつぬふむゆるぐずづぶぷぅゅゔウクスツヌフムユルグズヅブプゥュヴ';
const VOWEL_E_CHARS = 'えけせてねへめれげぜでべぺぇエケセテネヘメレゲゼデベペェ';
const VOWEL_O_CHARS = 'おこそとのほもよろをごぞどぼぽぉょオコソトノホモヨロヲゴゾドボポォョ';
const PAUSE_CHARS = '、。！？!?,.\n\r 　…・♪〜~';

interface AudioContextHost {
  webkitAudioContext?: typeof AudioContext;
}

function classifyVowel(ch: string, prevVowel: VowelKey): VowelKey | 'pause' | 'extend' {
  if (PAUSE_CHARS.includes(ch)) return 'pause';
  if (ch === 'ー' || ch === '－') return 'extend';
  if (ch === 'っ' || ch === 'ッ') return 'pause';
  if (ch === 'ん' || ch === 'ン') return 'u';
  if (VOWEL_A_CHARS.includes(ch)) return 'a';
  if (VOWEL_I_CHARS.includes(ch)) return 'i';
  if (VOWEL_U_CHARS.includes(ch)) return 'u';
  if (VOWEL_E_CHARS.includes(ch)) return 'e';
  if (VOWEL_O_CHARS.includes(ch)) return 'o';
  // 漢字・英数字などは文字コードから安定した母音へ割り当て
  const code = ch.charCodeAt(0);
  if (code < 0x30) return 'pause';
  const keys: VowelKey[] = ['a', 'i', 'u', 'e', 'o'];
  return keys[(code + prevVowel.charCodeAt(0)) % keys.length];
}

class SpeechService {
  private cachedJaVoice: SpeechSynthesisVoice | null = null;
  private fallbackTimer: number | null = null;
  private audioCtx: AudioContext | null = null;
  private activeMumbleNodes: Array<AudioNode & { stop?: (when?: number) => void }> = [];
  private activeMumbleGain: GainNode | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.pickJapaneseVoice();
      window.speechSynthesis.onvoiceschanged = () => {
        this.pickJapaneseVoice();
      };
    }
  }

  private pickJapaneseVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoices.length === 0) {
      this.cachedJaVoice = null;
      return;
    }

    // 高めで軽快な声になりやすい日本語ボイスを優先選択
    const preferredPatterns = ['nanami', 'ayumi', 'haruka', 'kyoko', 'sayaka', 'google'];
    for (const pat of preferredPatterns) {
      const hit = jaVoices.find((v) => v.name.toLowerCase().includes(pat));
      if (hit) {
        this.cachedJaVoice = hit;
        return;
      }
    }

    this.cachedJaVoice = jaVoices.find((v) => v.localService) ?? jaVoices[0] ?? null;
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor = window.AudioContext ?? (window as unknown as AudioContextHost).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.audioCtx = new Ctor();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public stop(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }

    // Web Audio モゴモゴ声の停止・クリーンアップ
    if (this.activeMumbleGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.activeMumbleGain.gain.cancelScheduledValues(now);
        this.activeMumbleGain.gain.setTargetAtTime(0.0001, now, 0.015);
      } catch {
        // 無視
      }
      this.activeMumbleGain = null;
    }
    for (const node of this.activeMumbleNodes) {
      try {
        node.stop?.();
      } catch {
        // 既に停止済み
      }
      try {
        node.disconnect();
      } catch {
        // 無視
      }
    }
    this.activeMumbleNodes = [];

    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // 無視
      }
    }
  }

  /** Web Audio API でフォルマント＋こもりフィルターを掛けたモゴモゴ声を合成再生 */
  private speakMumble(options: SpeakOptions): void {
    const { text, voice, settings, onStart, onEnd } = options;
    const rate = Math.max(0.6, Math.min(2.2, voice.rate));
    const pitch = Math.max(0.5, Math.min(2.0, voice.pitch));

    const ctx = this.getAudioContext();
    if (!ctx) {
      const estimatedMs = Math.max(900, Math.min(4800, (text.length * 105) / rate));
      onStart?.();
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = null;
        onEnd?.();
      }, estimatedMs);
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // 自動再生制限時は無音フォールバック
      });
    }

    // マスター出力（モゴモゴこもりローパス＋コンプレッサー風バランス）
    const masterGain = ctx.createGain();
    const muffleFilter = ctx.createBiquadFilter();
    muffleFilter.type = 'lowpass';
    muffleFilter.frequency.value = 1550 + pitch * 260;
    muffleFilter.Q.value = 1.3;

    const volume = Math.max(0.05, Math.min(1, settings.volume)) * 0.34;
    masterGain.gain.value = volume;

    muffleFilter.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.activeMumbleGain = masterGain;

    // フォルマント用バンドパスフィルター（F1 / F2 並列）
    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.Q.value = 4.2;

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.Q.value = 5.2;

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 1.15;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.72;

    // 少し鼻にかかった可愛らしさを足すサブの三角波パス
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.28;

    formant1.connect(f1Gain);
    formant2.connect(f2Gain);
    f1Gain.connect(muffleFilter);
    f2Gain.connect(muffleFilter);
    bodyGain.connect(muffleFilter);

    // 音源オシレーター（のこぎり波＋三角波で声帯の響きを再現）
    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';

    // 音節エンベロープ用ゲイン
    const envGain = ctx.createGain();
    envGain.gain.value = 0.0001;

    oscMain.connect(envGain);
    oscSub.connect(envGain);
    envGain.connect(formant1);
    envGain.connect(formant2);
    envGain.connect(bodyGain);

    this.activeMumbleNodes = [
      oscMain,
      oscSub,
      envGain,
      formant1,
      formant2,
      f1Gain,
      f2Gain,
      bodyGain,
      muffleFilter,
      masterGain,
    ];

    // テキストを最大36文字程度に収めて軽快にスケジュール
    const chars = Array.from(text.trim()).slice(0, 36);
    const isQuestion = text.includes('？') || text.includes('?');
    const isExcited = text.includes('！') || text.includes('!');

    // 高めで可愛い基本周波数レンジ（pitch 1.0 → ~360Hz, 1.8 → ~510Hz）
    const baseFreq = 185 + pitch * 180;
    const formantShift = 0.92 + pitch * 0.16;
    const syllableSec = 0.088 / rate;
    const now = ctx.currentTime + 0.02;

    let t = now;
    let prevVowel: VowelKey = 'a';

    oscMain.frequency.setValueAtTime(baseFreq, now);
    oscSub.frequency.setValueAtTime(baseFreq * 0.5, now);

    chars.forEach((ch, idx) => {
      const progress = chars.length > 1 ? idx / (chars.length - 1) : 0;
      const kind = classifyVowel(ch, prevVowel);

      if (kind === 'pause') {
        const pauseLen = ch === 'っ' || ch === 'ッ' ? syllableSec * 0.65 : syllableSec * 1.15;
        envGain.gain.setTargetAtTime(0.0001, t, 0.01);
        t += pauseLen;
        return;
      }

      const vowel: VowelKey = kind === 'extend' ? prevVowel : kind;
      prevVowel = vowel;

      const [f1, f2] = VOWEL_FORMANTS[vowel];
      // 文字ごとの自然なピッチ揺らぎ＋語尾の抑揚
      const hash = ((ch.charCodeAt(0) * 31 + idx * 17) % 11) - 5; // -5..5
      let intonation = 1.0 + hash * 0.014;
      if (progress < 0.2) {
        intonation *= 1.04;
      } else if (progress > 0.78) {
        if (isQuestion) {
          intonation *= 1.16;
        } else if (isExcited) {
          intonation *= 1.09;
        } else {
          intonation *= 0.92;
        }
      }

      const noteFreq = Math.max(120, Math.min(780, baseFreq * intonation));
      const dur = kind === 'extend' ? syllableSec * 1.15 : syllableSec;

      // フォルマント＆ピッチを素早くスライド（モゴモゴと繋がる感じ）
      formant1.frequency.setTargetAtTime(f1 * formantShift, t, 0.012);
      formant2.frequency.setTargetAtTime(f2 * formantShift, t, 0.012);
      oscMain.frequency.setTargetAtTime(noteFreq, t, 0.012);
      oscSub.frequency.setTargetAtTime(noteFreq * 0.502, t, 0.012);

      // アタック〜ディケイの丸いエンベロープ
      envGain.gain.setValueAtTime(0.001, t);
      envGain.gain.linearRampToValueAtTime(1.0, t + Math.min(0.014, dur * 0.22));
      envGain.gain.setValueAtTime(0.88, t + dur * 0.62);
      envGain.gain.linearRampToValueAtTime(0.001, t + dur * 0.96);

      t += dur;
    });

    const totalSec = Math.max(0.45, t - now + 0.06);
    oscMain.start(now);
    oscSub.start(now);
    oscMain.stop(now + totalSec);
    oscSub.stop(now + totalSec);

    onStart?.();
    this.fallbackTimer = window.setTimeout(() => {
      this.fallbackTimer = null;
      this.activeMumbleNodes = [];
      this.activeMumbleGain = null;
      onEnd?.();
    }, Math.ceil(totalSec * 1000) + 40);
  }

  public speak(options: SpeakOptions): void {
    this.stop();

    const { text, voice, settings, onStart, onEnd } = options;
    const safeRate = Math.max(0.6, Math.min(2.2, voice.rate));
    const estimatedMs = Math.max(1000, Math.min(5200, (text.length * 125) / safeRate));

    // 音声OFF時は口パク用タイマーのみ駆動
    if (!settings.enabled) {
      onStart?.();
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = null;
        onEnd?.();
      }, estimatedMs);
      return;
    }

    // モゴモゴ声モード（Web Audio API 合成・完全無料＆エフェクト付き）
    if (settings.voiceMode === 'mumble') {
      this.speakMumble(options);
      return;
    }

    // Web Speech API 非対応ブラウザではモゴモゴ声へ自動フォールバック
    if (!this.isSupported()) {
      this.speakMumble(options);
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ja-JP';
      utter.pitch = Math.max(0.5, Math.min(2.0, voice.pitch));
      utter.rate = safeRate;
      utter.volume = Math.max(0, Math.min(1, settings.volume));
      if (this.cachedJaVoice) {
        utter.voice = this.cachedJaVoice;
      }

      let finished = false;
      const finishOnce = () => {
        if (finished) return;
        finished = true;
        if (this.fallbackTimer !== null) {
          window.clearTimeout(this.fallbackTimer);
          this.fallbackTimer = null;
        }
        onEnd?.();
      };

      utter.onstart = () => {
        onStart?.();
      };
      utter.onend = finishOnce;
      utter.onerror = finishOnce;

      // ブラウザ自動再生制限や無反応時の安全フォールバック
      onStart?.();
      this.fallbackTimer = window.setTimeout(finishOnce, estimatedMs + 2000);
      window.speechSynthesis.speak(utter);
    } catch {
      onStart?.();
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = null;
        onEnd?.();
      }, estimatedMs);
    }
  }
}

export const speechService = new SpeechService();
