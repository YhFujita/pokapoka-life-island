// デフォルメ3Dキャラクター本体（3Dボディ＋前面曲面パッチ2D顔合成＋プロシージャルアニメーション）
import * as THREE from 'three';
import type { EmotionIconType, EmotionType, ResidentData } from '../../types/character';
import { ClothingTextureRenderer } from './ClothingTextureRenderer';
import { EmotionSprite } from './EmotionSprite';
import { FaceTextureRenderer } from './FaceTextureRenderer';
import { buildHairGroup, disposeObjectTree } from './HairBuilder';

export type CharacterAction =
  | 'idle'
  | 'walk'
  | 'talk'
  | 'grabbed'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'surprised'
  | 'rest';

export class ResidentCharacter3D {
  public readonly rootGroup: THREE.Group;
  private readonly bodyPivot: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly headPivot: THREE.Group;
  private readonly headShapeGroup: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly hairContainer: THREE.Group;

  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly torsoMat: THREE.MeshStandardMaterial;
  private readonly sleeveMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly facePatchMat: THREE.MeshStandardMaterial;

  private readonly faceRenderer: FaceTextureRenderer;
  private readonly clothingRenderer: ClothingTextureRenderer;
  private readonly emotionSprite: EmotionSprite;

  private data: ResidentData;
  private action: CharacterAction = 'idle';
  private emotion: EmotionType = 'neutral';
  private isTalking = false;

  // アニメーション・まばたき・口パク用内部タイマー
  private animTime = Math.random() * 10;
  private nextBlinkTimer = 2.0 + Math.random() * 3.5;
  private blinkProgress = 0; // >0 でまばたき進行中
  private currentBlink = 0;
  private currentMouthOpen = 0;
  private faceDirty = true;
  private iconAutoClearTimer = 0;

  private lastHairKey = '';
  private lastOutfitKey = '';

  constructor(data: ResidentData) {
    this.data = data;
    this.rootGroup = new THREE.Group();
    this.rootGroup.userData.residentId = data.id;

    this.bodyPivot = new THREE.Group();
    this.rootGroup.add(this.bodyPivot);

    this.faceRenderer = new FaceTextureRenderer();
    this.clothingRenderer = new ClothingTextureRenderer();
    this.emotionSprite = new EmotionSprite();

    // マテリアル生成
    this.skinMat = new THREE.MeshStandardMaterial({ color: data.body.skinColor, roughness: 0.68 });
    this.torsoMat = new THREE.MeshStandardMaterial({
      map: this.clothingRenderer.texture,
      roughness: 0.72,
    });
    this.sleeveMat = new THREE.MeshStandardMaterial({ color: data.outfit.primaryColor, roughness: 0.72 });
    this.pantsMat = new THREE.MeshStandardMaterial({ color: data.outfit.pantsColor, roughness: 0.78 });
    this.shoeMat = new THREE.MeshStandardMaterial({ color: data.outfit.shoeColor, roughness: 0.55 });
    this.facePatchMat = new THREE.MeshStandardMaterial({
      map: this.faceRenderer.texture,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // 脚（左右）
    this.leftLegPivot = this.createLeg(-0.14);
    this.rightLegPivot = this.createLeg(0.14);
    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);

    // 胴体グループ
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.72, 0);
    this.bodyPivot.add(this.torsoGroup);

    // 丸みのある円錐台ボディ（u=0.5が+Z正面に来るようY軸180度回転）
    const torsoGeo = new THREE.CylinderGeometry(0.26, 0.34, 0.72, 24);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.torsoMat);
    torsoMesh.position.set(0, 0.36, 0);
    torsoMesh.rotation.y = Math.PI;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torsoGroup.add(torsoMesh);

    // 骨盤（ズボン上部）
    const hipGeo = new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
    const hipMesh = new THREE.Mesh(hipGeo, this.pantsMat);
    hipMesh.position.set(0, 0.05, 0);
    hipMesh.castShadow = true;
    this.torsoGroup.add(hipMesh);

    // 首（頭の下端までしっかり差し込み、輪郭変形時にも隙間が出ないようにする）
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.34, 14), this.skinMat);
    neckMesh.position.set(0, 0.82, 0);
    this.torsoGroup.add(neckMesh);

    // 腕（左右）
    this.leftArmPivot = this.createArm(-0.34);
    this.rightArmPivot = this.createArm(0.34);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    // 頭部ピボット（首傾げの基準点）
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.84, 0);
    this.torsoGroup.add(this.headPivot);

    // 輪郭変形グループ（頭・耳・前面顔パッチ・髪型すべて同グループ内で自然追従）
    this.headShapeGroup = new THREE.Group();
    this.headShapeGroup.position.set(0, 0.46, 0);
    this.headPivot.add(this.headShapeGroup);

    // 頭本体
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 24), this.skinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.headShapeGroup.add(headMesh);

    // 耳（左右）
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), this.skinMat);
      ear.position.set(side * 0.46, -0.02, -0.02);
      ear.scale.set(0.65, 1.0, 0.72);
      ear.castShadow = true;
      this.headShapeGroup.add(ear);
    }

    // 前面曲面顔パッチ（+Z正面中央、UV歪みなし）
    const phiLength = Math.PI * 0.62;
    const phiStart = Math.PI / 2 - phiLength / 2;
    const thetaStart = Math.PI * 0.22;
    const thetaLength = Math.PI * 0.58;
    const facePatchGeo = new THREE.SphereGeometry(
      0.486,
      28,
      22,
      phiStart,
      phiLength,
      thetaStart,
      thetaLength
    );
    const facePatchMesh = new THREE.Mesh(facePatchGeo, this.facePatchMat);
    this.headShapeGroup.add(facePatchMesh);

    // 髪型コンテナ
    this.hairContainer = new THREE.Group();
    this.headShapeGroup.add(this.hairContainer);

    // 頭上の感情アイコン
    this.emotionSprite.sprite.position.set(0, 2.38, 0);
    this.rootGroup.add(this.emotionSprite.sprite);

    // すべてのMeshに residentId を付与（Raycasterでつまみ上げ検知しやすくする）
    this.applyData(data, true);
  }

  private createLeg(xOffset: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.68, 0);

    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 12), this.pantsMat);
    legMesh.position.set(0, -0.26, 0);
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const shoeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), this.shoeMat);
    shoeMesh.position.set(0, -0.52, 0.05);
    shoeMesh.scale.set(0.9, 0.7, 1.32);
    shoeMesh.castShadow = true;
    pivot.add(shoeMesh);

    return pivot;
  }

  private createArm(xOffset: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.64, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 6, 12), this.sleeveMat);
    sleeve.position.set(0, -0.18, 0);
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), this.skinMat);
    hand.position.set(0, -0.38, 0);
    hand.castShadow = true;
    pivot.add(hand);

    return pivot;
  }

  private tagResidentId(): void {
    this.rootGroup.userData.residentId = this.data.id;
    this.rootGroup.traverse((obj) => {
      obj.userData.residentId = this.data.id;
    });
  }

  public applyData(next: ResidentData, force = false): void {
    this.data = next;

    // 肌色
    this.skinMat.color.set(next.body.skinColor);
    this.sleeveMat.color.set(next.outfit.primaryColor);
    this.pantsMat.color.set(next.outfit.pantsColor);
    this.shoeMat.color.set(next.outfit.shoeColor);

    // 服テクスチャ更新
    const outfitKey = `${next.outfit.pattern}_${next.outfit.primaryColor}_${next.outfit.secondaryColor}`;
    if (force || outfitKey !== this.lastOutfitKey) {
      this.lastOutfitKey = outfitKey;
      this.clothingRenderer.render(next.outfit);
    }

    // 髪型更新
    const hairKey = `${next.hair.style}_${next.hair.color}`;
    if (force || hairKey !== this.lastHairKey) {
      this.lastHairKey = hairKey;
      disposeObjectTree(this.hairContainer);
      const built = buildHairGroup(next.hair);
      this.hairContainer.add(built);
    }

    // 体型（身長・太さ）反映
    const h = next.body.height;
    const w = next.body.weight;
    this.bodyPivot.scale.set(1, 1, 1);
    this.torsoGroup.scale.set(w, h, 0.85 + (w - 0.85) * 0.7);
    this.leftLegPivot.scale.set(0.85 + (w - 0.85) * 0.5, h, 0.85 + (w - 0.85) * 0.5);
    this.rightLegPivot.scale.set(0.85 + (w - 0.85) * 0.5, h, 0.85 + (w - 0.85) * 0.5);
    const legTopY = 0.64 * h;
    this.leftLegPivot.position.set(-0.14 * w, legTopY, 0);
    this.rightLegPivot.position.set(0.14 * w, legTopY, 0);
    this.torsoGroup.position.set(0, legTopY + 0.04, 0);

    // 頭は胴体の極端な横伸ばし・縦伸ばしの影響を受けすぎないよう逆補正＋輪郭適用
    this.headPivot.scale.set(1 / w, 1 / h, 1 / (0.85 + (w - 0.85) * 0.7));

    // 輪郭プリセット補正
    let shapeW = 1.0;
    let shapeH = 1.0;
    let shapeD = 1.0;
    switch (next.body.faceShape) {
      case 'round':
        shapeW = 1.08;
        shapeH = 0.96;
        shapeD = 1.02;
        break;
      case 'oval':
        shapeW = 0.98;
        shapeH = 1.04;
        shapeD = 0.98;
        break;
      case 'long':
        shapeW = 0.89;
        shapeH = 1.15;
        shapeD = 0.96;
        break;
      case 'square':
        shapeW = 1.12;
        shapeH = 1.0;
        shapeD = 1.06;
        break;
      case 'triangle':
        shapeW = 0.95;
        shapeH = 1.06;
        shapeD = 0.92;
        break;
    }

    this.headShapeGroup.scale.set(
      shapeW * next.body.faceWidth,
      shapeH * next.body.faceLength,
      shapeD * (0.95 + (next.body.faceWidth - 1) * 0.35)
    );

    // 感情アイコン高さを身長に合わせる
    this.emotionSprite.sprite.position.set(0, 1.55 * h + 0.92 * next.body.faceLength, 0);

    // フェイスペイント＆顔テクスチャ再描画
    this.faceRenderer.setFacePaint(next.facePaintDataUrl);
    this.faceDirty = true;
    this.tagResidentId();
  }

  public getData(): ResidentData {
    return this.data;
  }

  public setAction(action: CharacterAction): void {
    this.action = action;
  }

  public getAction(): CharacterAction {
    return this.action;
  }

  public setEmotion(emotion: EmotionType): void {
    if (this.emotion !== emotion) {
      this.emotion = emotion;
      this.faceDirty = true;
    }
  }

  public setTalking(talking: boolean): void {
    if (this.isTalking !== talking) {
      this.isTalking = talking;
      if (!talking) {
        this.currentMouthOpen = 0;
        this.faceDirty = true;
      }
    }
  }

  public showEmotionIcon(icon: EmotionIconType, durationSec = 0): void {
    this.emotionSprite.setIcon(icon);
    this.iconAutoClearTimer = durationSec;
  }

  public getHeadWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    const h = this.data.body.height;
    target.set(0, 1.48 * h + 0.85, 0);
    return this.rootGroup.localToWorld(target);
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.08);
    this.animTime += clampedDt;
    const t = this.animTime;

    // 感情アイコンの自動消去＆ふわふわ上下アニメーション
    if (this.iconAutoClearTimer > 0) {
      this.iconAutoClearTimer -= clampedDt;
      if (this.iconAutoClearTimer <= 0) {
        this.emotionSprite.setIcon('none');
      }
    }
    if (this.emotionSprite.sprite.visible) {
      const baseH = 1.55 * this.data.body.height + 0.95 * this.data.body.faceLength;
      this.emotionSprite.sprite.position.y = baseH + Math.sin(t * 5.2) * 0.08;
    }

    // 1. ランダムまばたき制御
    this.nextBlinkTimer -= clampedDt;
    if (this.nextBlinkTimer <= 0 && this.blinkProgress === 0) {
      this.blinkProgress = 0.001;
      this.nextBlinkTimer = 2.4 + Math.random() * 4.2;
    }
    if (this.blinkProgress > 0) {
      this.blinkProgress += clampedDt * 6.5;
      const nextBlink = this.blinkProgress <= 1
        ? Math.sin(this.blinkProgress * Math.PI)
        : 0;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = 0;
      }
      if (Math.abs(nextBlink - this.currentBlink) > 0.06) {
        this.currentBlink = nextBlink;
        this.faceDirty = true;
      }
    } else if (this.currentBlink !== 0) {
      this.currentBlink = 0;
      this.faceDirty = true;
    }

    // 2. 口パク制御
    if (this.isTalking) {
      const wave = 0.5 + 0.5 * Math.sin(t * 21.0) * Math.cos(t * 7.3);
      const nextMouth = Math.max(0.15, wave);
      if (Math.abs(nextMouth - this.currentMouthOpen) > 0.08) {
        this.currentMouthOpen = nextMouth;
        this.faceDirty = true;
      }
    } else if (this.currentMouthOpen !== 0) {
      this.currentMouthOpen = 0;
      this.faceDirty = true;
    }

    // 顔テクスチャの必要時のみ再描画
    if (this.faceDirty) {
      const effectiveEmotion: EmotionType =
        this.action === 'grabbed' ? 'surprised' : this.emotion;
      this.faceRenderer.render(this.data.face, {
        emotion: effectiveEmotion,
        blink: this.currentBlink,
        mouthOpen: this.currentMouthOpen,
      });
      this.faceDirty = false;
    }

    // 3. プロシージャル全身アニメーション
    // 基準姿勢リセット
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.headPivot.rotation.set(0, 0, 0);
    this.leftArmPivot.rotation.set(0, 0, 0.16);
    this.rightArmPivot.rotation.set(0, 0, -0.16);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);

    switch (this.action) {
      case 'idle': {
        // 穏やかな呼吸＋ときどき首をわずかに揺らす
        this.bodyPivot.position.y = Math.sin(t * 2.4) * 0.025;
        this.headPivot.rotation.z = Math.sin(t * 1.1) * 0.04;
        this.headPivot.rotation.y = Math.sin(t * 0.7) * 0.1;
        this.leftArmPivot.rotation.z = 0.16 + Math.sin(t * 2.4) * 0.04;
        this.rightArmPivot.rotation.z = -0.16 - Math.sin(t * 2.4) * 0.04;
        break;
      }

      case 'walk': {
        // 軽快な「ピョコピョコ歩き」
        const speed = 10.5;
        const hop = Math.abs(Math.sin(t * speed)) * 0.16;
        const swing = Math.sin(t * speed);
        this.bodyPivot.position.y = hop;
        this.bodyPivot.rotation.z = swing * 0.09;
        this.bodyPivot.rotation.x = 0.07;

        this.leftLegPivot.rotation.x = swing * 0.75;
        this.rightLegPivot.rotation.x = -swing * 0.75;
        this.leftArmPivot.rotation.x = -swing * 0.72;
        this.rightArmPivot.rotation.x = swing * 0.72;
        this.leftArmPivot.rotation.z = 0.22;
        this.rightArmPivot.rotation.z = -0.22;
        this.headPivot.rotation.z = -swing * 0.06;
        break;
      }

      case 'talk': {
        // 喋る時に首を傾げる＋ジェスチャー
        this.bodyPivot.position.y = Math.abs(Math.sin(t * 5.0)) * 0.05;
        this.headPivot.rotation.z = Math.sin(t * 3.4) * 0.22;
        this.headPivot.rotation.x = Math.sin(t * 6.8) * 0.08;
        this.leftArmPivot.rotation.x = -0.55 + Math.sin(t * 7.5) * 0.35;
        this.rightArmPivot.rotation.x = -0.55 + Math.cos(t * 7.5) * 0.35;
        this.leftArmPivot.rotation.z = 0.35;
        this.rightArmPivot.rotation.z = -0.35;
        break;
      }

      case 'grabbed': {
        // つまみ上げられ中：手足を高速でバタバタ＋体が左右に揺れる！
        const flail = Math.sin(t * 34.0);
        const flailCos = Math.cos(t * 31.0);
        this.bodyPivot.rotation.z = Math.sin(t * 14.0) * 0.14;
        this.bodyPivot.rotation.x = 0.15;

        this.leftArmPivot.rotation.x = -1.6 + flail * 0.7;
        this.rightArmPivot.rotation.x = -1.6 - flail * 0.7;
        this.leftArmPivot.rotation.z = 0.85 + flailCos * 0.35;
        this.rightArmPivot.rotation.z = -0.85 - flailCos * 0.35;

        this.leftLegPivot.rotation.x = flail * 0.95;
        this.rightLegPivot.rotation.x = -flail * 0.95;
        this.leftLegPivot.rotation.z = 0.2 + Math.abs(flailCos) * 0.22;
        this.rightLegPivot.rotation.z = -0.2 - Math.abs(flailCos) * 0.22;

        this.headPivot.rotation.z = Math.sin(t * 20.0) * 0.12;
        break;
      }

      case 'happy': {
        // バンザイジャンプ！
        const jump = Math.abs(Math.sin(t * 7.5)) * 0.32;
        this.bodyPivot.position.y = jump;
        this.leftArmPivot.rotation.z = 2.55 + Math.sin(t * 15) * 0.18;
        this.rightArmPivot.rotation.z = -2.55 - Math.sin(t * 15) * 0.18;
        this.headPivot.rotation.z = Math.sin(t * 7.5) * 0.14;
        break;
      }

      case 'angry': {
        // 地団駄＋腕振り下ろし
        const stomp = Math.abs(Math.sin(t * 14.0));
        this.bodyPivot.position.y = stomp * 0.08;
        this.bodyPivot.rotation.x = 0.14;
        this.leftLegPivot.rotation.x = Math.sin(t * 14.0) * 0.45;
        this.rightLegPivot.rotation.x = -Math.sin(t * 14.0) * 0.45;
        this.leftArmPivot.rotation.x = -0.8 + Math.sin(t * 16) * 0.35;
        this.rightArmPivot.rotation.x = -0.8 - Math.sin(t * 16) * 0.35;
        this.leftArmPivot.rotation.z = 0.45;
        this.rightArmPivot.rotation.z = -0.45;
        break;
      }

      case 'sad': {
        // うなだれ
        this.bodyPivot.position.y = -0.05 + Math.sin(t * 1.8) * 0.015;
        this.bodyPivot.rotation.x = 0.18;
        this.headPivot.rotation.x = 0.32;
        this.headPivot.rotation.z = Math.sin(t * 1.5) * 0.08;
        this.leftArmPivot.rotation.x = 0.2;
        this.rightArmPivot.rotation.x = 0.2;
        break;
      }

      case 'surprised': {
        // のけぞり＋両手上げ
        this.bodyPivot.position.y = Math.abs(Math.sin(t * 9.0)) * 0.12;
        this.bodyPivot.rotation.x = -0.14;
        this.leftArmPivot.rotation.z = 1.7;
        this.rightArmPivot.rotation.z = -1.7;
        break;
      }

      case 'rest': {
        // ちょっとしゃがんでリラックス・伸び
        this.bodyPivot.position.y = -0.12 + Math.sin(t * 2.0) * 0.02;
        this.leftLegPivot.rotation.x = -0.35;
        this.rightLegPivot.rotation.x = -0.35;
        this.headPivot.rotation.y = Math.sin(t * 0.9) * 0.35;
        this.leftArmPivot.rotation.z = 0.35 + Math.sin(t * 2.0) * 0.1;
        this.rightArmPivot.rotation.z = -0.35 - Math.sin(t * 2.0) * 0.1;
        break;
      }
    }
  }

  public dispose(): void {
    this.faceRenderer.dispose();
    this.clothingRenderer.dispose();
    this.emotionSprite.dispose();
    disposeObjectTree(this.rootGroup);
  }
}
