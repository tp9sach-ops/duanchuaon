// Phiên 236: NHÀNH CÂY vẽ bằng code, dáng theo pretty_stick.glb ptg gửi (thân chính + nhánh trên, nhánh giữa, nhánh con, nhánh dưới).
// Cùng giao diện với gậy (js/ui/weaponKit.js): trục y, dài BRANCH_LEN, gốc (chỗ cầm) ở gần cuống.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BRANCH_LEN = 1.6;
export const BRANCH_COLOR = 0xbfe8ff;   // vòng sáng màu tuyết khi đánh
// [x, y, bán kính] theo đơn vị mô hình gốc (x từ cuống đến ngọn).
export const BRANCH_LINES = [
  [[-18.6, 0.6, 0.9], [-12, 1.5, 0.7], [-6, 2.5, 0.65], [0, 3.6, 0.65], [4, 4.8, 0.9], [6, 5.2, 0.75], [10, 5.2, 0.75], [14, 6.4, 0.5], [15.5, 7.2, 0.42], [17.3, 7.4, 0.35], [18.8, 9.1, 0.08]],
  [[4.8, 5.4, 0.65], [6.4, 7.4, 0.4], [8.2, 8.5, 0.3], [9.9, 10.6, 0.07]],
  [[10, 5, 0.6], [13, 5.3, 0.5], [15, 4.6, 0.4], [17.3, 4.7, 0.35], [18.3, 3.5, 0.25], [19.8, 2.9, 0.08]],
  [[17.3, 4.9, 0.25], [18.8, 5.3, 0.2], [19.8, 5.8, 0.06]],
  [[1.5, 3.4, 0.6], [3.6, 2, 0.45], [5, 1, 0.35], [6, -0.3, 0.25], [7.3, -0.6, 0.07]],
  [[4.6, 1.4, 0.2], [6, 1.2, 0.15], [6.9, 0.8, 0.05]],
];
let geo = null, mat = null, frostGeo = null, frostMat = null;
function build() {
  const k = BRANCH_LEN / 38.4, up = new THREE.Vector3(0, 1, 0), parts = [], tips = [];
  const at = (p) => new THREE.Vector3((p[1] - 2) * k, (p[0] + 9) * k, 0);
  for (const line of BRANCH_LINES) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = at(line[i]), b = at(line[i + 1]), d = b.clone().sub(a), len = d.length();
      const c = new THREE.CylinderGeometry(line[i + 1][2] * k, line[i][2] * k, len, 7, 1, true);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0); parts.push(c);
      const j = new THREE.SphereGeometry(line[i][2] * k, 7, 5); j.translate(a.x, a.y, 0); parts.push(j);
    }
    tips.push(at(line[line.length - 1]));
  }
  geo = mergeGeometries(parts, false); parts.forEach((p) => p.dispose());
  mat = new THREE.MeshStandardMaterial({ color: 0x6b4527, roughness: 0.9 });
  const buds = tips.map((v) => { const s = new THREE.OctahedronGeometry(0.035); s.translate(v.x, v.y, v.z); return s; });
  frostGeo = mergeGeometries(buds, false); buds.forEach((p) => p.dispose());
  frostMat = new THREE.MeshBasicMaterial({ color: BRANCH_COLOR, transparent: true, opacity: 0.8 });
}
/** Hình khối dùng chung (nơi gọi KHÔNG hủy). */
export function buildBranch() {
  if (!geo) build();
  const g = new THREE.Group(); g.name = 'nhanhcay';
  g.add(new THREE.Mesh(geo, mat)); const tips = new THREE.Mesh(frostGeo, frostMat); g.add(tips);
  return g;
}
export function pulseBranch(g, t, hot) { if (frostMat) frostMat.opacity = 0.5 + 0.5 * Math.abs(Math.sin(t * (hot ? 9 : 3))); }
