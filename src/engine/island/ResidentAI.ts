// 住人の自律移動・障害物回避・休憩・つまみ上げ・落下物理を制御するステートマシン
import * as THREE from 'three';
import type { EmotionIconType, EmotionType, ResidentData } from '../../types/character';
import { ResidentCharacter3D } from '../character/ResidentCharacter3D';
import type { EnvironmentBounds, ObstacleCircle } from './IslandEnvironment';

export type ResidentAIState =
  | 'idle'
  | 'wander'
  | 'rest'
  | 'converse'
  | 'grabbed'
  | 'falling';

const IDLE_ICONS: EmotionIconType[] = ['music', 'sparkle', 'heart', 'none', 'none'];

export class ResidentAgent {
  public readonly id: string;
  public readonly character: ResidentCharacter3D;
  public state: ResidentAIState = 'idle';
  public stateLabel = 'のんびり中';

  private targetX = 0;
  private targetZ = 0;
  private stateTimer = 1.5;
  private walkSpeed = 1.85;
  private fallVelY = 0;
  public talkCooldown = 4.0;
  private converseLookTarget: THREE.Vector3 | null = null;

  constructor(data: ResidentData, spawnX: number, spawnZ: number) {
    this.id = data.id;
    this.character = new ResidentCharacter3D(data);
    this.character.rootGroup.position.set(spawnX, 0, spawnZ);
    this.character.rootGroup.rotation.y = Math.random() * Math.PI * 2;
    this.walkSpeed = 1.45 + (data.personality.energy / 100) * 0.85;
    this.stateTimer = 0.8 + Math.random() * 2.2;
  }

  public syncData(next: ResidentData): void {
    this.character.applyData(next);
    this.walkSpeed = 1.45 + (next.personality.energy / 100) * 0.85;
  }

  public get position(): THREE.Vector3 {
    return this.character.rootGroup.position;
  }

  public isAvailableForConversation(): boolean {
    return (
      (this.state === 'idle' || this.state === 'wander' || this.state === 'rest') &&
      this.talkCooldown <= 0
    );
  }

  public startGrab(): void {
    this.state = 'grabbed';
    this.stateLabel = 'つまみ上げられ中！';
    this.fallVelY = 0;
    this.converseLookTarget = null;
    this.character.setTalking(false);
    this.character.setEmotion('surprised');
    this.character.setAction('grabbed');
    this.character.showEmotionIcon('sweat');
  }

  public setGrabPosition(x: number, y: number, z: number, bounds: EnvironmentBounds): void {
    const clamped = this.clampToBounds(x, z, bounds);
    this.position.set(clamped.x, Math.max(0.8, y), clamped.z);
  }

  public releaseGrab(): void {
    this.state = 'falling';
    this.stateLabel = '着地中…';
    this.fallVelY = 0;
    this.character.setAction('surprised');
  }

  public startConversation(partnerPos: THREE.Vector3): void {
    this.state = 'converse';
    this.stateLabel = 'おしゃべり中';
    this.converseLookTarget = partnerPos.clone();
    this.character.setAction('idle');
    this.character.setEmotion('neutral');
    this.character.setTalking(false);
  }

  public setConversationTurn(speaking: boolean, emotion: EmotionType, icon: EmotionIconType): void {
    if (this.state !== 'converse') return;
    this.character.setEmotion(emotion);
    this.character.setTalking(speaking);
    this.character.setAction(speaking ? 'talk' : emotion === 'happy' ? 'happy' : 'idle');
    if (icon !== 'none') {
      this.character.showEmotionIcon(icon, 2.8);
    }
  }

  public endConversation(cooldownSec = 10): void {
    if (this.state === 'grabbed' || this.state === 'falling') return;
    this.state = 'idle';
    this.stateLabel = 'のんびり中';
    this.stateTimer = 1.6 + Math.random() * 2.2;
    this.talkCooldown = cooldownSec;
    this.converseLookTarget = null;
    this.character.setTalking(false);
    this.character.setEmotion('neutral');
    this.character.setAction('idle');
  }

  private clampToBounds(x: number, z: number, bounds: EnvironmentBounds): { x: number; z: number } {
    if (bounds.shape === 'circle') {
      const dist = Math.hypot(x, z);
      const maxR = bounds.radius - 0.6;
      if (dist > maxR && dist > 0.001) {
        const s = maxR / dist;
        return { x: x * s, z: z * s };
      }
      return { x, z };
    }
    return {
      x: THREE.MathUtils.clamp(x, -bounds.halfW + 0.6, bounds.halfW - 0.6),
      z: THREE.MathUtils.clamp(z, -bounds.halfD + 0.6, bounds.halfD - 0.6),
    };
  }

  private pickRandomDestination(obstacles: ObstacleCircle[], bounds: EnvironmentBounds): void {
    for (let attempt = 0; attempt < 20; attempt++) {
      let rx = 0;
      let rz = 0;
      if (bounds.shape === 'circle') {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * (bounds.radius - 1.2);
        rx = Math.cos(a) * r;
        rz = Math.sin(a) * r;
      } else {
        rx = (Math.random() * 2 - 1) * (bounds.halfW - 1.0);
        rz = (Math.random() * 2 - 1) * (bounds.halfD - 1.0);
      }

      const blocked = obstacles.some((o) => Math.hypot(rx - o.x, rz - o.z) < o.radius + 0.75);
      if (!blocked) {
        this.targetX = rx;
        this.targetZ = rz;
        return;
      }
    }
    this.targetX = 0;
    this.targetZ = 3.2;
  }

  public update(
    dt: number,
    obstacles: ObstacleCircle[],
    bounds: EnvironmentBounds,
    others: ResidentAgent[],
    onLanded?: (agent: ResidentAgent) => void
  ): void {
    if (this.talkCooldown > 0) {
      this.talkCooldown = Math.max(0, this.talkCooldown - dt);
    }

    if (this.state === 'grabbed') {
      this.character.update(dt);
      return;
    }

    if (this.state === 'falling') {
      this.fallVelY -= 22.0 * dt;
      this.position.y += this.fallVelY * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.fallVelY = 0;
        // 障害物の上に着地してしまったら外側へ押し出す
        for (const o of obstacles) {
          const dx = this.position.x - o.x;
          const dz = this.position.z - o.z;
          const d = Math.hypot(dx, dz);
          const minD = o.radius + 0.65;
          if (d < minD) {
            const nx = d > 0.001 ? dx / d : 1;
            const nz = d > 0.001 ? dz / d : 0;
            this.position.x = o.x + nx * minD;
            this.position.z = o.z + nz * minD;
          }
        }
        const clamped = this.clampToBounds(this.position.x, this.position.z, bounds);
        this.position.x = clamped.x;
        this.position.z = clamped.z;

        this.state = 'idle';
        this.stateLabel = 'ほっとひと息';
        this.stateTimer = 1.4;
        this.character.setAction('idle');
        this.character.setEmotion('neutral');
        this.character.showEmotionIcon('sparkle', 1.4);
        onLanded?.(this);
      }
      this.character.update(dt);
      return;
    }

    if (this.state === 'converse') {
      if (this.converseLookTarget) {
        const dx = this.converseLookTarget.x - this.position.x;
        const dz = this.converseLookTarget.z - this.position.z;
        const desiredAngle = Math.atan2(dx, dz);
        this.smoothRotateY(desiredAngle, dt * 7);
      }
      this.character.update(dt);
      return;
    }

    this.stateTimer -= dt;

    if (this.state === 'idle' || this.state === 'rest') {
      if (this.stateTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.74) {
          this.pickRandomDestination(obstacles, bounds);
          this.state = 'wander';
          this.stateLabel = 'おさんぽ中';
          this.stateTimer = 5.0 + Math.random() * 5.0;
          this.character.setAction('walk');
          this.character.setEmotion('neutral');
        } else if (roll < 0.9) {
          this.state = 'rest';
          this.stateLabel = 'ひと休み中';
          this.stateTimer = 2.6 + Math.random() * 3.0;
          this.character.setAction('rest');
          this.character.showEmotionIcon('sleep', 2.4);
        } else {
          this.state = 'idle';
          this.stateLabel = 'ごきげん♪';
          this.stateTimer = 2.2 + Math.random() * 2.0;
          this.character.setAction('idle');
          const icon = IDLE_ICONS[Math.floor(Math.random() * IDLE_ICONS.length)];
          if (icon !== 'none') {
            this.character.showEmotionIcon(icon, 2.2);
          }
        }
      }
      this.character.update(dt);
      return;
    }

    if (this.state === 'wander') {
      const dx = this.targetX - this.position.x;
      const dz = this.targetZ - this.position.z;
      const distToTarget = Math.hypot(dx, dz);

      if (distToTarget < 0.45 || this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateLabel = 'のんびり中';
        this.stateTimer = 1.6 + Math.random() * 2.8;
        this.character.setAction('idle');
        if (Math.random() < 0.35) {
          const icon = IDLE_ICONS[Math.floor(Math.random() * IDLE_ICONS.length)];
          if (icon !== 'none') this.character.showEmotionIcon(icon, 2.0);
        }
        this.character.update(dt);
        return;
      }

      // 目標への進行ベクトル
      let vx = dx / distToTarget;
      let vz = dz / distToTarget;

      // 障害物の回避ステアリング
      for (const o of obstacles) {
        const ox = this.position.x - o.x;
        const oz = this.position.z - o.z;
        const od = Math.hypot(ox, oz);
        const avoidR = o.radius + 0.95;
        if (od < avoidR && od > 0.001) {
          const strength = ((avoidR - od) / avoidR) * 2.4;
          vx += (ox / od) * strength;
          vz += (oz / od) * strength;
        }
      }

      // 他の住人とのパーソナルスペース確保
      for (const other of others) {
        if (other.id === this.id || other.state === 'grabbed') continue;
        const ox = this.position.x - other.position.x;
        const oz = this.position.z - other.position.z;
        const od = Math.hypot(ox, oz);
        if (od < 1.1 && od > 0.001) {
          const strength = ((1.1 - od) / 1.1) * 1.8;
          vx += (ox / od) * strength;
          vz += (oz / od) * strength;
        }
      }

      const len = Math.hypot(vx, vz);
      if (len > 0.01) {
        vx /= len;
        vz /= len;
        const step = this.walkSpeed * dt;
        const nextX = this.position.x + vx * step;
        const nextZ = this.position.z + vz * step;

        // 障害物へのめり込みハードガード
        let finalX = nextX;
        let finalZ = nextZ;
        for (const o of obstacles) {
          const ox = finalX - o.x;
          const oz = finalZ - o.z;
          const od = Math.hypot(ox, oz);
          const minD = o.radius + 0.52;
          if (od < minD && od > 0.001) {
            finalX = o.x + (ox / od) * minD;
            finalZ = o.z + (oz / od) * minD;
          }
        }
        const clamped = this.clampToBounds(finalX, finalZ, bounds);
        this.position.x = clamped.x;
        this.position.z = clamped.z;

        const desiredYaw = Math.atan2(vx, vz);
        this.smoothRotateY(desiredYaw, dt * 8);
      }

      this.character.update(dt);
    }
  }

  private smoothRotateY(targetAngle: number, factor: number): void {
    let diff = targetAngle - this.character.rootGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.character.rootGroup.rotation.y += diff * Math.min(1, factor);
  }

  public dispose(): void {
    this.character.dispose();
  }
}
