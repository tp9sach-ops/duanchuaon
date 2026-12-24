// Phiên 236 (mục "game đang rất lag"): GỘP KHỐI TĨNH. Cảnh có vài nghìn khối nhỏ, mỗi khối là một lệnh vẽ → điện thoại giật.
// batchStatic() gộp các khối KHÔNG bao giờ chuyển động, cùng vật liệu, trong cùng một ô đất, thành một khối duy nhất.
// Khối cũ được ẩn (visible=false) chứ không gỡ: bấm/raycast và mã đang giữ tham chiếu vẫn hoạt động.
// An toàn: chạy thử update() của từng cảnh ở hai thời điểm; khối nào đổi vị trí / ẩn hiện thì KHÔNG gộp.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELL = 40;   // mét: ô đủ nhỏ để khuất tầm nhìn vẫn được loại bỏ

const snapshot = (roots) => { const m = new Map(); for (const r of roots) { r.updateMatrixWorld(true); r.traverse((o) => { if (o.isMesh) m.set(o, o.matrixWorld.elements.join() + (o.visible ? 1 : 0)); }); } return m; };
const plain = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && !o.children.length && !o.name
  && !Array.isArray(o.material) && o.material.visible && !o.material.transparent && !Object.prototype.hasOwnProperty.call(o.material, 'onBeforeCompile')
  && o.renderOrder === 0 && o.layers.mask === 1 && o.frustumCulled && !o.geometry.morphAttributes.position && o.geometry.drawRange.count === Infinity && !o.geometry.groups.length
  && Object.keys(o.userData).length === 0;

/** roots: các nhóm cảnh tĩnh. probes: hàm chạy hoạt ảnh tại thời điểm t. Trả { group, merged (số khối cũ), made (số khối mới) }. */
export function batchStatic(roots, probes = []) {
  const out = new THREE.Group(); out.name = 'khoi-gop';
  const before = snapshot(roots), moved = new Set();
  for (const t of [0.7, 3.9]) {
    for (const p of probes) { try { p(t); } catch (_) { /* cảnh không chạy thử được thì thôi */ } }
    const after = snapshot(roots); for (const [o, s] of after) if (before.get(o) !== s) moved.add(o);
  }
  const buckets = new Map(), c = new THREE.Vector3();
  for (const r of roots) r.traverse((o) => {
    if (!plain(o) || moved.has(o) || o.matrixWorld.determinant() <= 0) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry; if (!g.attributes.position) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const sig = Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize + g.attributes[k].array.constructor.name + (g.attributes[k].normalized ? 'n' : '')).join();
    const key = [o.material.uuid, +o.castShadow, +o.receiveShadow, Math.floor(c.x / CELL), Math.floor(c.z / CELL), g.index ? 'i' : 'n', sig].join('|');
    let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(o);
  });
  let merged = 0, made = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    let geo = null; const parts = [];
    try { for (const o of list) parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); geo = mergeGeometries(parts, false); } catch (_) { geo = null; }
    parts.forEach((p) => p.dispose());
    if (!geo) continue;
    const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.matrixAutoUpdate = false; out.add(m);
    for (const o of list) o.visible = false;
    merged += list.length; made++;
  }
  return { group: out, merged, made };
}

/** Ẩn theo cỡ-trên-màn-hình: vật nhỏ ở xa (bán kính × k < khoảng cách) thì thôi vẽ. Dùng layers (không đụng .visible mà logic game đang dùng). */
export function createDetailCuller(scene, camera, { k = 110, every = 0.4 } = {}) {
  let acc = every;
  const c = new THREE.Vector3();
  return (dt) => {
    acc += dt; if (acc < every) return; acc = 0;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    scene.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere) return;
      c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const e = o.matrixWorld.elements, r = g.boundingSphere.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      const far = Math.hypot(c.x - cx, c.y - cy, c.z - cz) - r > Math.max(14, r * k);
      if (far) { if (o.layers.mask === 1) { o.layers.mask = 0; o.userData.farHidden = true; } }
      else if (o.userData.farHidden) { o.layers.mask = 1; o.userData.farHidden = false; }
    });
  };
}
