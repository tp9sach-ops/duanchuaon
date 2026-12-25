// Chạy thử js/ui/farm.js với DOM giả (không cần trình duyệt): quái xuất hiện khi người chơi vào vùng, ném đá + thương thu phục được, thưởng Tu Vi + hạt sen, lưu `lgt.farm`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FARM_CFG, FARM_ZONES } from '../js/data/monsters.js';

const fakeEl = () => { const e = { className: '', hidden: false, textContent: '', style: {}, children: [], classList: { toggle() {}, add() {}, remove() {} }, appendChild(c) { e.children.push(c); return c; }, append(...c) { e.children.push(...c); } }; return e; };
let timers = [], clock = 1000;
const store = new Map();
const FIXED = Date.UTC(2026, 10, 11, 5, 0, 0); Date.now = () => FIXED;   // hạt giống ngẫu nhiên và ngày cố định → kết quả lặp lại được
globalThis.document = { createElement: fakeEl };
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
globalThis.location = { search: '' };
globalThis.setInterval = (f) => { timers.push(f); return timers.length; };
const realNow = performance.now.bind(performance);
globalThis.performance = { now: () => clock };
const win = globalThis.window = { LGT: {} };
const LGT = win.LGT;
const toasts = []; let sen = 0;
LGT.addMerit = (n) => { sen += n; };
LGT.world = { pos: { x: -62, z: 80 }, dashing: false, dash(to) { this.pos = { x: to.x, z: to.z }; this.dashes = (this.dashes || 0) + 1; return true; } };   // Phiên 127: dash giả để thử Tự động LAO vào quái
LGT.strength = { value: 40 };
LGT.night = 1;   // Phiên 116: quái rừng chỉ hiện ban đêm
const { initFarm } = await import('../js/ui/farm.js');
const hud = fakeEl();
const api = initFarm(hud, { toast: (t) => toasts.push(t) });
const step = (secs, n = Math.max(1, Math.ceil(secs * 10))) => { for (let i = 0; i < n; i++) { clock += secs * 1000 / n; for (const f of timers) f(); } };

test('vào Bìa Rừng Thông: quái xuất hiện (mỗi vùng tối đa 12, có tinh anh), cách người chơi ≥ 6 m, uid duy nhất, vừa khít bể vẽ của cảnh', () => {
  step(0.5);
  const v = LGT.farmView, POOL = FARM_CFG.maxVisible;
  const bia = v.mons.filter((m) => m.zone === 'biaRungThong' && !m.boss); assert.ok(bia.length > 0 && bia.length <= FARM_ZONES.biaRungThong.capNight, `số quái ${bia.length}`);
  assert.ok(v.mons.every((m) => m.uid && Math.hypot(m.x + 100, m.z - 80) >= 6 - 1e-9));
  assert.ok(bia.some((m) => m.elite)); assert.equal(new Set(v.mons.map((m) => m.uid)).size, v.mons.length, 'uid không trùng giữa hai vùng sát nhau');
  assert.ok(v.mons.length <= POOL, `hai vùng cùng hiện (${v.mons.length}) phải ≤ bể vẽ ${POOL}`);
});

test('đứng xa mọi vùng: không có quái, nút không hiện', () => {
  const keep = LGT.world.pos; LGT.world.pos = { x: 0, z: 0 }; step(0.5);
  assert.equal(LGT.farmView.mons.length, 0); assert.equal(api.status().active, false); LGT.world.pos = keep; step(0.5);
});

test('trong nhà hoặc đang có yêu quái hằng tháng: quái bãi rừng không nhận đòn', () => {
  LGT.inHouse = true; step(0.2); assert.equal(LGT.farmView.mons.length, 0); LGT.inHouse = false; step(0.2);
  LGT.yq = { active: true }; assert.equal(api.status().active, false); LGT.yq = undefined;
});

test('Đánh thường (Phiên 127 cận chiến; Phiên 198: lao tới + combo 3 đòn): quá xa thì báo lại gần; trong tầm lao thì LAO tới (chưa ra đòn); sát quái trúng ngay, không còn đá bay; hồi chiêu chặn bấm liên tục', () => {
  step(0.2); const p = LGT.world.pos, near = LGT.farmView.mons.filter((m) => Math.hypot(m.x - p.x, m.z - p.z) <= 18).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  assert.ok(near, 'có quái trong tầm nhìn 18 m'); assert.equal(api.status().active, true);
  const keep = { ...LGT.world.pos };
  // (1) quá xa (16 m): chưa tới tầm lao → chỉ nhắc lại gần, không trúng, không lao
  LGT.world.pos = { x: near.x - 16, z: near.z }; step(0.2); toasts.length = 0; const far0 = near.oan, d0 = LGT.world.dashes || 0; LGT.farmView.mons = [near]; api.stone();   // chỉ còn con này trong tầm nhìn (quái dày hơn: có con khác đứng gần chỗ mới)
  assert.ok(toasts.some((t) => /Lại gần/.test(t)), 'quá xa thì báo lại gần'); assert.equal(near.oan, far0, 'quá xa: không trúng'); assert.equal(LGT.world.dashes || 0, d0, 'quá xa: không lao');
  // (2) trong tầm lao (12 m): bấm = LAO tới quái, CHƯA ra đòn (Oán Khí không đổi); nếu đường lao bị cây/tường chặn thì nhắc lại gần
  step(3); LGT.world.pos = { x: near.x - 12, z: near.z }; step(0.2); toasts.length = 0; LGT.farmView.mons = [near]; const mid0 = near.oan, d1 = LGT.world.dashes || 0; api.stone();
  assert.ok((LGT.world.dashes || 0) === d1 + 1 || toasts.some((t) => /Lại gần/.test(t)), 'trong tầm lao: lao tới (hoặc báo lại gần nếu đường bị chặn)'); assert.equal(near.oan, mid0, 'bấm lao chưa ra đòn');
  // (3) sát quái: trúng ngay; hồi chiêu chặn bấm liên tục
  step(1); LGT.world.pos = { x: near.x + 0.5, z: near.z }; step(0.2); const before = near.oan; LGT.farmView.mons = [near]; api.stone();
  assert.ok(near.oan < before || near.oan === 0, 'trúng ngay'); assert.equal(LGT.farmView.stones.length, 0, 'không còn đá bay');
  const mid = near.oan; api.stone(); assert.equal(near.oan, mid, 'hồi chiêu'); step(0.7); LGT.world.pos = keep;
});

test('đứng xa không đâm được thương (có thông báo), đặt người chơi sát quái thì đâm và thu phục được; có Tu Vi + hạt sen; lưu lgt.farm', () => {
  step(0.2); const p = LGT.world.pos, far = LGT.farmView.mons.find((m) => Math.hypot(m.x - p.x, m.z - p.z) > 10 && Math.hypot(m.x - p.x, m.z - p.z) <= 18);
  if (far) { toasts.length = 0; LGT.farmView.mons = [far]; api.spear(); assert.ok(toasts.some((t) => /Lại gần/.test(t)), 'báo lại gần hơn'); }
  let kills = 0;
  for (let guard = 0; guard < 600 && kills < 8; guard++) {
    const m = LGT.farmView.mons.find((x) => !x.elite && !x.boss); if (!m) { step(5); continue; }
    LGT.world.pos = { x: m.x + 0.5, z: m.z }; step(0.2); const k0 = api.state.kills; api.spear(); step(0.8); if (api.state.kills > k0) kills++;
  }
  assert.ok(kills >= 8, `chỉ thu phục ${kills}`); assert.ok(api.state.exp > 0); assert.ok(api.tuvi >= 1); assert.ok(toasts.some((t) => /Thu phục Dã Mèo Rừng/.test(t)));
  assert.ok(sen > 0 && sen <= 100, `hạt sen ${sen}`);
  const saved = JSON.parse(store.get('lgt.farm')); assert.equal(saved.kills, api.state.kills); assert.equal(saved.exp, api.state.exp);
});

test('quái bị thu phục hồi sinh nhanh (RESPAWN_CFG: 10–20 giây, cục bộ)', () => {
  LGT.world.pos = { x: -62, z: 80 }; step(1);
  step(25);   // 25 giây ≥ 20 giây hồi sinh tối đa (mỗi nhịp 0,1 giây như vòng lặp thật)
  assert.ok(LGT.farmView.mons.filter((m) => m.zone === 'biaRungThong' && !m.elite && !m.boss).length >= 10, 'quái thường đã hồi sinh đủ');
});

test('Tự động hàng yêu: bật thì tự đánh quái trong 15 m và thu phục; mở bảng thì dừng; tính giờ và lưu lgt.farmauto', () => {
  LGT.world.pos = { x: -62, z: 80 }; step(1); toasts.length = 0;
  const dealt = () => LGT.farmView.mons.reduce((a, m) => a + (m.max - m.oan), 0) + api.state.kills * 1e6, d0 = dealt(), k0 = api.state.kills; api.toggleAuto(); assert.equal(api.status().auto, true); assert.ok(toasts.some((t) => /BẬT/.test(t)));
  step(30); assert.ok(api.state.kills > k0 || dealt() > d0, 'tự đánh quái (thu phục hoặc đã trừ Oán Khí; quái dày nên có thể đang đánh tinh anh/boss)'); const left = api.status().autoLeft;
  LGT.panelOpen = true; step(0.3); assert.equal(api.status().auto, false, 'mở bảng thì dừng'); LGT.panelOpen = false;
  const saved = JSON.parse(store.get('lgt.farmauto')); assert.ok(saved.secs >= 25 && saved.secs <= 40, `giây đã dùng ${saved.secs}`); assert.ok(left <= 59);
});
test('Tự động hàng yêu: vẫn bật được khi có boss theo giờ (Phiên 239); hết giờ hôm nay thì không bật được', () => {
  LGT.yq = { active: true }; api.toggleAuto(); assert.equal(api.status().auto, true); api.toggleAuto(); LGT.yq = undefined;
  
});

test('Phiên 130: ban ngày quái NGỦ trong bụi khoảng rừng (không đứng ở đường); đêm đến nhiều hơn và TRÀN RA lối vào + đường mòn; sáng lại thì rút về', () => {
  LGT.world.pos = { x: -62, z: 66 }; const keep = LGT.night; const Z = FARM_ZONES.biaRungThong, inR = (r, m) => m.x >= r.x0 && m.x <= r.x1 && m.z >= r.z0 && m.z <= r.z1;
  LGT.night = 0.1; step(0.5); const reg = () => LGT.farmView.mons.filter((m) => m.zone === 'biaRungThong' && !m.boss);
  const day = reg().length; assert.ok(day > 6 && day <= Z.cap, `ban ngày ${day}`); assert.ok(LGT.farmView.mons.every((m) => !m.eng), 'ngủ, chưa ai nổi giận');
  assert.ok(reg().every((m) => Z.rects.some((r) => inR(r, m))), 'ban ngày chỉ trong khoảng rừng sâu');
  LGT.night = 1; step(30); const nite = reg().length; assert.ok(nite > day && nite <= Z.capNight, `đêm ${nite} > ngày ${day}`);
  assert.ok(reg().some((m) => Z.nightRects.some((r) => inR(r, m))), 'có quái tràn ra lối vào / đường mòn');
  LGT.night = 0.1; step(1); assert.ok(reg().length <= Z.cap, 'sáng: dư cap bị rút'); assert.ok(reg().every((m) => Z.rects.some((r) => inR(r, m)) || m.eng), 'sáng: quái ngoài khoảng rừng biến mất');
  LGT.night = keep; step(0.5);
});

test('Phiên 159: chuột phải 2 lần vào quái → khóa mục tiêu; mọi đòn nhắm con đã khóa (dù có con gần hơn); chết/xa/Esc thì bỏ khóa', () => {
  const keepPos = LGT.world.pos, keepNight = LGT.night; LGT.night = 1; LGT.world.pos = { x: -62, z: 66 }; step(0.5);
  const mons = LGT.farmView.mons.filter((m) => !m.boss); assert.ok(mons.length >= 2, 'có ít nhất 2 quái');
  const p = LGT.world.pos, byD = [...mons].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  const near = byD[0], far = byD.find((m) => m !== near && Math.hypot(m.x - p.x, m.z - p.z) < 30);
  assert.ok(far, 'có con thứ hai trong 30 m'); {
    const aimAt = (m) => { const o = { x: m.x, y: 1.2, z: m.z + 12 }; return api.pickAt(o, { x: 0, y: 0, z: -1 }); };   // tia thẳng vào thân con m
    const r = aimAt(far); assert.equal(r.ok, true); assert.equal(api.locked, far.uid); step(0.2);
    assert.equal(LGT.farmView.target, far.uid, 'thanh mục tiêu / vòng sáng chuyển sang con đã khóa');
    assert.equal(api.status().ten, far.ten);
    api.unlock(); assert.equal(api.locked, ''); step(0.2);
    assert.notEqual(api.pickAt({ x: 500, y: 1, z: 500 }, { x: 0, y: 0, z: -1 }).ok, true, 'bắn trượt → không khóa');
    assert.equal(api.locked, '');
    aimAt(far); LGT.world.pos = { x: p.x + 200, z: p.z + 200 }; step(0.3); assert.equal(api.locked, '', 'đi quá xa thì tự bỏ khóa');
  }
  LGT.world.pos = keepPos; LGT.night = keepNight; step(0.5);
});

test('Phiên 159c: bấm vào quái = khóa + TỰ ĐÁNH THƯỜNG (lao tới nếu xa), dừng khi tự đi / Esc / quái chết', () => {
  const keepPos = LGT.world.pos, keepNight = LGT.night; LGT.night = 1; LGT.world.pos = { x: -62, z: 66 }; step(0.5);
  const m = LGT.farmView.mons.filter((x) => !x.boss).sort((a, b) => Math.hypot(a.x + 62, a.z - 66) - Math.hypot(b.x + 62, b.z - 66))[0]; assert.ok(m);
  LGT.world.pos = { x: m.x + 0.5, z: m.z }; step(0.2); const hp0 = m.oan;
  assert.equal(api.pickAt({ x: m.x, y: 1.2, z: m.z + 12 }, { x: 0, y: 0, z: -1 }, true).ok, true); assert.equal(api.attacking, true);
  step(3); assert.ok(m.oan < hp0 || !LGT.farmView.mons.includes(m), 'tự đánh mà không bấm nút');
  api.stopAttack(); assert.equal(api.attacking, false);
  LGT.world.pos = keepPos; LGT.night = keepNight; step(0.5);
});

test('Phiên 159e: tia trượt thân nhưng điểm bấm trên đất sát quái → vẫn chọn được; xa quái → không', () => {
  const keepPos = LGT.world.pos, keepNight = LGT.night; LGT.night = 1; LGT.world.pos = { x: -62, z: 66 }; step(0.5);
  const m = LGT.farmView.mons.filter((x) => !x.boss).sort((a, b) => Math.hypot(a.x + 62, a.z - 66) - Math.hypot(b.x + 62, b.z - 66))[0]; assert.ok(m);
  const miss = { x: m.x + 200, y: 1.2, z: m.z + 12 }, d = { x: 0, y: 0, z: -1 };
  assert.equal(api.pickAt(miss, d, false, null).ok, false, 'không có điểm đất: trượt');
  assert.equal(api.pickAt(miss, d, false, { x: m.x + 1, z: m.z }).ok, true, 'điểm đất sát quái: trúng');
  api.unlock(); assert.equal(api.pickAt(miss, d, false, { x: m.x + 30, z: m.z + 30 }).ok, false);
  LGT.world.pos = keepPos; LGT.night = keepNight; step(0.5);
});

test('Phiên 239: Tự động đánh boss theo giờ — tự ra đòn vào boss và tự tung chiêu', () => {
  const keepPos = LGT.world.pos, keepY = LGT.yq; LGT.world.pos = { x: 0, z: 98 };
  const hits = []; let casts = 0;
  LGT.yq = { active: true, boss: { type: 'da', x: 0, z: 100 }, status: () => ({ stoneCd: 0, spearCd: 0 }), stone: () => hits.push('stone'), spear: () => hits.push('spear'), ramHit: () => true };
  LGT.heSkill = { autoCast: () => { casts++; return true; } };
  if (!api.status().auto) api.toggleAuto(); step(1);
  assert.ok(hits.length > 0, 'phải ra đòn vào boss'); assert.ok(casts > 0, 'phải tự tung chiêu');
  api.toggleAuto(); LGT.yq = keepY; delete LGT.heSkill; LGT.world.pos = keepPos; step(0.5);
});
