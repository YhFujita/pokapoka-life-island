// 頭上の感情アイコン（💢🎵💦❤✨💬💤）を 2D Canvas から生成する Billboard Sprite
import * as THREE from 'three';
import type { EmotionIconType } from '../../types/character';

const ICON_MAP: Record<Exclude<EmotionIconType, 'none'>, { symbol: string; bg: string; border: string }> = {
  heart: { symbol: '❤', bg: '#fff0f5', border: '#ff5c8a' },
  music: { symbol: '🎵', bg: '#f0f9ff', border: '#339af0' },
  anger: { symbol: '💢', bg: '#fff5f5', border: '#fa5252' },
  sweat: { symbol: '💦', bg: '#e7f5ff', border: '#22b8cf' },
  sparkle: { symbol: '✨', bg: '#fff9db', border: '#fab005' },
  chat: { symbol: '💬', bg: '#ffffff', border: '#4c8bf5' },
  sleep: { symbol: '💤', bg: '#f3f0ff', border: '#7950f2' },
};

export class EmotionSprite {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly material: THREE.SpriteMaterial;
  public readonly sprite: THREE.Sprite;
  private currentIcon: EmotionIconType = 'none';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 160;
    this.canvas.height = 160;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('EmotionSprite 2D context の初期化に失敗しました');
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.SpriteMaterial({
      map: this.texture,
      transparent: true,
      depthTest: false,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.scale.set(0.62, 0.62, 1);
    this.sprite.visible = false;
    this.sprite.renderOrder = 20;
  }

  public setIcon(icon: EmotionIconType): void {
    if (this.currentIcon === icon) return;
    this.currentIcon = icon;

    if (icon === 'none') {
      this.sprite.visible = false;
      return;
    }

    const cfg = ICON_MAP[icon];
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 160, 160);

    // 丸い吹き出しバッジ
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = cfg.bg;
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(80, 74, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 下の小さなしっぽ
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(68, 126);
    ctx.lineTo(80, 148);
    ctx.lineTo(92, 126);
    ctx.closePath();
    ctx.fillStyle = cfg.border;
    ctx.fill();
    ctx.restore();

    // 絵文字
    ctx.font = 'bold 58px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.symbol, 80, 78);

    this.texture.needsUpdate = true;
    this.sprite.visible = true;
  }

  public getIcon(): EmotionIconType {
    return this.currentIcon;
  }

  public dispose(): void {
    this.texture.dispose();
    this.material.dispose();
  }
}
