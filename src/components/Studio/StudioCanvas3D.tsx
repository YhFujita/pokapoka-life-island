// キャラメイクスタジオ用3Dビューア（回転・ズーム・つまみ上げテスト・表情＆歩行テスト）
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Footprints, Hand, MessageCircle, RotateCcw, Smile } from 'lucide-react';
import { ResidentCharacter3D, type CharacterAction } from '../../engine/character/ResidentCharacter3D';
import { speechService } from '../../engine/speech/SpeechService';
import type { EmotionIconType, EmotionType, ResidentData } from '../../types/character';
import type { SpeechSettings } from '../../types/island';

interface StudioCanvas3DProps {
  resident: ResidentData;
  speechSettings: SpeechSettings;
  lightweightMode: boolean;
}

const EMOTION_BUTTONS: Array<{
  emotion: EmotionType;
  action: CharacterAction;
  icon: EmotionIconType;
  label: string;
  emoji: string;
}> = [
  { emotion: 'neutral', action: 'idle', icon: 'none', label: '通常', emoji: '🙂' },
  { emotion: 'happy', action: 'happy', icon: 'heart', label: '喜び', emoji: '😄' },
  { emotion: 'angry', action: 'angry', icon: 'anger', label: '怒り', emoji: '💢' },
  { emotion: 'sad', action: 'sad', icon: 'sweat', label: '悲しみ', emoji: '😢' },
  { emotion: 'surprised', action: 'surprised', icon: 'sparkle', label: '驚き', emoji: '😲' },
];

export const StudioCanvas3D: React.FC<StudioCanvas3DProps> = ({
  resident,
  speechSettings,
  lightweightMode,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const characterRef = useRef<ResidentCharacter3D | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const lightweightModeRef = useRef(lightweightMode);
  lightweightModeRef.current = lightweightMode;

  const [activeEmotion, setActiveEmotion] = useState<EmotionType>('neutral');
  const [isWalking, setIsWalking] = useState(false);
  const [isGrabbed, setIsGrabbed] = useState(false);
  const [isTalking, setIsTalking] = useState(false);

  // Three.js シーン初期化
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialLight = lightweightModeRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef7ff');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      50
    );
    camera.position.set(0, 1.9, 4.85);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !initialLight,
      powerPreference: initialLight ? 'low-power' : 'high-performance',
    });
    renderer.setPixelRatio(initialLight ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !initialLight;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.32, 0);
    controls.minDistance = 1.9;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.enablePan = false;
    controlsRef.current = controls;

    // 明るいスタジオライティング
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#c5d9ef', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fffbf2', 1.35);
    keyLight.position.set(3.2, 5.5, 4.5);
    keyLight.castShadow = !initialLight;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 15;
    keyLight.shadow.bias = -0.0005;
    keyLightRef.current = keyLight;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#b5dcff', 0.65);
    rimLight.position.set(-3.5, 3.0, -3.5);
    scene.add(rimLight);

    // ターンテーブル風の丸い床台座
    const stageGeo = new THREE.CylinderGeometry(1.55, 1.65, 0.14, 48);
    const stageMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.set(0, -0.07, 0);
    stage.receiveShadow = true;
    scene.add(stage);

    const ringGeo = new THREE.RingGeometry(1.42, 1.54, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#63b3ed', side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.005, 0);
    scene.add(ring);

    // キャラクター生成
    const character = new ResidentCharacter3D(resident);
    scene.add(character.rootGroup);
    characterRef.current = character;

    // つまみ上げドラッグテスト用のレイキャスト制御
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitPoint = new THREE.Vector3();
    let dragging = false;
    let fallVelocity = 0;

    const toNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      toNdc(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(character.rootGroup, true);
      if (hits.length > 0 && e.shiftKey) {
        // Shift+ドラッグ、または後述のつまみ上げモードでなくても上部をつまむ体験を提供
        startGrab();
      } else if (hits.length > 0) {
        // 頭〜首付近を長押しor直接ドラッグ判定のため、クリックした対象が頭上付近なら回転と競合しないようボタン切替かShift、または直接つかむ
        // ユーザー体験を最高にするため：キャラの「頭の上半分」をクリックドラッグでつまみ上げ！それ以外はカメラ回転
        if (hits[0].point.y > 1.35 * character.getData().body.height) {
          startGrab();
        }
      }
    };

    const startGrab = () => {
      dragging = true;
      fallVelocity = 0;
      controls.enabled = false;
      // カメラ向きに垂直なドラッグ平面を作る
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), character.rootGroup.position);
      character.setAction('grabbed');
      character.showEmotionIcon('sweat');
      setIsGrabbed(true);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      toNdc(e);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
        character.rootGroup.position.x = THREE.MathUtils.clamp(hitPoint.x, -1.1, 1.1);
        character.rootGroup.position.y = THREE.MathUtils.clamp(hitPoint.y - 1.4, 0.25, 1.6);
        character.rootGroup.position.z = THREE.MathUtils.clamp(hitPoint.z, -0.8, 0.8);
      }
    };

    const endGrab = () => {
      if (!dragging) return;
      dragging = false;
      controls.enabled = true;
      setIsGrabbed(false);
      character.setAction('idle');
      character.showEmotionIcon('none');
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endGrab);

    // リサイズ監視
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // アニメーションループ
    let rafId = 0;
    let frameAccum = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const rawDt = clock.getDelta();

      // 非表示タブ時は描画をスキップ
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      // 軽量モード時は描画を約30fpsに抑えて省負荷化
      let dt: number;
      if (lightweightModeRef.current) {
        frameAccum += rawDt;
        if (frameAccum < 1 / 31) {
          return;
        }
        dt = Math.min(frameAccum, 0.08);
        frameAccum = 0;
      } else {
        dt = Math.min(rawDt, 0.05);
      }

      // 離した後は自然に中央・床へ戻る物理
      if (!dragging) {
        if (character.rootGroup.position.y > 0.001) {
          fallVelocity -= 18 * dt;
          character.rootGroup.position.y = Math.max(0, character.rootGroup.position.y + fallVelocity * dt);
        } else {
          fallVelocity = 0;
        }
        character.rootGroup.position.x = THREE.MathUtils.lerp(character.rootGroup.position.x, 0, dt * 5);
        character.rootGroup.position.z = THREE.MathUtils.lerp(character.rootGroup.position.z, 0, dt * 5);
      }

      character.update(dt);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endGrab);
      speechService.stop();
      character.dispose();
      stageGeo.dispose();
      stageMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      characterRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      keyLightRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 軽量モード切替をスタジオ3Dへリアルタイム反映
  useEffect(() => {
    const renderer = rendererRef.current;
    const keyLight = keyLightRef.current;
    const scene = sceneRef.current;
    const container = mountRef.current;
    if (!renderer || !keyLight || !scene || !container) return;

    renderer.setPixelRatio(lightweightMode ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.shadowMap.enabled = !lightweightMode;
    keyLight.castShadow = !lightweightMode;

    if (lightweightMode) {
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    } else {
      renderer.shadowMap.needsUpdate = true;
    }

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.needsUpdate = true;
        }
      }
    });
  }, [lightweightMode]);

  // 住人データ変更をリアルタイム反映
  useEffect(() => {
    const ch = characterRef.current;
    if (ch) {
      ch.applyData(resident);
    }
  }, [resident]);

  // 住人切替や顔パーツ（目・まゆ・口など）編集時は、パーツの違いが正しく見えるよう通常表情へ自動リセット
  const faceEditKey = `${resident.id}_${JSON.stringify(resident.face)}`;
  const prevFaceEditKeyRef = useRef(faceEditKey);
  useEffect(() => {
    if (prevFaceEditKeyRef.current === faceEditKey) return;
    prevFaceEditKeyRef.current = faceEditKey;

    if (activeEmotion !== 'neutral' || isGrabbed) {
      setActiveEmotion('neutral');
      setIsGrabbed(false);
      const ch = characterRef.current;
      if (ch) {
        ch.setEmotion('neutral');
        if (!isWalking && !isTalking) {
          ch.setAction('idle');
        }
        ch.showEmotionIcon('none');
      }
    }
  }, [faceEditKey, activeEmotion, isGrabbed, isWalking, isTalking]);

  const handleEmotionTest = (
    emotion: EmotionType,
    action: CharacterAction,
    icon: EmotionIconType
  ) => {
    setActiveEmotion(emotion);
    setIsWalking(false);
    setIsGrabbed(false);
    const ch = characterRef.current;
    if (!ch) return;
    ch.setEmotion(emotion);
    ch.setAction(action);
    ch.showEmotionIcon(icon, icon === 'none' ? 0 : 3.5);
  };

  const handleToggleWalk = () => {
    const next = !isWalking;
    setIsWalking(next);
    const ch = characterRef.current;
    if (!ch) return;
    ch.setAction(next ? 'walk' : 'idle');
    ch.showEmotionIcon(next ? 'music' : 'none');
  };

  const handleToggleGrabDemo = () => {
    const next = !isGrabbed;
    setIsGrabbed(next);
    setIsWalking(false);
    const ch = characterRef.current;
    if (!ch) return;
    if (next) {
      ch.rootGroup.position.set(0, 0.75, 0);
      ch.setAction('grabbed');
      ch.showEmotionIcon('sweat');
    } else {
      ch.setAction('idle');
      ch.showEmotionIcon('none');
    }
  };

  const handleTalkTest = () => {
    const ch = characterRef.current;
    if (!ch) return;
    const text = `やっほー！ぼくは${resident.name}だよ！よろしくね！`;
    speechService.speak({
      text,
      voice: resident.voice,
      settings: speechSettings,
      onStart: () => {
        setIsTalking(true);
        ch.setAction('talk');
        ch.setEmotion('happy');
        ch.setTalking(true);
        ch.showEmotionIcon('chat', 3.0);
      },
      onEnd: () => {
        setIsTalking(false);
        ch.setTalking(false);
        ch.setEmotion(activeEmotion);
        ch.setAction(isWalking ? 'walk' : 'idle');
      },
    });
  };

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 1.9, 4.85);
      controlsRef.current.target.set(0, 1.32, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="studio-viewport-card">
      <div className="studio-viewport-hint">
        <span>🖱️ ドラッグで回転 / ホイールでズーム</span>
        <span>✋ 頭をつまんでドラッグでバタバタ！</span>
      </div>

      <div ref={mountRef} className="studio-canvas-mount" />

      <div className="studio-floating-name">
        <span className="name-main">{resident.name}</span>
        <span className="name-sub">「{resident.nickname}」</span>
      </div>

      <button
        type="button"
        className="studio-camera-reset"
        onClick={handleResetCamera}
        title="カメラ位置をリセット"
      >
        <RotateCcw size={15} />
      </button>

      <div className="studio-test-bar">
        <div className="test-group">
          <span className="test-label">
            <Smile size={14} /> 表情テスト
          </span>
          <div className="test-btn-row">
            {EMOTION_BUTTONS.map((btn) => (
              <button
                key={btn.emotion}
                type="button"
                className={`mini-btn ${activeEmotion === btn.emotion && !isWalking && !isGrabbed ? 'active' : ''}`}
                onClick={() => handleEmotionTest(btn.emotion, btn.action, btn.icon)}
              >
                {btn.emoji} {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="test-group">
          <span className="test-label">アクション & 声</span>
          <div className="test-btn-row">
            <button
              type="button"
              className={`mini-btn ${isWalking ? 'active' : ''}`}
              onClick={handleToggleWalk}
            >
              <Footprints size={14} /> ピョコ歩き
            </button>
            <button
              type="button"
              className={`mini-btn ${isGrabbed ? 'active' : ''}`}
              onClick={handleToggleGrabDemo}
            >
              <Hand size={14} /> つまみ上げ
            </button>
            <button
              type="button"
              className={`mini-btn ${isTalking ? 'active' : ''}`}
              onClick={handleTalkTest}
            >
              <MessageCircle size={14} /> しゃべるテスト
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
