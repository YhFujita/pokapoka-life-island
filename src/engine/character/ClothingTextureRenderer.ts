// 服のプロシージャル 2D Canvas テクスチャ生成器（再利用・dispose管理）
import * as THREE from 'three';
import type { OutfitConfig } from '../../types/character';

const W = 512;
const H = 256;

export class ClothingTextureRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('服テクスチャ用 2D Canvas 初期化に失敗しました');
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
  }

  public render(outfit: OutfitConfig): void {
    const ctx = this.ctx;
    ctx.fillStyle = outfit.primaryColor;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    switch (outfit.pattern) {
      case 'solid': {
        // さりげない襟ぐりとポケット
        ctx.fillStyle = outfit.secondaryColor;
        ctx.fillRect(0, 0, W, 18);
        break;
      }
      case 'border': {
        ctx.fillStyle = outfit.secondaryColor;
        for (let y = 24; y < H; y += 40) {
          ctx.fillRect(0, y, W, 18);
        }
        break;
      }
      case 'stripe': {
        ctx.fillStyle = outfit.secondaryColor;
        for (let x = 0; x < W; x += 36) {
          ctx.fillRect(x, 0, 14, H);
        }
        break;
      }
      case 'dots': {
        ctx.fillStyle = outfit.secondaryColor;
        for (let row = 0; row < 6; row++) {
          for (let col = 0; col < 12; col++) {
            const x = col * 46 + (row % 2 === 0 ? 18 : 40);
            const y = row * 44 + 22;
            ctx.beginPath();
            ctx.arc(x, y, 11, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case 'stars': {
        ctx.fillStyle = outfit.secondaryColor;
        const drawStar = (cx: number, cy: number, r: number) => {
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            const d = i % 2 === 0 ? r : r * 0.45;
            const px = cx + Math.cos(a) * d;
            const py = cy + Math.sin(a) * d;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        };
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 8; col++) {
            drawStar(col * 64 + (row % 2 === 0 ? 28 : 60), row * 62 + 32, 16);
          }
        }
        break;
      }
      case 'check': {
        ctx.fillStyle = outfit.secondaryColor;
        ctx.globalAlpha = 0.55;
        for (let y = 0; y < H; y += 44) {
          ctx.fillRect(0, y, W, 20);
        }
        for (let x = 0; x < W; x += 44) {
          ctx.fillRect(x, 0, 20, H);
        }
        break;
      }
      case 'hoodie': {
        // 中央（+Z正面）のひもとカンガルーポケット
        const frontX = W * 0.5;
        ctx.strokeStyle = outfit.secondaryColor;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(frontX - 18, 12);
        ctx.lineTo(frontX - 18, 92);
        ctx.moveTo(frontX + 18, 12);
        ctx.lineTo(frontX + 18, 92);
        ctx.stroke();

        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.roundRect(frontX - 64, 148, 128, 76, 16);
        ctx.fill();
        // 裾リブ
        ctx.fillStyle = outfit.secondaryColor;
        ctx.fillRect(0, H - 24, W, 24);
        break;
      }
      case 'suit': {
        // 白シャツVゾーン＋ネクタイを前面(u=0.25付近と対称位置)に描画
        // Three.js CylinderGeometryはデフォルトで +Z が u=0.5 付近なので中央に描く
        const cx = W * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cx - 46, 0);
        ctx.lineTo(cx + 46, 0);
        ctx.lineTo(cx, 138);
        ctx.closePath();
        ctx.fill();

        // ネクタイ
        ctx.fillStyle = outfit.secondaryColor;
        ctx.beginPath();
        ctx.moveTo(cx - 12, 8);
        ctx.lineTo(cx + 12, 8);
        ctx.lineTo(cx + 18, 138);
        ctx.lineTo(cx, 165);
        ctx.lineTo(cx - 18, 138);
        ctx.closePath();
        ctx.fill();

        // ボタン
        ctx.fillStyle = '#1b1b1b';
        ctx.beginPath();
        ctx.arc(cx, 190, 7, 0, Math.PI * 2);
        ctx.arc(cx, 222, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
