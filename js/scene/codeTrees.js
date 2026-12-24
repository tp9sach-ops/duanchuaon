// Cây trong vườn chùa VẼ BẰNG CODE (Phiên 237, thay 6 file cây GLB ~2 MB / ~1 triệu tam giác): mỗi kiểu cây = 1 InstancedMesh (6 lần vẽ, mỗi cây vài trăm tam giác).
// Vị trí / cỡ / va chạm giữ nguyên: glbTrees() + registerGlbTrees() ở js/world/landscape.js. Hình đơn vị cao 1, gốc ở (0,0,0), nhân với h × s.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREE_MODELS, glbTrees, registerGlbTrees } from '../world/landscape.js';
import { mulberry32 } from '../util.js';

const TRUNK = 0x80553a;
// kieu: 'tron' (tán tròn nhiều cụm) | 'thong' (các tầng nón). la = màu lá.
const STYLES = {
  gn: { kieu: 'tron', cum: 5, la: [0x5aa845, 0x6fbc4c, 0x4c9640] },
  real: { kieu: 'tron', cum: 6, la: [0x4f9140, 0x5da24a, 0x43803a] },
  oak: { kieu: 'tron', cum: 5, la: [0x6c9e3e, 0x7fb04a, 0x5b8a36] },
  maple: { kieu: 'tron', cum: 4, la: [0xd9853b, 0xc9622f, 0xe2a548] },
  lowpoly: { kieu: 'tron', cum: 2, la: [0x7cc255, 0x6bb74a] },
  pine: { kieu: 'thong', cum: 4, la: [0x2f6b3c, 0x3a7c46] },
};

function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function treeGeometry(st, seed) {
  const rnd = mulberry32(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.026, 0.05, 0.56, 6, 1, true); trunk.translate(0, 0.28, 0); parts.push(paint(trunk, TRUNK));
  if (st.kieu === 'thong') {
    for (let i = 0; i < st.cum; i++) { const cone = new THREE.ConeGeometry(0.23 - i * 0.04, 0.3, 9); cone.translate(0, 0.46 + i * 0.13, 0); parts.push(paint(cone, st.la[i % st.la.length])); }
  } else {
    for (const side of [-1, 1]) { const br = new THREE.CylinderGeometry(0.01, 0.018, 0.22, 5, 1, true); br.rotateZ(side * 0.75); br.translate(-side * 0.07, 0.48, 0); parts.push(paint(br, TRUNK)); }
    for (let i = 0; i < st.cum; i++) {
      const main = i === 0, r = main ? (st.cum <= 2 ? 0.22 : 0.19) : 0.11 + rnd() * 0.05, ang = (i / Math.max(1, st.cum - 1)) * Math.PI * 2 + rnd();
      const ball = new THREE.IcosahedronGeometry(r, 1); ball.scale(1, 0.86, 1);
      ball.translate(main ? 0 : Math.cos(ang) * 0.15, main ? 0.7 : (st.cum <= 2 ? 0.86 : 0.6 + rnd() * 0.24), main ? 0 : Math.sin(ang) * 0.15);
      parts.push(paint(ball, st.la[i % st.la.length]));
    }
  }
  const geo = mergeGeometries(parts, false); parts.forEach((p) => p.dispose());
  return geo;
}

/** Trả { group, count }. Dựng ngay (không nạp file) và đăng ký va chạm cho đúng những cây đã vẽ. */
export function buildCodeTrees(list = glbTrees(90)) {
  const group = new THREE.Group(); group.name = 'code-trees';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), pos = new THREE.Vector3(), tint = new THREE.Color(), rnd = mulberry32(237);
  let count = 0;
  TREE_MODELS.forEach((m, k) => {
    const mine = list.filter((t) => t.model === m.id), st = STYLES[m.id];
    if (!mine.length || !st) return;
    const im = new THREE.InstancedMesh(treeGeometry(st, 100 + k), mat, mine.length);
    mine.forEach((t, i) => {
      const h = m.h * t.s; q.setFromAxisAngle(up, t.ry); pos.set(t.x, 0, t.z); sc.set(h, h, h); im.setMatrixAt(i, m4.compose(pos, q, sc));
      const v = 0.9 + rnd() * 0.18; im.setColorAt(i, tint.setRGB(v, v, v));
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true; im.name = 'tree-' + m.id;   // tên 'tree-' để wind.js cho cây lay theo gió
    group.add(im); registerGlbTrees(mine); count += mine.length;
  });
  return { group, count };
}
