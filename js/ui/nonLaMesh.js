// Phiên 236: NÓN LÁ vẽ bằng code, theo mô hình asian_conical_hat.glb ptg gửi (chóp hơi phồng, rộng 0,554 × cao 0,253, màu rơm, có quai).
// Cùng hệ tọa độ và chỗ đội với nón Jingasa (js/ui/hatMesh.js): gốc ở giữa vành dưới, đỉnh hướng +y.
import * as THREE from 'three';
import { HAT_DIAM } from './hatMesh.js';

const H = HAT_DIAM * 0.253 / 0.554, R = HAT_DIAM / 2;
let geo = null, mats = null;
function weave() {   // vân lá: sọc dọc từ đỉnh xuống + các vòng nan
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d7b777'; g.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 6) { g.fillStyle = (x / 6) % 2 ? 'rgba(120,88,40,.30)' : 'rgba(255,240,200,.28)'; g.fillRect(x, 0, 3, 128); }
  g.fillStyle = 'rgba(100,70,30,.55)'; for (let y = 8; y < 128; y += 13) g.fillRect(0, y, 512, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function build() {
  const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector2(R * (1 - k) + 0.004, H * k + Math.sin(Math.PI * k) * H * 0.09)); }
  geo = { cone: new THREE.LatheGeometry(pts, 36), rim: new THREE.TorusGeometry(R, 0.012, 6, 40), strap: new THREE.TorusGeometry(0.43, 0.011, 6, 32, Math.PI) };
  mats = { leaf: new THREE.MeshStandardMaterial({ map: weave(), roughness: 0.8, side: THREE.DoubleSide }), rim: new THREE.MeshStandardMaterial({ color: 0xa07c4e, roughness: 0.8 }), strap: new THREE.MeshStandardMaterial({ color: 0xb83a3a, roughness: 0.6 }) };
}
/** Hình khối + chất liệu dùng chung cho mọi nón (nơi gọi KHÔNG hủy). */
export function buildNonLa() {
  if (!geo) build();
  const g = new THREE.Group(); g.name = 'non-la';
  g.add(new THREE.Mesh(geo.cone, mats.leaf));
  const rim = new THREE.Mesh(geo.rim, mats.rim); rim.rotation.x = Math.PI / 2; g.add(rim);
  const strap = new THREE.Mesh(geo.strap, mats.strap); strap.rotation.z = Math.PI; g.add(strap);   // quai vòng xuống dưới cằm
  return g;
}
