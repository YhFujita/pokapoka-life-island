// 3Dプリミティブ組み合わせによるプロシージャル髪型ビルダー
import * as THREE from 'three';
import type { HairConfig } from '../../types/character';

export function disposeObjectTree(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export function buildHairGroup(hair: HairConfig): THREE.Group {
  const group = new THREE.Group();
  if (hair.style === 'bald') {
    return group;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hair.color),
    roughness: 0.62,
    metalness: 0.05,
  });

  // 頭頂〜後頭部のベースキャップ（後傾させて前面のおでこ・目元をしっかり見せる）
  const addCap = (scaleY = 1.0, radius = 0.505) => {
    const capGeo = new THREE.SphereGeometry(radius, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.46);
    const cap = new THREE.Mesh(capGeo, mat);
    cap.position.set(0, 0.04, -0.04);
    cap.rotation.x = -0.3;
    cap.scale.set(1.02, scaleY, 1.04);
    cap.castShadow = true;
    group.add(cap);

    // 後頭部カバー（-Z側のみ覆う：Three.js SphereGeometryは phi=PI/2 が +Z、3*PI/2 が -Z）
    const backGeo = new THREE.SphereGeometry(
      radius * 0.99,
      20,
      16,
      Math.PI * 0.95,
      Math.PI * 1.1,
      Math.PI * 0.22,
      Math.PI * 0.64
    );
    const back = new THREE.Mesh(backGeo, mat);
    back.position.set(0, -0.02, -0.03);
    back.castShadow = true;
    group.add(back);
  };

  // 前髪バングパーツ（眉の上のおでこ位置に可愛く配置し、目を隠さない）
  const addBangs = (count: number, length = 0.15, spread = 0.3, yPos = 0.42) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const geo = new THREE.ConeGeometry(0.095, length, 8);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(t * spread, yPos - Math.abs(t) * 0.04, 0.31 - Math.abs(t) * 0.1);
      mesh.rotation.x = Math.PI + 0.42;
      mesh.rotation.z = -t * 0.28;
      mesh.castShadow = true;
      group.add(mesh);
    }
  };

  switch (hair.style) {
    case 'short': {
      addCap(0.98, 0.51);
      addBangs(5, 0.19, 0.32, 0.36);
      // もみあげ
      for (const side of [-1, 1]) {
        const sb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.14), mat);
        sb.position.set(side * 0.45, 0.04, 0.1);
        group.add(sb);
      }
      break;
    }

    case 'bob': {
      addCap(1.02, 0.515);
      addBangs(5, 0.15, 0.3, 0.43);
      // サイドのボブボリューム（少し後ろ寄りに配置して顔前面をすっきり見せる）
      for (const side of [-1, 1]) {
        const sideGeo = new THREE.CapsuleGeometry(0.14, 0.32, 6, 12);
        const sideMesh = new THREE.Mesh(sideGeo, mat);
        sideMesh.position.set(side * 0.45, -0.08, -0.1);
        sideMesh.rotation.z = side * 0.1;
        sideMesh.castShadow = true;
        group.add(sideMesh);
      }
      // 後ろ側（-Z方向）だけ覆うボブバック
      const backBob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.5, 0.44, 16, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        mat
      );
      backBob.position.set(0, -0.14, -0.06);
      backBob.castShadow = true;
      group.add(backBob);
      break;
    }

    case 'long': {
      addCap(1.02, 0.515);
      addBangs(5, 0.22, 0.34, 0.36);
      // 後ろのロングストレート
      const backLong = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.3), mat);
      backLong.position.set(0, -0.34, -0.34);
      backLong.castShadow = true;
      group.add(backLong);

      for (const side of [-1, 1]) {
        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.62, 6, 12), mat);
        strand.position.set(side * 0.44, -0.26, -0.06);
        strand.castShadow = true;
        group.add(strand);
      }
      break;
    }

    case 'spiky': {
      addCap(0.95, 0.5);
      const spikes: Array<[number, number, number, number, number]> = [
        [0, 0.64, 0.05, 0.1, 0],
        [-0.24, 0.58, 0.08, 0.15, 0.45],
        [0.24, 0.58, 0.08, 0.15, -0.45],
        [-0.38, 0.42, 0.0, 0.05, 0.85],
        [0.38, 0.42, 0.0, 0.05, -0.85],
        [0, 0.56, -0.22, -0.45, 0],
        [-0.24, 0.48, -0.22, -0.4, 0.4],
        [0.24, 0.48, -0.22, -0.4, -0.4],
        [0, 0.44, 0.32, 0.85, 0],
      ];
      for (const [x, y, z, rx, rz] of spikes) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 7), mat);
        cone.position.set(x, y, z);
        cone.rotation.set(rx, 0, rz);
        cone.castShadow = true;
        group.add(cone);
      }
      break;
    }

    case 'twintail': {
      addCap(1.0, 0.51);
      addBangs(5, 0.21, 0.34, 0.36);
      const tieMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.4 });
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 16), tieMat);
        tie.position.set(side * 0.52, 0.24, -0.08);
        tie.rotation.y = Math.PI / 2;
        group.add(tie);

        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.72, 12), mat);
        tail.position.set(side * 0.64, -0.06, -0.1);
        tail.rotation.z = side * 0.28;
        tail.castShadow = true;
        group.add(tail);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat);
        tip.position.set(side * 0.73, -0.36, -0.1);
        group.add(tip);
      }
      break;
    }

    case 'afro': {
      const mainAfro = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 20), mat);
      mainAfro.position.set(0, 0.2, -0.12);
      mainAfro.castShadow = true;
      group.add(mainAfro);
      // もこもこ感のサブ球
      const puffs: Array<[number, number, number, number]> = [
        [-0.45, 0.36, -0.02, 0.32],
        [0.45, 0.36, -0.02, 0.32],
        [0, 0.68, -0.06, 0.35],
        [-0.32, 0.58, -0.22, 0.3],
        [0.32, 0.58, -0.22, 0.3],
        [-0.48, 0.06, -0.14, 0.28],
        [0.48, 0.06, -0.14, 0.28],
      ];
      for (const [x, y, z, r] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
        puff.position.set(x, y, z);
        puff.castShadow = true;
        group.add(puff);
      }
      break;
    }

    case 'bun': {
      addCap(1.0, 0.51);
      addBangs(4, 0.18, 0.3, 0.36);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), mat);
      bun.position.set(0, 0.58, -0.14);
      bun.castShadow = true;
      group.add(bun);
      const ribbon = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.035, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.4 })
      );
      ribbon.position.set(0, 0.45, -0.1);
      ribbon.rotation.x = Math.PI / 2 + 0.25;
      group.add(ribbon);
      break;
    }

    case 'sidepart': {
      addCap(0.98, 0.51);
      // 斜め分けの前髪バー（おでこ上部をすっきり流し、目を隠さない）
      const sweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.42, 6, 12), mat);
      sweep.position.set(0.08, 0.45, 0.25);
      sweep.rotation.z = Math.PI / 2 - 0.24;
      sweep.rotation.y = -0.16;
      sweep.castShadow = true;
      group.add(sweep);

      const subSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 6, 10), mat);
      subSweep.position.set(-0.28, 0.38, 0.2);
      subSweep.rotation.z = Math.PI / 2 + 0.42;
      group.add(subSweep);
      break;
    }

    case 'mohawk': {
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const angle = -0.5 + t * 1.9;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.16), mat);
        fin.position.set(0, Math.cos(angle) * 0.58, -Math.sin(angle) * 0.56 + 0.08);
        fin.rotation.x = -angle;
        fin.castShadow = true;
        group.add(fin);
      }
      break;
    }
  }

  return group;
}
