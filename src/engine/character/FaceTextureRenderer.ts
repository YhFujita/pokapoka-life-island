// 2D HTML5 Canvas による顔パーツ＋表情＋まばたき＋口パク＋フェイスペイント合成レンダラー
import * as THREE from 'three';
import type { EmotionType, FaceConfig } from '../../types/character';

const CANVAS_SIZE = 512;

export interface FaceDynamicState {
  emotion: EmotionType;
  blink: number;     // 0 (開) .. 1 (閉)
  mouthOpen: number; // 0 (閉) .. 1 (全開)
}

export class FaceTextureRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;

  private paintUrl: string | null = null;
  private paintImage: HTMLImageElement | null = null;
  private paintLoaded = false;

  private lastFace: FaceConfig | null = null;
  private lastState: FaceDynamicState = { emotion: 'neutral', blink: 0, mouthOpen: 0 };

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_SIZE;
    this.canvas.height = CANVAS_SIZE;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D Canvas context の初期化に失敗しました');
    }
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.texture.needsUpdate = true;
  }

  public setFacePaint(dataUrl: string | null): void {
    if (this.paintUrl === dataUrl) return;
    this.paintUrl = dataUrl;
    this.paintLoaded = false;
    this.paintImage = null;

    if (!dataUrl) {
      if (this.lastFace) {
        this.render(this.lastFace, this.lastState);
      }
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (this.paintUrl === dataUrl) {
        this.paintImage = img;
        this.paintLoaded = true;
        if (this.lastFace) {
          this.render(this.lastFace, this.lastState);
        }
      }
    };
    img.src = dataUrl;
  }

  public render(face: FaceConfig, state: FaceDynamicState): void {
    this.lastFace = face;
    this.lastState = state;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 1. ほっぺ（チーク）
    this.drawCheeks(ctx, face, state);
    // 2. 鼻
    this.drawNose(ctx, face);
    // 3. 口（感情＋口パク）
    this.drawMouth(ctx, face, state);
    // 4. 目（感情＋まばたき）
    this.drawEyes(ctx, face, state);
    // 5. 眉（感情連動）
    this.drawEyebrows(ctx, face, state);
    // 6. フェイスペイントレイヤー（メガネの下に自然に重ねる）
    if (this.paintLoaded && this.paintImage) {
      ctx.drawImage(this.paintImage, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    // 7. メガネ
    this.drawGlasses(ctx, face);

    this.texture.needsUpdate = true;
  }

  private drawCheeks(ctx: CanvasRenderingContext2D, face: FaceConfig, state: FaceDynamicState): void {
    const c = face.cheeks;
    if (c.style === 'none' && state.emotion !== 'happy') return;

    const style = c.style === 'none' ? 'round' : c.style;
    const baseOpacity = c.style === 'none' ? 0.28 : c.opacity;
    const extraOpacity = state.emotion === 'happy' ? Math.min(0.85, baseOpacity + 0.18) : baseOpacity;

    const cx = CANVAS_SIZE * 0.5;
    const cy = CANVAS_SIZE * (0.58 - c.y * 0.12);
    const offset = CANVAS_SIZE * 0.185 * c.spacing;
    const r = 34 * c.size;

    ctx.save();
    ctx.globalAlpha = extraOpacity;

    for (const side of [-1, 1]) {
      const x = cx + side * offset;
      if (style === 'round' || style === 'oval') {
        const grad = ctx.createRadialGradient(x, cy, r * 0.1, x, cy, r);
        grad.addColorStop(0, c.color);
        grad.addColorStop(1, 'rgba(255, 130, 160, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, cy, style === 'oval' ? r * 1.25 : r, style === 'oval' ? r * 0.78 : r, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'freckles') {
        ctx.fillStyle = '#9c5a3c';
        const pts = [
          [-12, -5], [0, -8], [12, -3], [-6, 6], [8, 7],
        ];
        for (const [dx, dy] of pts) {
          ctx.beginPath();
          ctx.arc(x + dx * c.size, cy + dy * c.size, 3.2 * c.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style === 'blush_lines') {
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 4.5 * c.size;
        ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 11 * c.size - 4, cy + 9 * c.size);
          ctx.lineTo(x + i * 11 * c.size + 4, cy - 9 * c.size);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  private drawNose(ctx: CanvasRenderingContext2D, face: FaceConfig): void {
    const n = face.nose;
    const cx = CANVAS_SIZE * 0.5;
    const cy = CANVAS_SIZE * (0.54 - n.y * 0.14);
    const s = 22 * n.size;

    ctx.save();
    ctx.strokeStyle = '#6f4830';
    ctx.fillStyle = 'rgba(130, 75, 42, 0.22)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (n.style) {
      case 'triangle': {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.75);
        ctx.lineTo(cx - s * 0.65, cy + s * 0.55);
        ctx.lineTo(cx + s * 0.65, cy + s * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'round': {
        ctx.beginPath();
        ctx.arc(cx, cy + s * 0.1, s * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy + s * 0.1, s * 0.45, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        break;
      }
      case 'line': {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.8);
        ctx.lineTo(cx + s * 0.15, cy + s * 0.4);
        ctx.lineTo(cx - s * 0.25, cy + s * 0.5);
        ctx.stroke();
        break;
      }
      case 'button': {
        ctx.beginPath();
        ctx.arc(cx, cy + s * 0.1, s * 0.26, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(120, 68, 42, 0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx - s * 0.22, cy + s * 0.22, s * 0.08, 0, Math.PI * 2);
        ctx.arc(cx + s * 0.22, cy + s * 0.22, s * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = '#5c3b28';
        ctx.fill();
        break;
      }
      case 'hook': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.1, cy - s * 0.85);
        ctx.quadraticCurveTo(cx + s * 0.55, cy, cx + s * 0.1, cy + s * 0.55);
        ctx.quadraticCurveTo(cx - s * 0.3, cy + s * 0.65, cx - s * 0.4, cy + s * 0.35);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  private drawMouth(ctx: CanvasRenderingContext2D, face: FaceConfig, state: FaceDynamicState): void {
    const m = face.mouth;
    const cx = CANVAS_SIZE * 0.5;
    const cy = CANVAS_SIZE * (0.69 - m.y * 0.14);
    const s = 44 * m.size;
    const open = Math.max(0, Math.min(1, state.mouthOpen));

    ctx.save();
    ctx.strokeStyle = '#3c1e1e';
    ctx.fillStyle = m.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 発話中（口パク）が一定以上なら、口を開けたダイナミック形状で描画
    if (open > 0.12) {
      const rx = s * (0.58 + open * 0.24);
      const ry = s * (0.16 + open * 0.52);
      ctx.beginPath();
      if (state.emotion === 'angry') {
        ctx.roundRect(cx - rx, cy - ry * 0.8, rx * 2, ry * 1.6, 12);
      } else if (state.emotion === 'surprised') {
        ctx.ellipse(cx, cy, rx * 0.72, ry * 1.15, 0, 0, Math.PI * 2);
      } else {
        ctx.moveTo(cx - rx, cy - ry * 0.2);
        ctx.quadraticCurveTo(cx, cy - ry * 0.55, cx + rx, cy - ry * 0.2);
        ctx.quadraticCurveTo(cx + rx * 0.9, cy + ry * 1.2, cx, cy + ry * 1.1);
        ctx.quadraticCurveTo(cx - rx * 0.9, cy + ry * 1.2, cx - rx, cy - ry * 0.2);
      }
      ctx.fillStyle = '#7f1d2d';
      ctx.fill();
      ctx.stroke();

      // 舌
      if (open > 0.35) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#ff6b81';
        ctx.beginPath();
        ctx.ellipse(cx, cy + ry * 0.95, rx * 0.58, ry * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 感情による表情オーバライド
    if (state.emotion === 'surprised') {
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, s * 0.36, s * 0.48, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#8e2438';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (state.emotion === 'angry') {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.7, cy + s * 0.25);
      ctx.quadraticCurveTo(cx, cy - s * 0.35, cx + s * 0.7, cy + s * 0.25);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (state.emotion === 'sad') {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.62, cy + s * 0.28);
      ctx.quadraticCurveTo(cx, cy - s * 0.28, cx + s * 0.62, cy + s * 0.28);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (state.emotion === 'happy') {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.85, cy - s * 0.14);
      ctx.quadraticCurveTo(cx, cy - s * 0.04, cx + s * 0.85, cy - s * 0.14);
      ctx.quadraticCurveTo(cx + s * 0.7, cy + s * 0.75, cx, cy + s * 0.75);
      ctx.quadraticCurveTo(cx - s * 0.7, cy + s * 0.75, cx - s * 0.85, cy - s * 0.14);
      ctx.fillStyle = '#d9485b';
      ctx.fill();
      ctx.stroke();
      // 舌
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.52, s * 0.42, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ff8fa3';
      ctx.fill();
      ctx.restore();
      return;
    }

    // 通常時の各口スタイル
    switch (m.style) {
      case 'smile': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.72, cy - s * 0.1);
        ctx.quadraticCurveTo(cx, cy + s * 0.55, cx + s * 0.72, cy - s * 0.1);
        ctx.stroke();
        break;
      }
      case 'cat': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.72, cy - s * 0.05);
        ctx.quadraticCurveTo(cx - s * 0.36, cy + s * 0.42, cx, cy - s * 0.02);
        ctx.quadraticCurveTo(cx + s * 0.36, cy + s * 0.42, cx + s * 0.72, cy - s * 0.05);
        ctx.stroke();
        break;
      }
      case 'small': {
        ctx.beginPath();
        ctx.ellipse(cx, cy, s * 0.32, s * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'grin': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.82, cy - s * 0.12);
        ctx.quadraticCurveTo(cx, cy - s * 0.02, cx + s * 0.82, cy - s * 0.12);
        ctx.quadraticCurveTo(cx + s * 0.65, cy + s * 0.52, cx, cy + s * 0.52);
        ctx.quadraticCurveTo(cx - s * 0.65, cy + s * 0.52, cx - s * 0.82, cy - s * 0.12);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
        // 歯の縦線
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.06);
        ctx.lineTo(cx, cy + s * 0.48);
        ctx.stroke();
        break;
      }
      case 'open_smile': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.75, cy - s * 0.12);
        ctx.lineTo(cx + s * 0.75, cy - s * 0.12);
        ctx.quadraticCurveTo(cx + s * 0.65, cy + s * 0.65, cx, cy + s * 0.65);
        ctx.quadraticCurveTo(cx - s * 0.65, cy + s * 0.65, cx - s * 0.75, cy - s * 0.12);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'straight': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.62, cy + 2);
        ctx.lineTo(cx + s * 0.62, cy + 2);
        ctx.stroke();
        break;
      }
      case 'wavy': {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.75, cy + s * 0.08);
        ctx.bezierCurveTo(
          cx - s * 0.35, cy - s * 0.25,
          cx + s * 0.35, cy + s * 0.35,
          cx + s * 0.75, cy - s * 0.06
        );
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  private drawEyes(ctx: CanvasRenderingContext2D, face: FaceConfig, state: FaceDynamicState): void {
    const e = face.eyes;
    const cx = CANVAS_SIZE * 0.5;
    const cy = CANVAS_SIZE * (0.43 - e.y * 0.14);
    const offset = CANVAS_SIZE * 0.145 * e.spacing;
    const s = 34 * e.size;
    const blink = Math.max(0, Math.min(1, state.blink));

    for (const side of [-1, 1]) {
      const x = cx + side * offset;
      ctx.save();
      ctx.translate(x, cy);
      // 左右対称に傾ける
      const emotionAngle =
        state.emotion === 'angry' ? -14 : state.emotion === 'sad' ? 14 : 0;
      const rad = ((e.angle + emotionAngle) * Math.PI) / 180;
      ctx.rotate(side * rad);

      // まばたきで閉じている、または喜び表情（にっこり目）
      if (blink > 0.75 || state.emotion === 'happy') {
        ctx.strokeStyle = '#231f20';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (state.emotion === 'happy') {
          ctx.moveTo(-s * 0.85, s * 0.15);
          ctx.quadraticCurveTo(0, -s * 0.75, s * 0.85, s * 0.15);
        } else {
          ctx.moveTo(-s * 0.85, 0);
          ctx.quadraticCurveTo(0, s * 0.28, s * 0.85, 0);
        }
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // まばたき途中の縦潰しスケール
      const openScaleY = Math.max(0.15, 1 - blink * 0.9);
      const surpriseBoost = state.emotion === 'surprised' ? 1.18 : 1.0;
      ctx.scale(surpriseBoost, openScaleY * surpriseBoost);

      const drawPupilAndHighlight = (rx: number, ry: number, sparkle: boolean) => {
        // 白目
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#231f20';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 虹彩
        const irisR = Math.min(rx, ry) * (state.emotion === 'surprised' ? 0.56 : 0.74);
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(0, 0, irisR, 0, Math.PI * 2);
        ctx.fill();

        // 瞳孔
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.arc(0, 0, irisR * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // ハイライト
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-irisR * 0.34, -irisR * 0.34, irisR * (sparkle ? 0.36 : 0.25), 0, Math.PI * 2);
        ctx.fill();
        if (sparkle) {
          ctx.beginPath();
          ctx.arc(irisR * 0.3, irisR * 0.3, irisR * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      // 通常・各スタイルの特徴がはっきり分かる描き分け
      switch (e.style) {
        case 'round': {
          // 王道のぱっちり丸目
          drawPupilAndHighlight(s * 0.72, s * 0.76, false);
          break;
        }
        case 'sparkle': {
          // 縦長大きめ＋くるんとした3本まつ毛＋星形キラキラハイライト
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.78, s * 0.96, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          const irisR = s * 0.66;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.ellipse(0, s * 0.04, irisR * 0.92, irisR * 1.05, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#111111';
          ctx.beginPath();
          ctx.arc(0, s * 0.06, irisR * 0.44, 0, Math.PI * 2);
          ctx.fill();

          // 大きめハイライト＋十字星キラキラ
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-irisR * 0.34, -irisR * 0.36, irisR * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(irisR * 0.34, irisR * 0.32, irisR * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(irisR * 0.28, -irisR * 0.44);
          ctx.lineTo(irisR * 0.28, -irisR * 0.14);
          ctx.moveTo(irisR * 0.13, -irisR * 0.29);
          ctx.lineTo(irisR * 0.43, -irisR * 0.29);
          ctx.stroke();

          // 上まぶたの太ライン＋3本まつ毛
          ctx.strokeStyle = '#1d1a1b';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-s * 0.84, -s * 0.18);
          ctx.quadraticCurveTo(0, -s * 1.18, s * 0.84, -s * 0.18);
          ctx.stroke();
          const lashAngles = [-0.75, -0.35, 0.15];
          for (const a of lashAngles) {
            const bx = side * Math.cos(a) * s * 0.78;
            const by = Math.sin(a) * s * 0.9 - s * 0.22;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + side * s * 0.26, by - s * 0.24);
            ctx.stroke();
          }
          break;
        }
        case 'droopy': {
          // 目尻が大きく下がった優しいたれ目（専用ベジェ輪郭）
          ctx.save();
          ctx.scale(side, 1); // 右側(外向き)が +X になるよう統一
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.moveTo(-s * 0.84, -s * 0.1);
          ctx.bezierCurveTo(-s * 0.35, -s * 0.95, s * 0.45, -s * 0.65, s * 0.94, s * 0.32);
          ctx.quadraticCurveTo(s * 0.15, s * 0.85, -s * 0.84, s * 0.25);
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.clip();

          // 少し下寄りの優しい瞳
          const irisR = s * 0.54;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(-s * 0.04, s * 0.08, irisR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.beginPath();
          ctx.arc(-s * 0.04, s * 0.08, irisR * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-s * 0.22, -s * 0.1, irisR * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 上まぶたの垂れ下がりライン
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 7.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-s * 0.86, -s * 0.1);
          ctx.bezierCurveTo(-s * 0.35, -s * 0.95, s * 0.45, -s * 0.65, s * 1.02, s * 0.4);
          ctx.stroke();
          // 下まぶたライン
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-s * 0.78, s * 0.24);
          ctx.quadraticCurveTo(s * 0.1, s * 0.76, s * 0.88, s * 0.34);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'sharp': {
          // 目尻がキリッと跳ね上がった鋭いつり目（アーモンド型）
          ctx.save();
          ctx.scale(side, 1); // +X が目尻（外側）
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#1b1b1b';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-s * 0.9, s * 0.32);
          ctx.quadraticCurveTo(-s * 0.1, -s * 0.62, s * 0.98, -s * 0.48);
          ctx.quadraticCurveTo(s * 0.42, s * 0.56, -s * 0.9, s * 0.32);
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.clip();

          const irisR = s * 0.48;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(s * 0.04, -s * 0.04, irisR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.beginPath();
          ctx.arc(s * 0.04, -s * 0.04, irisR * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-s * 0.1, -s * 0.18, irisR * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 鋭い跳ね上げアイライン
          ctx.strokeStyle = '#151515';
          ctx.lineWidth = 8.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-s * 0.92, s * 0.32);
          ctx.quadraticCurveTo(-s * 0.08, -s * 0.64, s * 1.1, -s * 0.58);
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-s * 0.82, s * 0.34);
          ctx.quadraticCurveTo(s * 0.35, s * 0.54, s * 0.94, -s * 0.36);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'half': {
          // 上半分が平らなまぶたでスパッと切れたジト目（半円形状）
          const rx = s * 0.88;
          const ry = s * 0.72;
          const lidY = -s * 0.14;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-rx, lidY);
          ctx.lineTo(rx, lidY);
          ctx.quadraticCurveTo(rx * 0.88, ry, 0, ry);
          ctx.quadraticCurveTo(-rx * 0.88, ry, -rx, lidY);
          ctx.closePath();
          ctx.fill();

          ctx.save();
          ctx.clip();
          const irisR = s * 0.52;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(0, s * 0.06, irisR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.beginPath();
          ctx.arc(0, s * 0.06, irisR * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-irisR * 0.32, s * 0.02, irisR * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 下縁ライン＋くっきり水平の太い上まぶた
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(-rx, lidY);
          ctx.quadraticCurveTo(-rx * 0.88, ry, 0, ry);
          ctx.quadraticCurveTo(rx * 0.88, ry, rx, lidY);
          ctx.stroke();

          ctx.lineWidth = 9.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-rx * 1.06, lidY);
          ctx.lineTo(rx * 1.06, lidY);
          ctx.stroke();
          break;
        }
        case 'dot': {
          // 白目なしの可愛いつぶらな黒豆瞳
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.36, s * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-s * 0.12, -s * 0.15, s * 0.13, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'happy_arc': {
          // にっこり糸目スマイル
          if (state.emotion === 'surprised') {
            drawPupilAndHighlight(s * 0.7, s * 0.75, false);
          } else {
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-s * 0.82, s * 0.2);
            ctx.quadraticCurveTo(0, -s * 0.68, s * 0.82, s * 0.2);
            ctx.stroke();
          }
          break;
        }
        case 'wide': {
          // 横に大きく開いた白目広め＋小さめ黒目のくりくりワイド目
          const rx = s * 1.02;
          const ry = s * 0.78;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          const irisR = s * 0.42;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(0, 0, irisR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.beginPath();
          ctx.arc(0, 0, irisR * 0.56, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-irisR * 0.34, -irisR * 0.32, irisR * 0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }

      // 悲しみ時の涙表現
      if (state.emotion === 'sad') {
        ctx.fillStyle = 'rgba(100, 195, 255, 0.88)';
        ctx.beginPath();
        ctx.arc(side * s * 0.35, s * 0.75, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawEyebrows(ctx: CanvasRenderingContext2D, face: FaceConfig, state: FaceDynamicState): void {
    const b = face.eyebrows;
    const cx = CANVAS_SIZE * 0.5;
    const emotionLift =
      state.emotion === 'surprised' ? -18 : state.emotion === 'angry' ? 12 : state.emotion === 'happy' ? -8 : 0;
    const cy = CANVAS_SIZE * (0.31 - b.y * 0.14) + emotionLift;
    const offset = CANVAS_SIZE * 0.15 * b.spacing;
    const w = 42 * b.size;

    const emotionAngle =
      state.emotion === 'angry' ? -24 : state.emotion === 'sad' ? 22 : state.emotion === 'happy' ? 6 : 0;

    for (const side of [-1, 1]) {
      const x = cx + side * offset;
      ctx.save();
      ctx.translate(x, cy);
      const rad = ((b.angle + emotionAngle) * Math.PI) / 180;
      ctx.rotate(side * rad);

      ctx.strokeStyle = b.color;
      ctx.fillStyle = b.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      switch (b.style) {
        case 'arch':
          ctx.lineWidth = 10 * b.size;
          ctx.beginPath();
          ctx.moveTo(-w * 0.8, 6);
          ctx.quadraticCurveTo(0, -14 * b.size, w * 0.8, 6);
          ctx.stroke();
          break;
        case 'straight':
          ctx.lineWidth = 10 * b.size;
          ctx.beginPath();
          ctx.moveTo(-w * 0.85, 0);
          ctx.lineTo(w * 0.85, 0);
          ctx.stroke();
          break;
        case 'thick':
          ctx.lineWidth = 17 * b.size;
          ctx.beginPath();
          ctx.moveTo(-w * 0.85, 2);
          ctx.lineTo(w * 0.85, -2);
          ctx.stroke();
          break;
        case 'worried':
          ctx.lineWidth = 9.5 * b.size;
          ctx.beginPath();
          ctx.moveTo(-w * 0.8, side > 0 ? -8 : 10);
          ctx.quadraticCurveTo(0, -6, w * 0.8, side > 0 ? 10 : -8);
          ctx.stroke();
          break;
        case 'sharp':
          ctx.beginPath();
          ctx.moveTo(-w * 0.9, 6);
          ctx.lineTo(0, -10 * b.size);
          ctx.lineTo(w * 0.9, 2);
          ctx.lineTo(0, 2);
          ctx.closePath();
          ctx.fill();
          break;
        case 'thin':
          ctx.lineWidth = 5.5 * b.size;
          ctx.beginPath();
          ctx.moveTo(-w * 0.85, 5);
          ctx.quadraticCurveTo(0, -10 * b.size, w * 0.85, 5);
          ctx.stroke();
          break;
      }

      ctx.restore();
    }
  }

  private drawGlasses(ctx: CanvasRenderingContext2D, face: FaceConfig): void {
    const g = face.glasses;
    if (g.style === 'none') return;

    const cx = CANVAS_SIZE * 0.5;
    const cy = CANVAS_SIZE * (0.44 - g.y * 0.14);
    const offset = CANVAS_SIZE * 0.155;
    const r = 46 * g.size;

    ctx.save();
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // ブリッジ（鼻の上のつなぎ）
    ctx.beginPath();
    ctx.moveTo(cx - offset + r * 0.9, cy);
    ctx.quadraticCurveTo(cx, cy - 10, cx + offset - r * 0.9, cy);
    ctx.stroke();

    // ツル（左右へ、Canvas端に干渉しない安全な長さ）
    ctx.beginPath();
    ctx.moveTo(cx - offset - r * 0.95, cy - 4);
    ctx.lineTo(Math.max(18, cx - offset - r * 1.4), cy - 8);
    ctx.moveTo(cx + offset + r * 0.95, cy - 4);
    ctx.lineTo(Math.min(CANVAS_SIZE - 18, cx + offset + r * 1.4), cy - 8);
    ctx.stroke();

    for (const side of [-1, 1]) {
      const x = cx + side * offset;
      if (g.style === 'round') {
        ctx.fillStyle = 'rgba(220, 245, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (g.style === 'square') {
        ctx.fillStyle = 'rgba(220, 245, 255, 0.22)';
        ctx.beginPath();
        ctx.roundRect(x - r * 1.05, cy - r * 0.78, r * 2.1, r * 1.56, 12);
        ctx.fill();
        ctx.stroke();
      } else if (g.style === 'sunglasses') {
        ctx.fillStyle = 'rgba(20, 24, 34, 0.84)';
        ctx.beginPath();
        ctx.roundRect(x - r * 1.1, cy - r * 0.78, r * 2.2, r * 1.56, 18);
        ctx.fill();
        ctx.stroke();
        // 反射光
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.65, cy - r * 0.45);
        ctx.lineTo(x - r * 0.15, cy + r * 0.35);
        ctx.stroke();
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 8;
      } else if (g.style === 'star') {
        ctx.fillStyle = 'rgba(255, 240, 150, 0.32)';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = (i * Math.PI) / 5 - Math.PI / 2;
          const dist = i % 2 === 0 ? r * 1.18 : r * 0.56;
          const px = x + Math.cos(rad) * dist;
          const py = cy + Math.sin(rad) * dist;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
