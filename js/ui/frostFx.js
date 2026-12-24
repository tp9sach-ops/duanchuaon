// Phiên 236: hiệu ứng khiên nón lá + tuyết rơi + cầu tuyết lăn. Dùng cho CẢ máy mình (js/ui/items.js) lẫn khi vẽ người khác (js/ui/remoteGear.js).
import * as THREE from 'three';
import { SHIELD, SNOW, BALL } from '../world/frost.js';

export function createFrostFx(scene) {
  let dome = null, ring = null, snow = null, ball = null, clock = 0, snowK = 0, shieldK = 0, wantSnow = false, wantShield = false;
  const own = [];   // hình khối / chất liệu phải hủy
  const keep = (x) => { own.push(x); return x; };
  function makeShield() {
    dome = new THREE.Mesh(keep(new THREE.SphereGeometry(SHIELD.radius, 24, 14)), keep(new THREE.MeshBasicMaterial({ color: 0x9dffa8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })));
    ring = new THREE.Mesh(keep(new THREE.RingGeometry(SHIELD.radius * 0.94, SHIELD.radius * 1.08, 48)), keep(new THREE.MeshBasicMaterial({ color: 0x8dff9a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })));
    ring.rotation.x = -Math.PI / 2; dome.renderOrder = ring.renderOrder = 6; scene.add(dome, ring);
  }
  function makeSnow() {
    const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = SNOW.radius * Math.sqrt((i + 0.5) / n); pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = ((i * 37) % n) / n * 5; pos[i * 3 + 2] = Math.sin(a) * r; }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    snow = new THREE.Points(g, keep(new THREE.PointsMaterial({ color: 0xffffff, size: 0.17, transparent: true, opacity: 0, depthWrite: false }))); snow.frustumCulled = false;
    const edge = new THREE.Mesh(keep(new THREE.RingGeometry(SNOW.radius - 0.12, SNOW.radius, 72)), keep(new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.07; snow.add(edge); scene.add(snow);
  }
  function dropBall() { if (!ball) return; scene.remove(ball.g); ball.g.geometry.dispose(); ball.g.material.dispose(); ball = null; }
  return {
    scene,
    setShield(on) { wantShield = !!on; if (wantShield && !dome) makeShield(); },
    setSnow(on) { wantSnow = !!on; if (wantSnow && !snow) makeSnow(); },
    /** Cầu tuyết lăn từ sau lưng (cách BALL.back m theo hướng ry) tới đích rồi vỡ. onPos(x, z) gọi mỗi khung khi đang lăn. */
    ball(p, ry, target, onPos) {
      dropBall();
      const geo = new THREE.IcosahedronGeometry(BALL.radius, 3), v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) { const k = 1 + 0.035 * Math.sin(v.getX(i) * 5 + v.getY(i) * 7 + v.getZ(i) * 9); v.setXYZ(i, v.getX(i) * k, v.getY(i) * k, v.getZ(i) * k); }
      geo.computeVertexNormals();
      const g = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf4faff, emissive: 0x8fb6d8, emissiveIntensity: 0.25, roughness: 0.9, transparent: true }));
      const sx = p.x - Math.sin(ry) * BALL.back, sz = p.z - Math.cos(ry) * BALL.back;
      const ex = target && Number.isFinite(+target.x) ? +target.x : p.x + Math.sin(ry) * 5, ez = target && Number.isFinite(+target.z) ? +target.z : p.z + Math.cos(ry) * 5;
      g.position.set(sx, p.y + BALL.radius, sz); scene.add(g);
      ball = { g, t: 0, sx, sz, ex, ez, y: p.y + BALL.radius, len: Math.hypot(ex - sx, ez - sz), onPos };
    },
    update(dt, at) {
      clock += dt;
      shieldK += ((wantShield ? 1 : 0) - shieldK) * Math.min(1, 9 * dt); snowK += ((wantSnow ? 1 : 0) - snowK) * Math.min(1, 5 * dt);
      if (dome) {
        dome.visible = ring.visible = shieldK > 0.02;
        dome.position.set(at.x, at.y + 0.75, at.z); ring.position.set(at.x, at.y + 0.08, at.z);
        dome.material.opacity = shieldK * (0.2 + 0.07 * Math.sin(clock * 6)); ring.material.opacity = shieldK * 0.75;
      }
      if (snow) {
        snow.visible = snowK > 0.02; snow.position.set(at.x, at.y, at.z); snow.material.opacity = 0.95 * snowK; snow.children[0].material.opacity = 0.45 * snowK;
        const v = snow.geometry.attributes.position; for (let i = 0; i < v.count; i++) { let y = v.getY(i) - 2.6 * dt; if (y < 0) y += 5; v.setY(i, y); } v.needsUpdate = true;
      }
      if (ball) {
        const b = ball; b.t += dt; const k = Math.min(1, b.t / BALL.roll), e = k * k * (3 - 2 * k) * 0.4 + k * 0.6;
        b.g.position.set(b.sx + (b.ex - b.sx) * e, b.y, b.sz + (b.ez - b.sz) * e);
        const ax = new THREE.Vector3(b.ez - b.sz, 0, -(b.ex - b.sx)).normalize(); b.g.quaternion.setFromAxisAngle(ax, (e * b.len) / BALL.radius);
        if (k < 1) { if (b.onPos) b.onPos(b.g.position.x, b.g.position.z); }
        else { const f = (b.t - BALL.roll) / BALL.fade; b.g.material.opacity = Math.max(0, 1 - f); b.g.scale.setScalar(1 + f * 0.35); if (f >= 1) dropBall(); }
      }
    },
    dispose() { dropBall(); for (const o of [dome, ring, snow]) if (o) scene.remove(o); own.forEach((x) => x.dispose()); own.length = 0; dome = ring = snow = null; },
  };
}
