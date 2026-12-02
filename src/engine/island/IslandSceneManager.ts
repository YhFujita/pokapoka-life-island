// 箱庭3Dシーン統括マネージャ（環境切替・住人自律AI・つまみ上げ・カメラ追従・会話イベント・吹き出し投影）
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { EmotionIconType, EmotionType, ResidentData } from '../../types/character';
import type {
  IslandEnvironmentMode,
  SpeechBubbleOverlay,
} from '../../types/island';
import { buildIslandEnvironment, type BuiltEnvironment } from './IslandEnvironment';
import { ResidentAgent } from './ResidentAI';

export interface IslandSceneCallbacks {
  onEncounter?: (residentAId: string, residentBId: string, trigger: 'proximity' | 'drop') => void;
  onFocusChange?: (residentId: string | null) => void;
  onBubblesUpdate?: (bubbles: SpeechBubbleOverlay[]) => void;
  onResidentStatesUpdate?: (states: Record<string, string>) => void;
}

interface ActiveBubble {
  residentId: string;
  speakerName: string;
  text: string;
  emotion: EmotionType;
}

export class IslandSceneManager {
  private readonly container: HTMLElement;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly callbacks: IslandSceneCallbacks;

  private environment: BuiltEnvironment;
  private envMode: IslandEnvironmentMode = 'island';
  private lightweightMode = false;
  private agents = new Map<string, ResidentAgent>();
  private agentList: ResidentAgent[] = [];

  private focusedResidentId: string | null = null;
  private grabbedAgent: ResidentAgent | null = null;
  private readonly dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.2);
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly hitPoint = new THREE.Vector3();
  private readonly projVec = new THREE.Vector3();
  private readonly focusTargetVec = new THREE.Vector3();

  private activeBubbles = new Map<string, ActiveBubble>();
  private hadActiveBubbles = false;
  private lastBubbleSignature = '';
  private lastStatesSignature = '';
  private rafId = 0;
  private readonly clock = new THREE.Clock();
  private elapsed = 0;
  private frameAccum = 0;
  private encounterCheckAccum = 0;
  private stateEmitAccum = 0;
  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialResidents: ResidentData[],
    mode: IslandEnvironmentMode,
    callbacks: IslandSceneCallbacks,
    lightweightMode = false
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.envMode = mode;
    this.lightweightMode = lightweightMode;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140
    );
    this.camera.position.set(0, 10.5, 14.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !lightweightMode,
      powerPreference: lightweightMode ? 'low-power' : 'high-performance',
    });
    this.renderer.setPixelRatio(lightweightMode ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !lightweightMode;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 28.0;
    this.controls.target.set(0, 1.0, 0);

    // 太陽と環境光
    const hemi = new THREE.HemisphereLight('#ffffff', '#8bb893', 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff9eb', 1.45);
    sun.position.set(11, 18, 10);
    sun.castShadow = !lightweightMode;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -15;
    sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 15;
    sun.shadow.camera.bottom = -15;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.bias = -0.0006;
    this.sunLight = sun;
    this.scene.add(sun);

    this.environment = buildIslandEnvironment(mode);
    this.applyEnvironmentLook();
    this.scene.add(this.environment.group);

    this.syncResidents(initialResidents);

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('dblclick', this.handleDoubleClick);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private applyEnvironmentLook(): void {
    this.scene.background = new THREE.Color(this.environment.skyColor);
    this.scene.fog = new THREE.Fog(this.environment.fogColor, 26, 65);
  }

  public setEnvironmentMode(mode: IslandEnvironmentMode): void {
    if (this.envMode === mode) return;
    this.envMode = mode;
    this.scene.remove(this.environment.group);
    this.environment.dispose();

    this.environment = buildIslandEnvironment(mode);
    this.applyEnvironmentLook();
    this.scene.add(this.environment.group);

    // 全住人を新しい境界内へ安全に再配置
    const list = Array.from(this.agents.values());
    list.forEach((agent, idx) => {
      const pos = this.findSafeSpawn(idx, list.length);
      agent.position.set(pos.x, 0, pos.z);
    });
    this.resetCamera();
  }

  public setLightweightMode(enabled: boolean): void {
    if (this.lightweightMode === enabled) return;
    this.lightweightMode = enabled;
    this.frameAccum = 0;

    // 解像度（DPR）を即時反映
    this.renderer.setPixelRatio(enabled ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight)
    );

    // シャドウマップのON/OFFとGPUメモリ解放
    this.renderer.shadowMap.enabled = !enabled;
    this.sunLight.castShadow = !enabled;
    if (enabled) {
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.renderer.shadowMap.needsUpdate = true;
    }

    // マテリアルのシェーダー再コンパイルを促して影のON/OFFを即座に反映
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.needsUpdate = true;
        }
      }
    });
  }

  public syncResidents(residents: ResidentData[]): void {
    const incomingIds = new Set(residents.map((r) => r.id));

    // 削除された住人を除去
    for (const [id, agent] of this.agents.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(agent.character.rootGroup);
        agent.dispose();
        this.agents.delete(id);
        this.activeBubbles.delete(id);
        if (this.focusedResidentId === id) {
          this.focusedResidentId = null;
          this.callbacks.onFocusChange?.(null);
        }
      }
    }

    // 追加・更新
    residents.forEach((r, idx) => {
      const existing = this.agents.get(r.id);
      if (existing) {
        existing.syncData(r);
      } else {
        const spawn = this.findSafeSpawn(idx, residents.length);
        const agent = new ResidentAgent(r, spawn.x, spawn.z);
        this.agents.set(r.id, agent);
        this.scene.add(agent.character.rootGroup);
      }
    });

    this.agentList = Array.from(this.agents.values());
  }

  private findSafeSpawn(index: number, total: number): { x: number; z: number } {
    const ringRadius = this.envMode === 'room' ? 3.2 : 4.2;
    const angle = (index / Math.max(1, total)) * Math.PI * 2 + 0.4;
    let x = Math.cos(angle) * ringRadius;
    let z = Math.sin(angle) * ringRadius;

    for (const o of this.environment.obstacles) {
      const d = Math.hypot(x - o.x, z - o.z);
      if (d < o.radius + 0.8) {
        x += 1.6;
        z += 1.6;
      }
    }
    return { x, z };
  }

  public focusResident(residentId: string | null): void {
    this.focusedResidentId = residentId;
    this.callbacks.onFocusChange?.(residentId);
    if (residentId) {
      const agent = this.agents.get(residentId);
      if (agent) {
        const p = agent.position;
        this.controls.target.set(p.x, 1.3, p.z);
        // カメラが遠すぎる場合だけ近づける
        if (this.camera.position.distanceTo(this.controls.target) > 9.5) {
          const offset = new THREE.Vector3(0, 3.6, 6.2);
          this.camera.position.copy(p).add(offset);
        }
      }
    }
  }

  public resetCamera(): void {
    this.focusedResidentId = null;
    this.callbacks.onFocusChange?.(null);
    if (this.envMode === 'room') {
      this.camera.position.set(6.5, 8.8, 10.5);
      this.controls.target.set(0, 0.8, -0.5);
    } else {
      this.camera.position.set(0, 10.5, 14.5);
      this.controls.target.set(0, 1.0, 0);
    }
    this.controls.update();
  }

  // 会話制御API（Phase 3 と連携）
  public beginConversationVisuals(idA: string, idB: string): boolean {
    const a = this.agents.get(idA);
    const b = this.agents.get(idB);
    if (!a || !b) return false;
    if (a.state === 'grabbed' || b.state === 'grabbed') return false;

    // 距離が遠すぎる場合（強制会話ボタン等）は近くへ寄せる
    const dist = a.position.distanceTo(b.position);
    if (dist > 3.2) {
      const dir = new THREE.Vector3().subVectors(b.position, a.position).normalize();
      b.position.x = a.position.x + dir.x * 1.9;
      b.position.z = a.position.z + dir.z * 1.9;
    }

    a.startConversation(b.position);
    b.startConversation(a.position);
    return true;
  }

  public setSpeakerLine(
    speakerId: string,
    listenerId: string,
    speakerName: string,
    text: string,
    emotion: EmotionType,
    icon: EmotionIconType
  ): void {
    const speaker = this.agents.get(speakerId);
    const listener = this.agents.get(listenerId);
    if (speaker) {
      speaker.setConversationTurn(true, emotion, icon);
    }
    if (listener) {
      listener.setConversationTurn(false, 'neutral', 'none');
    }

    this.activeBubbles.delete(listenerId);
    this.activeBubbles.set(speakerId, {
      residentId: speakerId,
      speakerName,
      text,
      emotion,
    });
  }

  public clearConversationVisuals(idA: string, idB: string): void {
    this.activeBubbles.delete(idA);
    this.activeBubbles.delete(idB);
    this.agents.get(idA)?.endConversation(10);
    this.agents.get(idB)?.endConversation(10);
  }

  public getAgentPairForForcedTalk(): [string, string] | null {
    const idleAgents = Array.from(this.agents.values()).filter(
      (a) => a.state !== 'grabbed' && a.state !== 'converse'
    );
    if (idleAgents.length < 2) return null;
    if (this.focusedResidentId) {
      const focused = idleAgents.find((a) => a.id === this.focusedResidentId);
      const other = idleAgents.find((a) => a.id !== this.focusedResidentId);
      if (focused && other) return [focused.id, other.id];
    }
    const i = Math.floor(Math.random() * idleAgents.length);
    const first = idleAgents[i];
    const rest = idleAgents.filter((a) => a.id !== first.id);
    const second = rest[Math.floor(Math.random() * rest.length)];
    return [first.id, second.id];
  }

  private setPointerNdc(e: PointerEvent | MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickResidentAtPointer(e: PointerEvent | MouseEvent): ResidentAgent | null {
    this.setPointerNdc(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const roots = Array.from(this.agents.values()).map((a) => a.character.rootGroup);
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length === 0) return null;
    const residentId = hits[0].object.userData.residentId as string | undefined;
    if (!residentId) return null;
    return this.agents.get(residentId) ?? null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const hitAgent = this.pickResidentAtPointer(e);
    if (!hitAgent) return;

    this.grabbedAgent = hitAgent;
    this.controls.enabled = false;
    this.activeBubbles.delete(hitAgent.id);
    hitAgent.startGrab();
    // つまみ上げた高さに持ち上げる
    hitAgent.position.y = Math.max(hitAgent.position.y, 1.9);
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.grabbedAgent) return;
    this.setPointerNdc(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPoint)) {
      this.grabbedAgent.setGrabPosition(
        this.hitPoint.x,
        2.1,
        this.hitPoint.z,
        this.environment.bounds
      );
    }
  };

  private handlePointerUp = (): void => {
    if (!this.grabbedAgent) return;
    this.grabbedAgent.releaseGrab();
    this.grabbedAgent = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'auto';
  };

  private handleDoubleClick = (e: MouseEvent): void => {
    const hitAgent = this.pickResidentAtPointer(e);
    if (hitAgent) {
      this.focusResident(hitAgent.id);
    }
  };

  private handleAgentLanded = (dropped: ResidentAgent): void => {
    // 落とした先のすぐ近くに別の住人がいれば会話イベントを即座にトリガー
    let nearest: ResidentAgent | null = null;
    let nearestDist = 3.4;
    for (const other of this.agents.values()) {
      if (other.id === dropped.id) continue;
      if (other.state === 'converse' || other.state === 'grabbed' || other.state === 'falling') {
        continue;
      }
      const d = dropped.position.distanceTo(other.position);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = other;
      }
    }
    if (nearest) {
      this.callbacks.onEncounter?.(dropped.id, nearest.id, 'drop');
    }
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private emitBubbleOverlays(): void {
    if (!this.callbacks.onBubblesUpdate) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const list: SpeechBubbleOverlay[] = [];
    let signature = '';

    for (const bubble of this.activeBubbles.values()) {
      const agent = this.agents.get(bubble.residentId);
      if (!agent) continue;
      agent.character.getHeadWorldPosition(this.projVec);
      this.projVec.y += 0.45;
      this.projVec.project(this.camera);
      const visible = this.projVec.z >= -1 && this.projVec.z <= 1;
      const sx = Math.round(((this.projVec.x * 0.5 + 0.5) * w) * 2) / 2;
      const sy = Math.round(((-this.projVec.y * 0.5 + 0.5) * h) * 2) / 2;

      signature += `${bubble.residentId}|${bubble.text}|${bubble.emotion}|${visible ? 1 : 0}|${sx}|${sy};`;
      list.push({
        residentId: bubble.residentId,
        speakerName: bubble.speakerName,
        text: bubble.text,
        emotion: bubble.emotion,
        screenX: sx,
        screenY: sy,
        visible,
      });
    }

    // 座標や内容に変化があったときだけ React 側へ通知（不要な再レンダリングを防止）
    if (signature !== this.lastBubbleSignature) {
      this.lastBubbleSignature = signature;
      this.hadActiveBubbles = list.length > 0;
      this.callbacks.onBubblesUpdate(list);
    }
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const rawDt = this.clock.getDelta();

    // 非表示タブ時は描画をスキップしてCPU/GPU負荷を抑制
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    // 軽量モード時は描画を約30fpsに抑えてCPU/GPU/発熱負荷を軽減
    let dt: number;
    if (this.lightweightMode) {
      this.frameAccum += rawDt;
      if (this.frameAccum < 1 / 31) {
        return;
      }
      dt = Math.min(this.frameAccum, 0.08);
      this.frameAccum = 0;
    } else {
      dt = Math.min(rawDt, 0.05);
    }

    this.elapsed += dt;

    this.environment.update(dt, this.elapsed);

    const allAgents = this.agentList;
    for (const agent of allAgents) {
      agent.update(
        dt,
        this.environment.obstacles,
        this.environment.bounds,
        allAgents,
        this.handleAgentLanded
      );
    }

    // 住人同士の偶然の接近チェック（0.5秒おき）
    this.encounterCheckAccum += dt;
    if (this.encounterCheckAccum >= 0.5) {
      this.encounterCheckAccum = 0;
      outer: for (let i = 0; i < allAgents.length; i++) {
        const a = allAgents[i];
        if (!a.isAvailableForConversation()) continue;
        for (let j = i + 1; j < allAgents.length; j++) {
          const b = allAgents[j];
          if (!b.isAvailableForConversation()) continue;
          if (a.position.distanceTo(b.position) < 2.25) {
            this.callbacks.onEncounter?.(a.id, b.id, 'proximity');
            break outer;
          }
        }
      }
    }

    // 特定住人フォーカス時のスムーズ追従
    if (this.focusedResidentId) {
      const targetAgent = this.agents.get(this.focusedResidentId);
      if (targetAgent) {
        this.focusTargetVec.set(
          targetAgent.position.x,
          targetAgent.position.y + 1.35,
          targetAgent.position.z
        );
        this.controls.target.lerp(this.focusTargetVec, Math.min(1, dt * 6));
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // 吹き出し位置の差分更新（吹き出しが無い間の毎フレーム再レンダリングを解消）
    if (this.activeBubbles.size > 0) {
      this.emitBubbleOverlays();
    } else if (this.hadActiveBubbles) {
      this.hadActiveBubbles = false;
      this.lastBubbleSignature = '';
      this.callbacks.onBubblesUpdate?.([]);
    }

    // 住人ステータス表示の差分更新（0.6秒ごと、変化時のみ通知）
    this.stateEmitAccum += dt;
    if (this.stateEmitAccum >= 0.6) {
      this.stateEmitAccum = 0;
      if (this.callbacks.onResidentStatesUpdate) {
        let signature = '';
        const map: Record<string, string> = {};
        for (const a of allAgents) {
          map[a.id] = a.stateLabel;
          signature += `${a.id}:${a.stateLabel};`;
        }
        if (signature !== this.lastStatesSignature) {
          this.lastStatesSignature = signature;
          this.callbacks.onResidentStatesUpdate(map);
        }
      }
    }
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('dblclick', this.handleDoubleClick);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    for (const agent of this.agents.values()) {
      agent.dispose();
    }
    this.agents.clear();
    this.environment.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
