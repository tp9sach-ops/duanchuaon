// Phiên 238: CƯỠI NHÀNH CÂY — nhành nằm ngang dưới chân, tuyết rơi xuống phủ trắng dần; bay đi để lại vệt tuyết trắng trên đất rồi tan.
import * as THREE from 'three';
import { buildBranch, BRANCH_LEN } from './branchMesh.js';

const S = 1.7, FLAKES = 70, MARKS = 90, LIFE = 5, STEP = 0.22;

export function createSnowRide() {
  const mesh = new THREE.Group(); mesh.name = 'cuoi-nhanh-tuyet'; mesh.visible = false;
  const lay = (b) => { b.rotation.x = Math.PI / 2; b.scale.setScalar(S); b.position.set(0, -0.09, -BRANCH_LEN * S / 4); mesh.add(b); return b; };
  lay(buildBranch());
  // lớp tuyết phủ: bản sao nhành cây màu trắng, nằm nhỉnh lên trên
  const coatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8aa0b8, emissiveIntensity: 0.35, transparent: true, opacity: 0 });
  const coat = lay(buildBranch()); coat.position.y += 0.04; coat.traverse((o) => { if (o.isMesh) o.material = coatMat; });

  const pos = new Float32Array(FLAKES * 3);
  const drop = (i, y) => { pos[i * 3] = (Math.random() - 0.5) * 0.9; pos[i * 3 + 1] = y; pos[i * 3 + 2] = (Math.random() - 0.5) * BRANCH_LEN * S; };
  for (let i = 0; i < FLAKES; i++) drop(i, Math.random() * 2);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.95, depthWrite: false }));
  flakes.frustumCulled = false; mesh.add(flakes);

  const mg = new THREE.CircleGeometry(0.3, 9); mg.rotateX(-Math.PI / 2);
  const trail = new THREE.InstancedMesh(mg, new THREE.MeshBasicMaterial({ color: 0xf6faff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MARKS);
  trail.frustumCulled = false;
  const marks = Array.from({ length: MARKS }, () => ({ age: LIFE, x: 0, y: 0, z: 0, k: 1 }));
  const m4 = new THREE.Matrix4(); let next = 0, last = null, cover = 0;
  const hide = () => { m4.makeScale(0, 0, 0); for (let i = 0; i < MARKS; i++) trail.setMatrixAt(i, m4); trail.instanceMatrix.needsUpdate = true; };
  hide();

  /** Gọi mỗi khung hình. ground = độ cao đất dưới chân (chưa cộng độ nâng khi bay). */
  function update(av, dt, riding, ground) {
    const scene = av.group.parent; if (!scene) return;
    if (trail.parent !== scene) { scene.add(trail); marks.forEach((k) => { k.age = LIFE; }); hide(); last = null; }
    cover = riding ? Math.min(1, cover + dt / 2.5) : 0; coatMat.opacity = cover;
    if (riding) {
      for (let i = 0; i < FLAKES; i++) { const y = pos[i * 3 + 1] - 0.9 * dt; if (y < -0.05) drop(i, 1.4 + Math.random() * 0.8); else pos[i * 3 + 1] = y; }
      fg.attributes.position.needsUpdate = true;
      const p = av.group.position, d = last ? Math.hypot(p.x - last.x, p.z - last.z) : Infinity;
      if (d >= STEP) {
        if (d < 4) { const k = marks[next]; next = (next + 1) % MARKS; Object.assign(k, { age: 0, x: p.x + (Math.random() - 0.5) * 0.2, y: ground + 0.04 + (next % 5) * 0.002, z: p.z + (Math.random() - 0.5) * 0.2, k: 0.7 + Math.random() * 0.6 }); }
        last = { x: p.x, z: p.z };
      }
    } else last = null;
    let dirty = false;
    marks.forEach((k, i) => {
      if (k.age >= LIFE) return;
      k.age += dt; dirty = true; const s = k.age >= LIFE ? 0 : k.k * Math.min(1, (LIFE - k.age) / 2);
      m4.makeScale(s, 1, s); m4.setPosition(k.x, k.y, k.z); trail.setMatrixAt(i, m4);
    });
    if (dirty) trail.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}
