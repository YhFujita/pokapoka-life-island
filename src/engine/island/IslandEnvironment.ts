// プロシージャル3D箱庭環境ビルダー（「ぽかぽか島広場」および「共同ルーム」）
import * as THREE from 'three';
import type { IslandEnvironmentMode } from '../../types/island';
import { disposeObjectTree } from '../character/HairBuilder';

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
  label: string;
}

export interface EnvironmentBounds {
  shape: 'circle' | 'rect';
  radius: number;  // shape === 'circle'
  halfW: number;   // shape === 'rect'
  halfD: number;   // shape === 'rect'
}

export interface BuiltEnvironment {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
  bounds: EnvironmentBounds;
  skyColor: string;
  fogColor: string;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#73c95b';
  ctx.fillRect(0, 0, 256, 256);
  // 芝のまだら模様
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 224, 102, 0.45)' : 'rgba(84, 174, 68, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createWoodFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5be8d';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    ctx.fillStyle = row % 2 === 0 ? '#dfb37c' : '#e8c497';
    ctx.fillRect(0, row * 32, 256, 30);
    ctx.fillStyle = 'rgba(120, 74, 34, 0.18)';
    ctx.fillRect(0, row * 32 + 30, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

export function buildIslandEnvironment(mode: IslandEnvironmentMode): BuiltEnvironment {
  if (mode === 'room') {
    return buildRoomEnvironment();
  }
  return buildOutdoorIslandEnvironment();
}

function buildOutdoorIslandEnvironment(): BuiltEnvironment {
  const group = new THREE.Group();
  const obstacles: ObstacleCircle[] = [];
  const textures: THREE.Texture[] = [];
  const clouds: THREE.Group[] = [];
  let fountainWater: THREE.Mesh | null = null;
  let seaMesh: THREE.Mesh | null = null;

  // 海（広い水面）
  const seaMat = new THREE.MeshStandardMaterial({
    color: '#46b8f0',
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  seaMesh = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 0.4, 48), seaMat);
  seaMesh.position.set(0, -0.75, 0);
  group.add(seaMesh);

  // 砂浜リング
  const sandMat = new THREE.MeshStandardMaterial({ color: '#f7dfa4', roughness: 0.9 });
  const sandBase = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.6, 0.9, 48), sandMat);
  sandBase.position.set(0, -0.48, 0);
  sandBase.receiveShadow = true;
  group.add(sandBase);

  // 芝生の大地
  const grassTex = createGrassTexture();
  textures.push(grassTex);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 });
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11.4, 0.36, 48), grassMat);
  lawn.position.set(0, -0.18, 0);
  lawn.receiveShadow = true;
  group.add(lawn);

  // 中央の石畳広場
  const plazaMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.8 });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.5, 0.06, 36), plazaMat);
  plaza.position.set(0, 0.02, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  // 放射状の小道（4方向）
  const pathMat = new THREE.MeshStandardMaterial({ color: '#e9dec8', roughness: 0.85 });
  for (let i = 0; i < 4; i++) {
    const path = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 5.2), pathMat);
    const angle = (i * Math.PI) / 2;
    path.position.set(Math.sin(angle) * 6.8, 0.015, Math.cos(angle) * 6.8);
    path.rotation.y = angle;
    path.receiveShadow = true;
    group.add(path);
  }

  // 中央の噴水
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.65 });
  const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.52, 24), stoneMat);
  basinOuter.position.set(0, 0.26, 0);
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  group.add(basinOuter);

  const waterMat = new THREE.MeshStandardMaterial({
    color: '#63d2ff',
    roughness: 0.15,
    metalness: 0.15,
    transparent: true,
    opacity: 0.86,
  });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.48, 24), waterMat);
  pool.position.set(0, 0.29, 0);
  group.add(pool);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 16), stoneMat);
  pillar.position.set(0, 0.72, 0);
  pillar.castShadow = true;
  group.add(pillar);

  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.28, 0.22, 20), stoneMat);
  topBowl.position.set(0, 1.32, 0);
  topBowl.castShadow = true;
  group.add(topBowl);

  fountainWater = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), waterMat);
  fountainWater.position.set(0, 1.56, 0);
  group.add(fountainWater);

  obstacles.push({ x: 0, z: 0, radius: 1.95, label: '噴水' });

  // デフォルメ調の可愛い丸い木
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8d5b34', roughness: 0.9 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: '#46b95e', roughness: 0.78 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: '#61cf66', roughness: 0.78 });
  const treePositions: Array<[number, number, number]> = [
    [-7.2, -5.4, 1.1],
    [7.4, -5.2, 1.0],
    [-7.8, 4.8, 0.95],
    [7.2, 5.6, 1.15],
    [-2.8, -8.3, 0.9],
    [3.5, -8.1, 1.0],
  ];
  for (const [tx, tz, sc] of treePositions) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.32 * sc, 1.5 * sc, 10), trunkMat);
    trunk.position.y = 0.75 * sc;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.12 * sc, 16, 14), leafMatA);
    crown1.position.set(0, 2.0 * sc, 0);
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.76 * sc, 14, 12), leafMatB);
    crown2.position.set(0.55 * sc, 2.4 * sc, 0.35 * sc);
    crown2.castShadow = true;
    tree.add(crown2);

    group.add(tree);
    obstacles.push({ x: tx, z: tz, radius: 1.1 * sc, label: '木' });
  }

  // 小さなコテージ（マンション風の可愛い家）
  const house = new THREE.Group();
  house.position.set(-5.8, 0, -6.8);
  house.rotation.y = Math.PI * 0.22;
  const wallMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#ff7062', roughness: 0.65 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 2.6), wallMat);
  body.position.y = 1.25;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.5, 4), roofMat);
  roof.position.y = 3.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.35, 0.1),
    new THREE.MeshStandardMaterial({ color: '#8d5b34', roughness: 0.7 })
  );
  door.position.set(0, 0.68, 1.32);
  house.add(door);

  const winMat = new THREE.MeshStandardMaterial({ color: '#8ad8ff', roughness: 0.25 });
  for (const wx of [-0.95, 0.95]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.1), winMat);
    win.position.set(wx, 1.55, 1.32);
    house.add(win);
  }
  group.add(house);
  obstacles.push({ x: -5.8, z: -6.8, radius: 2.35, label: 'コテージ' });

  // ベンチ（2脚）
  const benchMat = new THREE.MeshStandardMaterial({ color: '#c48147', roughness: 0.75 });
  const benchLegMat = new THREE.MeshStandardMaterial({ color: '#3b4252', roughness: 0.5 });
  const benchDefs: Array<[number, number, number]> = [
    [4.6, 2.8, -Math.PI * 0.75],
    [-4.6, 2.8, Math.PI * 0.75],
  ];
  for (const [bx, bz, rot] of benchDefs) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.65), benchMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.12), benchMat);
    back.position.set(0, 0.82, -0.27);
    back.castShadow = true;
    bench.add(back);
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.55), benchLegMat);
      leg.position.set(lx, 0.24, 0);
      bench.add(leg);
    }
    group.add(bench);
    obstacles.push({ x: bx, z: bz, radius: 1.25, label: 'ベンチ' });
  }

  // カラフルな花壇（障害物にならない背の低い装飾）
  const flowerColors = ['#ff6b81', '#ffd43b', '#ff922b', '#cc5de8', '#ffffff'];
  const flowerPatches: Array<[number, number]> = [
    [5.2, -3.5],
    [-5.5, -1.6],
    [2.6, 6.2],
    [-2.6, 6.2],
  ];
  for (const [fx, fz] of flowerPatches) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const dist = i === 0 ? 0 : 0.42 + Math.random() * 0.22;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6),
        leafMatA
      );
      stem.position.set(fx + Math.cos(a) * dist, 0.11, fz + Math.sin(a) * dist);
      group.add(stem);

      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({
          color: flowerColors[(i + Math.floor(Math.abs(fx))) % flowerColors.length],
          roughness: 0.6,
        })
      );
      bloom.position.set(fx + Math.cos(a) * dist, 0.25, fz + Math.sin(a) * dist);
      group.add(bloom);
    }
  }

  // 浮かぶ雲
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
  const cloudSpecs: Array<[number, number, number, number]> = [
    [-12, 9.5, -15, 1.3],
    [10, 10.5, -18, 1.5],
    [16, 8.8, 4, 1.1],
    [-16, 9.2, 6, 1.2],
  ];
  for (const [cx, cy, cz, sc] of cloudSpecs) {
    const cloud = new THREE.Group();
    cloud.position.set(cx, cy, cz);
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.2],
      [-1.1, -0.15, 0.2, 0.9],
      [1.15, -0.1, -0.1, 0.95],
      [0.3, 0.45, 0, 0.85],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * sc, 12, 10), cloudMat);
      m.position.set(px * sc, py * sc, pz * sc);
      cloud.add(m);
    }
    group.add(cloud);
    clouds.push(cloud);
  }

  return {
    group,
    obstacles,
    bounds: { shape: 'circle', radius: 9.6, halfW: 9.6, halfD: 9.6 },
    skyColor: '#91d5ff',
    fogColor: '#bfe6ff',
    update: (_dt: number, elapsed: number) => {
      if (fountainWater) {
        fountainWater.scale.setScalar(0.92 + Math.sin(elapsed * 6.5) * 0.14);
        fountainWater.position.y = 1.54 + Math.sin(elapsed * 8.0) * 0.05;
      }
      if (seaMesh) {
        seaMesh.position.y = -0.75 + Math.sin(elapsed * 1.4) * 0.06;
      }
      clouds.forEach((c, idx) => {
        c.position.x += Math.sin(elapsed * 0.2 + idx) * 0.004;
      });
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      disposeObjectTree(group);
    },
  };
}

function buildRoomEnvironment(): BuiltEnvironment {
  const group = new THREE.Group();
  const obstacles: ObstacleCircle[] = [];
  const textures: THREE.Texture[] = [];

  const floorTex = createWoodFloorTexture();
  textures.push(floorTex);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(15, 0.3, 13), floorMat);
  floor.position.set(0, -0.15, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // パステル調の壁（背面・左面・右面は開放感ある低めカットアウェイ）
  const wallMat = new THREE.MeshStandardMaterial({ color: '#fff4e6', roughness: 0.85 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.2, 5.2, 0.3), wallMat);
  backWall.position.set(0, 2.6, -6.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 13.2), wallMat);
  leftWall.position.set(-7.5, 2.6, 0);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  // 大きな窓（背面の壁に明るい青空）
  const frameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
  const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 0.38), frameMat);
  windowFrame.position.set(0, 3.0, -6.48);
  group.add(windowFrame);

  const skyGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 2.2),
    new THREE.MeshBasicMaterial({ color: '#87d6ff' })
  );
  skyGlass.position.set(0, 3.0, -6.27);
  group.add(skyGlass);

  // ふかふかラグマット
  const rugMat = new THREE.MeshStandardMaterial({ color: '#ffd6e0', roughness: 0.95 });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.05, 40), rugMat);
  rug.position.set(0.4, 0.025, 0.4);
  rug.receiveShadow = true;
  group.add(rug);

  // ローテーブル
  const tableMat = new THREE.MeshStandardMaterial({ color: '#c88d55', roughness: 0.65 });
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.14, 28), tableMat);
  tableTop.position.set(0.4, 0.65, 0.4);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.62, 16), tableMat);
  tableLeg.position.set(0.4, 0.31, 0.4);
  group.add(tableLeg);
  obstacles.push({ x: 0.4, z: 0.4, radius: 1.6, label: 'テーブル' });

  // ソファ
  const sofaMat = new THREE.MeshStandardMaterial({ color: '#63b3ed', roughness: 0.8 });
  const sofa = new THREE.Group();
  sofa.position.set(0.4, 0, -4.4);
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.65, 1.35), sofaMat);
  sofaSeat.position.y = 0.38;
  sofaSeat.castShadow = true;
  sofa.add(sofaSeat);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 0.35), sofaMat);
  sofaBack.position.set(0, 0.95, -0.52);
  sofaBack.castShadow = true;
  sofa.add(sofaBack);
  group.add(sofa);
  obstacles.push({ x: 0.4, z: -4.4, radius: 2.0, label: 'ソファ' });

  // 観葉植物（部屋の隅）
  const potMat = new THREE.MeshStandardMaterial({ color: '#d97757', roughness: 0.75 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#38b267', roughness: 0.72 });
  for (const [px, pz] of [[-5.6, -4.8], [5.8, -4.8]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.7, 14), potMat);
    pot.position.set(px, 0.35, pz);
    pot.castShadow = true;
    group.add(pot);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 12), leafMat);
    bush.position.set(px, 1.25, pz);
    bush.castShadow = true;
    group.add(bush);
    obstacles.push({ x: px, z: pz, radius: 1.0, label: '観葉植物' });
  }

  return {
    group,
    obstacles,
    bounds: { shape: 'rect', radius: 6.5, halfW: 6.2, halfD: 5.3 },
    skyColor: '#f7ece1',
    fogColor: '#f7ece1',
    update: () => {
      // 室内は静的
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      disposeObjectTree(group);
    },
  };
}
