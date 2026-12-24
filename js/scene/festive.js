// Phiên 236: TRANG TRÍ NOEL và TẾT (tự đổi theo ngày, js/world/festive.js). Toàn bộ dựng bằng code, chỉ để ngắm (không chặn đường).
// Noel: cây thông đèn nhấp nháy, người tuyết, hộp quà, dây đèn trước Tam quan, tuyết rơi quanh người chơi.
// Tết: mai vàng, đào hồng, đèn lồng đỏ, câu đối, bánh chưng, dưa hấu, bao lì xì, cánh hoa bay.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

const mats = new Map();
const std = (c, e = 0) => { const k = c + ':' + e; let m = mats.get(k); if (!m) mats.set(k, m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, emissive: e ? c : 0, emissiveIntensity: e })); return m; };
const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const ball = (p, r, c, x, y, z, e = 0) => { const m = new THREE.Mesh(geo('ball', () => new THREE.SphereGeometry(1, 10, 8)), std(c, e)); m.scale.setScalar(r); m.position.set(x, y, z); p.add(m); return m; };
const box = (p, w, h, d, c, x, y, z, e = 0) => { const m = new THREE.Mesh(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), std(c, e)); m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); return m; };
const cyl = (p, rt, rb, h, c, x, y, z, seg = 8) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), std(c)); m.position.set(x, y, z); p.add(m); return m; };

function textTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint(); try { document.fonts?.ready?.then(paint); } catch (_) { /* phông dự phòng */ }
  return t;
}
function plate(p, text, w, h, x, y, z, { bg = '#b3121d', fg = '#ffe08a', vertical = false } = {}) {
  const map = textTex(vertical ? 160 : 1024, vertical ? 800 : 180, (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, cw - 16, ch - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vertical) { const words = text.split(' '); g.font = '700 70px "Cormorant Garamond", serif'; words.forEach((s, i) => g.fillText(s, cw / 2, (i + 0.75) * ch / (words.length + 0.5), cw - 20)); }
    else { g.font = '700 110px "Cormorant Garamond", serif'; g.fillText(text, cw / 2, ch / 2, cw - 40); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); m.position.set(x, y, z); p.add(m); return m;
}

/** Một khối vẽ chung cho nhiều bóng nhỏ (hoa, đèn): 1 lệnh vẽ, và không bị bộ ẩn-vật-nhỏ-ở-xa giấu mất. list = [{ x, y, z, r, c, sy }]. */
function cloud(parent, list, mat) {
  const im = new THREE.InstancedMesh(geo('ball', () => new THREE.SphereGeometry(1, 10, 8)), mat, list.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((d, i) => { o.position.set(d.x, d.y, d.z); o.scale.set(d.r, d.r * (d.sy || 1), d.r); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(d.c)); });
  im.computeBoundingSphere(); parent.add(im);
  return { im, list, scale(k) { list.forEach((d, i) => { const r = d.r * k(i); o.position.set(d.x, d.y, d.z); o.scale.set(r, r, r); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; } };
}

/** Dây đèn võng giữa hai điểm; thêm bóng vào danh sách đèn. */
function garland(p, a, b, sag, n, colors, lights) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * Math.sin(Math.PI * k), a[2] + (b[2] - a[2]) * k)); }
  p.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1d2b1a })));
  pts.forEach((v, i) => lights.push({ x: v.x, y: v.y - 0.12, z: v.z, r: 0.13, c: colors[i % colors.length] }));
}

function pine(p, x, z, s, lights) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  cyl(g, 0.3, 0.35, 1, 0x6b4326, 0, 0.5, 0);
  [[2.0, 2.0, 1.7], [1.6, 1.8, 2.9], [1.2, 1.6, 3.95], [0.8, 1.3, 4.9]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), std(0x1f7a3d)); c.position.y = y; g.add(c); const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.3, 10), std(0xf4f8ff)); sn.position.y = y + h * 0.37; g.add(sn); });
  const r = mulberry32((x * 31 + z * 7) | 0 || 3), cols = [0xff3b3b, 0xffd23b, 0x3bb4ff, 0xff7be0, 0xffffff];
  for (let i = 0; i < 42; i++) { const y = 1.3 + (i / 42) * 3.9, rr = 1.85 * (1 - (y - 1.3) / 4.6) + 0.12, a = i * 2.4 + r() * 0.3; lights.push({ x: x + Math.cos(a) * rr * s, y: y * s, z: z + Math.sin(a) * rr * s, r: 0.11 * s, c: cols[i % cols.length] }); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: 0xffe25a })); star.position.y = 5.85; star.scale.z = 0.35; g.add(star);
}
function gift(p, x, z, s, c, ribbon) { box(p, s, s, s, c, x, s / 2, z); box(p, s * 1.04, s * 1.04, s * 0.18, ribbon, x, s / 2, z); box(p, s * 0.18, s * 1.04, s * 1.04, ribbon, x, s / 2, z); ball(p, s * 0.14, ribbon, x, s * 1.08, z); }
function snowman(p, x, z) {
  ball(p, 0.75, 0xf6f9ff, x, 0.7, z); ball(p, 0.52, 0xf6f9ff, x, 1.75, z); ball(p, 0.36, 0xf6f9ff, x, 2.5, z);
  for (const s of [-1, 1]) ball(p, 0.05, 0x111111, x + s * 0.13, 2.58, z + 0.33);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8), std(0xff8a1f)); nose.rotation.x = Math.PI / 2; nose.position.set(x, 2.48, z + 0.5); p.add(nose);
  cyl(p, 0.42, 0.42, 0.12, 0xc51f2b, x, 2.16, z, 12); cyl(p, 0.24, 0.24, 0.36, 0xc51f2b, x, 2.96, z, 12); cyl(p, 0.38, 0.38, 0.06, 0xc51f2b, x, 2.8, z, 12);
}

/** Cây mai / đào: thân rẽ nhánh + chùm hoa. */
function blossomTree(p, x, z, petal, heart, seed) {
  const g = new THREE.Group(); g.position.set(x, 0, z); p.add(g);
  cyl(g, 0.75, 0.55, 0.9, 0xa03424, 0, 0.45, 0, 10); cyl(g, 0.8, 0.8, 0.12, 0xd9a441, 0, 0.92, 0, 10);
  const r = mulberry32(seed), wood = 0x5a3a24, up = new THREE.Vector3(0, 1, 0), blooms = [];
  const branch = (from, dir, len, rad, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    const m = cyl(g, rad * 0.6, rad, len, wood, 0, 0, 0, 6); m.position.copy(from).add(to).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, dir);
    if (depth > 0) for (let i = 0; i < 3; i++) branch(to, new THREE.Vector3(dir.x + (r() - 0.5) * 1.5, dir.y * 0.6 + r() * 0.6, dir.z + (r() - 0.5) * 1.5).normalize(), len * 0.75, rad * 0.6, depth - 1);
    if (depth < 2) for (let i = 0; i < 9; i++) { const v = from.clone().lerp(to, 0.25 + r() * 0.8); v.x += (r() - 0.5) * 0.45; v.y += (r() - 0.3) * 0.4; v.z += (r() - 0.5) * 0.45; blooms.push({ x: v.x, y: v.y, z: v.z, r: 0.13, sy: 0.55, c: petal }); if (i % 3 === 0) blooms.push({ x: v.x, y: v.y + 0.06, z: v.z, r: 0.05, c: heart }); }
  };
  branch(new THREE.Vector3(0, 0.9, 0), up.clone(), 1.5, 0.22, 3);
  cloud(g, blooms, new THREE.MeshBasicMaterial());
}
function lantern(p, x, y, z) { const b = ball(p, 0.42, 0xd8202a, x, y, z, 0.6); b.scale.y = 0.34; cyl(p, 0.2, 0.2, 0.1, 0xe7b84a, x, y + 0.36, z); cyl(p, 0.2, 0.2, 0.1, 0xe7b84a, x, y - 0.36, z); cyl(p, 0.05, 0.11, 0.45, 0xe7b84a, x, y - 0.62, z); return b; }

function flakes(n, color, size, fall, sway) {
  const pos = new Float32Array(n * 3), r = mulberry32(77);
  for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * 44; pos[i * 3 + 1] = r() * 14; pos[i * 3 + 2] = (r() - 0.5) * 44; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const obj = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.9, depthWrite: false })); obj.frustumCulled = false;
  return { obj, update(t, dt, at) { obj.position.set(at.x, 0, at.z); for (let i = 0; i < n; i++) { let y = pos[i * 3 + 1] - fall * dt; if (y < 0) y += 14; pos[i * 3 + 1] = y; pos[i * 3] += Math.sin(t + i) * sway * dt; if (pos[i * 3] > 22) pos[i * 3] -= 44; if (pos[i * 3] < -22) pos[i * 3] += 44; } g.attributes.position.needsUpdate = true; } };
}

/** kind: 'noel' | 'tet'. Trả { group, update(t, dt, viTriNguoiChoi) } hoặc null. */
export function buildFestive(kind, { coarse = false } = {}) {
  if (kind !== 'noel' && kind !== 'tet') return null;
  const group = new THREE.Group(); group.name = 'le-' + kind;
  const lights = [];
  let fx;
  if (kind === 'noel') {
    pine(group, -9, 42, 1.15, lights); pine(group, 9, 42, 1.15, lights); pine(group, -16, 20, 1.5, lights);
    snowman(group, 6.2, 45); snowman(group, -13, 24);
    [[-7.4, 43.4, 0.8, 0xc51f2b, 0xf7d354], [-8.3, 44.3, 0.55, 0x1f7a3d, 0xffffff], [7.6, 43.5, 0.7, 0x2257c5, 0xf7d354], [-14, 21.5, 0.9, 0xc51f2b, 0xffffff]].forEach((a) => gift(group, ...a));
    const c = [0xff3b3b, 0xffd23b, 0x3bff7a, 0x3bb4ff];
    for (const s of [-1, 1]) cyl(group, 0.1, 0.12, 5.6, 0x8a1c22, s * 6.5, 2.8, 46);
    garland(group, [-6.5, 5.5, 46], [6.5, 5.5, 46], 0.9, 22, c, lights);
    plate(group, 'Giáng Sinh An Lành', 5.6, 1, 0, 3.85, 46, { bg: '#14532d', fg: '#fff3cf' });
    fx = flakes(coarse ? 260 : 700, 0xffffff, 0.14, 1.5, 0.6);
  } else {
    blossomTree(group, -8.5, 43, 0xffd21f, 0xe8731a, 11); blossomTree(group, 8.5, 43, 0xff7fae, 0xc2185b, 23); blossomTree(group, -15, 20, 0xff7fae, 0xc2185b, 31); blossomTree(group, 15, 20, 0xffd21f, 0xe8731a, 47);
    for (const s of [-1, 1]) { cyl(group, 0.12, 0.14, 6, 0x8a1c22, s * 5.6, 3, 46); plate(group, s < 0 ? 'Xuân an khang đức tài như ý' : 'Niên thịnh vượng phúc thọ vô biên', 0.8, 4, s * 5.6, 2.9, 46.2, { vertical: true }); }
    plate(group, 'Chúc Mừng Năm Mới', 5.6, 1, 0, 5.5, 46);
    for (const x of [-4, -2, 2, 4]) lantern(group, x, 4.4, 46);
    for (let i = 0; i < 5; i++) { const x = 6.4 + (i % 3) * 0.75, y = 0.28 + (i > 2 ? 0.5 : 0); box(group, 0.7, 0.45, 0.7, 0x3f6b2f, x + (i > 2 ? 0.35 : 0), y, 45.3); box(group, 0.08, 0.47, 0.72, 0xe9d99a, x + (i > 2 ? 0.35 : 0), y, 45.3); }
    for (const [x, z, s] of [[-6.6, 45, 0.55], [-7.5, 45.6, 0.45]]) { ball(group, s, 0x1e6b2a, x, s, z).scale.set(s, s * 0.85, s); plate(group, 'Lộc', s * 0.8, s * 0.6, x, s, z + s + 0.02); }
    for (let i = 0; i < 9; i++) { const e = box(group, 0.3, 0.02, 0.46, 0xd8202a, -7 + (i % 3) * 0.6, 0.06, 41 + Math.floor(i / 3) * 0.6, 0.3); e.rotation.y = i; box(group, 0.12, 0.022, 0.12, 0xf7d354, e.position.x, 0.062, e.position.z, 0.4); }
    fx = flakes(coarse ? 140 : 320, 0xffd9e6, 0.16, 0.8, 1.1);
  }
  group.add(fx.obj);
  const bulbs = lights.length ? cloud(group, lights, new THREE.MeshBasicMaterial()) : null;
  let acc = 0;
  return { group, update(t, dt, at) {
    fx.update(t, dt, at);
    acc += dt; if (acc < 0.12) return; acc = 0;
    if (bulbs) bulbs.scale((i) => 0.85 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4 + i * 1.7)));
  } };
}
