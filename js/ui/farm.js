// Quái cố định ở bãi rừng (Phiên 107, G1.6a): sinh/hồi sinh CỤC BỘ, đánh bằng Ném đá + Thương (hai nút có sẵn ở cụm nút góc phải-dưới), thu phục → Tu Vi + hạt sen (công đức).
// Logic: js/world/spawn.js, js/world/farm.js (có test). Hình 3D: js/scene/farm.js đọc LGT.farmView. Đặt LGT.farm = { status(), stone(), spear(), get tuvi, get state }.
// Nút Ném đá / Thương dùng lại ACT.da / ACT.thuong của js/ui/dock.js: js/ui/yeuquai.js chuyển sang LGT.farm khi KHÔNG có yêu quái hằng tháng.
// Quái không đánh trả (bãi rừng an toàn để luyện); đòn dùng stoneDamage/spearDamage theo sức mạnh như khi đánh yêu quái. Chưa có Hệ người chơi nên chưa tính khắc/sinh (G2).
// Phiên 163: Tu Vi quyết định CẤP CHIÊU (js/ui/heSkill.js: cấp chiêu = Tu Vi ÷ 10, tối đa 10) nên thông báo lên cấp nhắc điều đó. Trà sữa xoài hoàng kim (Tách Hoa, js/ui/items.js) gọi LGT.farm.addAutoMinutes(30) để cộng thêm thời gian Tự động hàng yêu hôm nay.
// Phiên 198 (mục 2, đợt C): ĐÁNH THƯỜNG = LAO TỚI + COMBO 3 ĐÒN. Bấm khi quái còn xa tầm đâm nhưng trong tầm lao (basicCombo.BASIC.dashRange) → nhân vật lao tới sát quái (chưa ra đòn); bấm tiếp → đòn 1, 2, 3 (3 động tác khác nhau, js/world/combo.js CHAIN);
//   đòn 3 (xoay 360°) mạnh hơn và có SÁT THƯƠNG LAN lên mọi quái quanh người chơi; quái nào dính đòn thì Oán Khí giảm → js/ui/farmCombat.js cho quái đó nổi giận đánh trả. Không có quái vẫn vung được (không sát thương ai).
//   Chiêu ĐỊNH HƯỚNG lướt tay: LGT.farm.skillHitDir(heSo, ry, hinh) chỉ đánh quái nằm trong vùng báo theo hướng lướt (js/world/aimSwipe.js); lướt trúng chỗ trống thì không gây sát thương.
import { MONSTERS, FARM_ZONES, FARM_CFG } from '../data/monsters.js';
import { createSpawner, tickSpawner, rollDrops, hitMonster, nearestMonster, setNight, isNight, rectsOf, ZONE_IDS } from '../world/spawn.js';
import { pickMonster, LOCK_RANGE } from '../world/mouseTarget.js';   // Phiên 159: chuột phải 2 lần vào quái = khóa mục tiêu
import { loadFarm, settleKill, settleBoss, senLeft, tuViOf, killXp } from '../world/farm.js';
import { quaThuPhuc } from '../world/senThuong.js';   // Phiên 221: mỗi con thu phục = 1 hạt sen cố định
import { YQ, STONE, SPEAR, stoneDamage, spearDamage, rngSeed } from '../world/yeuquai.js';
import { mapAvailable } from '../world/minimap.js';
import { loadAuto, autoLeft, addAutoTime, addAutoBonus, nextAction, rushTarget } from '../world/autoHunt.js';
import { blocked } from '../world/layout.js';
import { bgTick } from '../bgTick.js';
import { skillDamage } from '../world/heQuest.js';
import { kHeOf } from '../world/elements.js';
import { planTap, stepMul, splashTargets, BASIC } from '../world/basicCombo.js';   // Phiên 198: lao tới + combo 3 đòn + sát thương lan
import { nextKind, CHAIN, comboEnd } from '../world/combo.js';   // Phiên 198: chuỗi động tác dùng chung với hoạt ảnh nhân vật
import { pickInDir, pickAllInDir, pickAllAround, hinhOf } from '../world/aimSwipe.js';   // Phiên 198: chiêu định hướng chỉ trúng quái trong vùng báo

const KEY = 'lgt.farm', AKEY = 'lgt.farmauto';
const HE_TEN = { kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ' };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const rectDist = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
const zoneDist = (id, p, night = false) => Math.min(...rectsOf(FARM_ZONES[id], night).map((r) => rectDist(r, p.x, p.z)));
const SIGHT = 18;   // m: tầm nhìn để chọn mục tiêu + hiện thanh Oán Khí (Phiên 127: đòn đánh thường giờ cận chiến nên không dùng STONE.range nữa)
const bodyOf = (m) => (m.boss ? 1.8 : m.elite ? 1.1 : 0.55);   // bán kính thân (m) để tính tầm Thương

/** hud: phần tử HUD. opts: { toast }. */
export function initFarm(hud, { toast = () => {} } = {}) {
  const LGT = window.LGT || (window.LGT = {});
  let farm = loadFarm(null, Date.now()); try { farm = loadFarm(localStorage.getItem(KEY), Date.now()); } catch (_) { /* riêng tư */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(farm)); } catch (_) { /* bỏ qua */ } };
  const rng = rngSeed((Date.now() ^ 0x2545f491) >>> 0), view = LGT.farmView = LGT.farmView || { mons: [], target: '', stones: [] };
  const allMons = () => (view.ghosts && view.ghosts.length ? view.mons.concat(view.ghosts) : view.mons);   // Phiên 222: quái thật + bóng quái của người khác (máu dùng chung)
  const spawners = {}, away = {};   // id vùng → bộ sinh quái / số giây người chơi đã rời xa (để quái hồi sinh bù khi quay lại)
  let auto = loadAuto(null, Date.now()); try { auto = loadAuto(localStorage.getItem(AKEY), Date.now()); } catch (_) { /* riêng tư */ }
  const saveAuto = () => { try { localStorage.setItem(AKEY, JSON.stringify(auto)); } catch (_) { /* bỏ qua */ } };
  let running = false, autoSaved = 0;
  let cdStone = 0, cdSpear = 0, lastT = performance.now(), capToast = '', capExp = '', hudUntil = 0;

  const box = el('div', 'fm-hud'); box.hidden = true;
  const nm = el('b', 'fm-name'), bar = el('i', 'fm-bar'), fill = el('i'), sub = el('div', 'fm-sub'), tvEl = el('span'), senEl = el('span');
  bar.appendChild(fill); sub.append(tvEl, senEl); box.append(nm, bar, sub); hud.appendChild(box);

  const pos = () => (LGT.world && LGT.world.pos) || null;
  let pbSp = null;   // Phiên 237: bộ sinh quái của PHÓ BẢN đang chạy (js/ui/dungeonRun.js đặt qua setDungeon); null = chơi bãi rừng như cũ
  const inPb = () => !!(pbSp && LGT.dungeonZones && LGT.dungeonZones.inside);
  const here = () => !!LGT.world && !LGT.inHouse && (inPb() || mapAvailable(LGT.zones)) && !(LGT.swim && LGT.swim.active);
  const bossOn = () => !inPb() && !!(LGT.yq && LGT.yq.active);   // Phiên 237: yêu quái hằng tháng xuất hiện ở hub không được làm mất quái đang đánh trong phó bản
  const str = () => (LGT.strength ? LGT.strength.value : 6);
  const all = () => ZONE_IDS.filter((id) => spawners[id]).flatMap((id) => spawners[id].mons);
  const spOf = (m) => (m.zone === 'pb' ? pbSp : spawners[m.zone]);
  const gap = (m, p) => Math.hypot(m.x - p.x, m.z - p.z);
  let lockUid = '';   // Phiên 159: quái người chơi đã khóa bằng chuột phải 2 lần (rỗng = tự chọn quái gần nhất như cũ)
  const target = () => {
    const p = pos(); if (!p || !here() || bossOn()) return null;
    if (lockUid) { const L = allMons().find((m) => m.uid === lockUid); if (L && gap(L, p) <= LOCK_RANGE) return L; lockUid = ''; }   // quái đã chết / biến mất / ở quá xa → bỏ khóa
    let best = null, bd = SIGHT + 1; for (const m of allMons()) { const d = gap(m, p); if (d <= bd) { bd = d; best = m; } } return best;
  };
  /** Chọn (khóa) quái dưới tia chuột {origin, dir}. Trả { ok, ten, uid } | { ok:false, reason }. Mọi đòn (đánh thường, Thương, chiêu) nhắm vào quái đã khóa. */
  let attackOn = false;   // Phiên 159c: bấm chuột vào quái → khóa + TỰ ĐÁNH THƯỜNG (lao tới nếu xa) cho tới khi quái chết / Esc / người chơi tự đi
  function pickAt(origin, dir, attack = false, ground = null) {
    const p = pos(); if (!p || !here() || bossOn()) return { ok: false, reason: 'khong-quai' };
    const near = allMons().filter((x) => gap(x, p) <= LOCK_RANGE); let m = pickMonster(origin, dir, near);
    if (!m && ground && Number.isFinite(+ground.x) && Number.isFinite(+ground.z)) {   // Phiên 159e: tia trượt thân thì lấy điểm bấm trên ĐẤT — con nào nằm sát đó (trong thân + 1,3 m) cũng được
      let bd = Infinity; for (const x of near) { const d = Math.hypot(x.x - ground.x, x.z - ground.z); if (d <= bodyOf(x) + 1.3 && d < bd) { bd = d; m = x; } }
    }
    if (!m) return { ok: false, reason: 'khong-trung' };
    lockUid = m.uid; attackOn = !!attack; toast(attack ? `Đánh ${m.ten}! (Esc hoặc tự đi để dừng)` : `Đã chọn mục tiêu: ${m.ten}`, 1400); return { ok: true, ten: m.ten, uid: m.uid };
  }
  const unlock = () => { const was = !!lockUid; lockUid = ''; attackOn = false; return was; };
  const stopAttack = () => { const was = attackOn; attackOn = false; return was; };
  function attackStep() {
    if (!attackOn) return; const p = pos(), t = lockUid && allMons().find((m) => m.uid === lockUid);
    if (!t || !p || !here() || bossOn() || LGT.panelOpen || LGT.heldBy || (LGT.world && LGT.world.mode && LGT.world.mode !== 'free')) { attackOn = false; return; }
    if (gap(t, p) - bodyOf(t) <= SPEAR.range) stone(); else rush(t);
  }
  if (typeof addEventListener === 'function') addEventListener('keydown', (e) => { if (e.code === 'Escape' && lockUid && !LGT.panelOpen) unlock();
    else if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !LGT.panelOpen && !document.body.classList.contains('edit-mode') && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') && !(e.target && e.target.isContentEditable)) { spear(); } });   // R = Thương   // Esc bỏ khóa mục tiêu (khi không có bảng nào đang mở)

  function reward(r) {
    const mon = r.mon, now = Date.now(), s = settleKill(farm, MONSTERS[mon.type], quaThuPhuc(), now); farm = s.farm; save();   // Phiên 221: quà sen cố định 1 hạt (không dùng r.drops ngẫu nhiên nữa); trần ngày vẫn áp dụng
    if (s.senGain > 0 && LGT.addMerit) LGT.addMerit(s.senGain);
    const xp = killXp(mon);   // Phiên 138: MỖI lần thu phục quái đều cộng kinh nghiệm cấp độ (thanh "Cấp"), kể cả khi đã hết trần Tu Vi trong ngày (trần ngày chỉ áp cho Tu Vi và hạt sen)
    const xpGot = mon.pbXp > 1 ? Math.round(xp * mon.pbXp) : xp;   // Phiên 237: quái phó bản to hơn → nhiều kinh nghiệm hơn
    const bits = [`Thu phục ${mon.ten}!`]; if (xpGot > 0) bits.push(`+${xpGot} kinh nghiệm`); if (s.senGain > 0) bits.push(`+${s.senGain} hạt sen`); if (s.expGain > 0) bits.push(`+${s.expGain} Tu Vi`);
    if (xpGot > 0 && LGT.addXp) LGT.addXp(xpGot);
    toast(bits.join(' '), 2600); if (LGT.sfx) LGT.sfx.play('quai-ha');
    if (s.leveledUp) setTimeout(() => toast(`Tu Vi lên cấp ${s.tuvi}! Công, Thủ và cấp chiêu thức của bạn tăng.`, 4200), 1200);   // Phiên 163: Tu Vi → cấp chiêu (heSkill.js)
    if (s.expCapped && capExp !== farm.cnt.day) { capExp = farm.cnt.day; setTimeout(() => toast('Hôm nay bạn đã nhận đủ Tu Vi từ hàng yêu. Vẫn nhận hạt sen theo trần riêng — mai quay lại nhận tiếp!', 5200), 2200); }
    if (s.senCapped && capToast !== farm.sen.day) { capToast = farm.sen.day; setTimeout(() => toast('Hôm nay bạn đã nhận đủ hạt sen từ hàng yêu. Vẫn được Tu Vi — mai quay lại nhận tiếp!', 5200), 2800); }
  }
  // Thu phục yêu quái hằng tháng (js/ui/yeuquai.js gọi khi đóng góp đủ): cộng Tu Vi nguồn 'boss', trần theo ngày.
  function grantBoss() {
    const s = settleBoss(farm, Date.now()); farm = s.farm; save();
    if (s.expGain > 0) { toast(`+${s.expGain} Tu Vi từ thu phục yêu quái.`, 3000); if (s.leveledUp) setTimeout(() => toast(`Tu Vi lên cấp ${s.tuvi}! Công, Thủ và cấp chiêu thức của bạn tăng.`, 4200), 1200); }
    else if (s.expCapped) toast('Hôm nay bạn đã nhận đủ Tu Vi từ thu phục yêu quái. Mai quay lại nhận tiếp!', 3600);
    return s;
  }
  const buffMul = () => { try { const m = LGT.buffMul ? +LGT.buffMul() : 1; return m > 1 && m < 10 ? m : 1; } catch (_) { return 1; } };   // Phiên 184: hiệu lực chiêu hỗ trợ (Cuồng Long Phẫn Nộ +40%) — js/ui/heSkill.js
  /** o (Phiên 213, mục 1): { id (chiêu), i (thứ tự quái trong cùng lần chiêu), nho (đòn nhỏ: đánh thường) } — chỉ để tư thế/tiếng/hiệu ứng trúng đòn. */
  function hit(uid, dmg, o = {}) {
    const m = allMons().find((x) => x.uid === uid); if (m && m.ghost) return hitGhost(m, dmg, o);   // Phiên 222: bóng quái của người khác → báo chủ quái trừ máu thật
    const sp = m && spOf(m); if (!m || !sp) return;
    const r = hitMonster(sp, m.id, dmg, 'ban', rng); m.flash = 0.35; hudUntil = performance.now() + 2500;
    try { const p = pos(); LGT.hitReact && LGT.hitReact.onHit(m, { dmg, id: o.id, i: o.i, nho: o.nho, dead: !!r.dead, ax: p && p.x, az: p && p.z }); } catch (_) { /* hiệu ứng hỏng thì thôi, sát thương vẫn tính */ }
    if (r.dead) { view.mons = view.mons.filter((x) => x.uid !== uid); reward(r); if (m.zone === 'pb') pbKilled(); }
  }
  const pbKilled = () => { try { if (LGT.dungeonRun) LGT.dungeonRun.onKill(); } catch (e) { console.warn('[Diệu Giang Tự] Phó bản lỗi:', e && e.message); } };   // đếm quái của lượt
  /** Phiên 222: MÌNH đánh trúng bóng quái (quái người khác đang đánh) → hiệu ứng ngay tại máy mình + báo chủ quái trừ máu THẬT (combatLink.sendDamage). Phần thưởng chỉ khi mình là người đòn cuối (chủ quái báo 'k'). */
  function hitGhost(g, dmg, o = {}) {
    const d = Math.max(1, Math.floor(+dmg || 0)); g.flash = 0.35; hudUntil = performance.now() + 2500;
    try { if (LGT.combatLink && LGT.combatLink.sendDamage) LGT.combatLink.sendDamage(g, d); } catch (_) { /* mạng hỏng thì thôi */ }
    try { const p = pos(); LGT.hitReact && LGT.hitReact.onHit(g, { dmg: d, id: o.id, i: o.i, nho: o.nho, dead: false, ax: p && p.x, az: p && p.z }); } catch (_) { /* hiệu ứng hỏng thì thôi */ }
  }
  /** Phiên 222: chủ quái nhận đòn của người khác (by = mã 6 chữ) → trừ máu thật. Trả { dead, type } (dead: người đó đánh đòn cuối → họ nhận thưởng, mình KHÔNG). */
  function remoteHit(uid, dmg, by, ax, az) {
    const m = view.mons.find((x) => x.uid === uid), sp = m && spOf(m); if (!m || !sp) return null;
    const d = Math.max(1, Math.min(Math.floor(+dmg || 0), Math.ceil(m.oan)));   // chặn sát thương gian lận / quá lớn
    const type = m.type, r = hitMonster(sp, m.id, d, 'khac', rng); m.flash = 0.35;
    try { LGT.hitReact && LGT.hitReact.onHit(m, { dmg: d, dead: !!r.dead, by, ax, az }); } catch (_) { /* bỏ qua */ }
    if (r.dead) { view.mons = view.mons.filter((x) => x.uid !== uid); if (m.zone === 'pb') pbKilled(); }   // chiêu rồng / tuyết / người khác đánh đòn cuối vẫn tính cho lượt
    return { dead: !!r.dead, type };
  }
  /** Phiên 222: MÌNH là người đòn cuối trên quái của người khác → nhận thưởng như tự thu phục. */
  function claimKill(type) {
    const T = MONSTERS[type]; if (!T) return;
    reward({ mon: { type, ten: T.ten, lv: T.lv, he: T.he, elite: !!T.elite, boss: !!T.boss }, drops: rollDrops(type, rng) });
  }
  function aim(needNear) {
    const t = target();
    if (!t) { toast('Chưa có quái nào gần. Quái nằm ngủ trong bụi cây các khoảng rừng sâu (cạnh đường mòn rừng thông, đường mòn thác, phía bắc Bảo Tháp); ban đêm chúng tràn ra đường. Đi vào bụi rồi đánh một con.', 2600); return null; }
    if (needNear && gap(t, pos()) - bodyOf(t) > SPEAR.range) { toast('Lại gần quái hơn mới đánh được.', 1800); return null; }
    return t;
  }
  // Phiên 198: chuỗi đánh thường 3 đòn. Dùng CHUNG hàm nextKind của combo.js (cùng quy tắc nối đòn với hoạt ảnh nhân vật) nên đòn trúng đang là đòn thứ mấy thì nhân vật đang múa đúng động tác đó.
  // Mọi lần ra đòn (đánh thường trúng / vung không khí / Thương) đều nối chuỗi vì hoạt ảnh (js/ui/combatPose.js → avatar.swing) cũng nối chung một chuỗi.
  let lastKind = '', lastHitAt = -1e9, dashLock = 0, farAt = -1e9;   // lastHitAt / dashLock / farAt: performance.now() (ms)
  const chainNext = (now) => { const k = nextKind(lastKind, (now - lastHitAt) / 1000 - comboEnd(lastKind)); return { kind: k, step: CHAIN.indexOf(k) + 1 }; };
  const advanceChain = (now) => { const ck = chainNext(now); lastKind = ck.kind; lastHitAt = now; return ck; };
  // Phiên 224: GẬY DẠY CHÓ — đòn đánh thường thứ 3 gây sát thương ×3 so với đòn thường (LGT.items.finisherMul; thay hệ số 1,5 mặc định của đòn 3); mỗi đòn nghe tiếng gỗ, đòn 3 thả SÓI KHÍ VÀNG (LGT.items.onHit).
  const stepMulFor = (step) => { let f = 1; try { f = LGT.items && LGT.items.finisherMul ? +LGT.items.finisherMul() || 1 : 1; } catch (_) { f = 1; } return step === BASIC.steps && f > 1 ? Math.max(stepMul(step), f) : stepMul(step); };
  const weaponFx = (step, target) => { try { if (LGT.items && LGT.items.onHit) LGT.items.onHit(step, target || null); } catch (_) { /* hiệu ứng hỏng thì thôi, không làm hỏng đòn đánh */ } };
  const woodOn = () => !!(LGT.items && LGT.items.weaponSfx);   // đang cầm Gậy dạy chó → tiếng gỗ thay tiếng ném đá
  // Phiên 190: KHÔNG có quái vẫn ĐÁNH THƯỜNG / THƯƠNG được — chỉ vung vào không khí (hoạt ảnh + tiếng, combatPose.js tự vung khi hồi chiêu tăng), KHÔNG gây sát thương ai.
  let airToast = -1e9;
  function airSwing(cdKind) {
    if (cdKind === 'stone') cdStone = STONE.cd; else cdSpear = SPEAR.cd;
    const ck = advanceChain(performance.now()); if (cdKind === 'stone') weaponFx(ck.step, null);   // Phiên 224: vung vào không khí đòn 3 vẫn có sói khí (không sát thương)
    if (LGT.sfx && !(cdKind === 'stone' && woodOn())) LGT.sfx.play(cdKind === 'stone' ? 'nem-da' : 'thuong');
    const now = performance.now(); if (now - airToast > 12000) { airToast = now; toast('Chưa có quái nào gần — đánh vào không khí, không gây sát thương ai.', 2600); }
  }
  /** Phiên 198: ĐÁNH THƯỜNG. Không quái → vung không khí; quái xa tầm đâm nhưng trong tầm lao → LAO tới (chưa ra đòn); trong tầm đâm → đòn 1/2/3 (đòn 3 mạnh hơn + lan); quá xa → nhắc lại gần. */
  function stone() {
    if (!here() || bossOn() || cdStone > 0) return;
    const W = LGT.world, now = performance.now(); if ((W && W.dashing) || now < dashLock) return;   // đang lao / vừa lao xong: chưa ra đòn ngay (chống bấm dồn)
    const t = target(), p = pos();
    const plan = planTap({ has: !!t, gap: t && p ? gap(t, p) : Infinity, body: t ? bodyOf(t) : 0, melee: STONE.range });
    const tooFar = () => { if (now - farAt > 2500) { farAt = now; toast('Lại gần quái hơn mới đánh được.', 1800); } };
    if (plan === 'air') { airSwing('stone'); return; }
    if (plan === 'far') { tooFar(); return; }
    if (plan === 'dash') { if (rush(t)) dashLock = now + BASIC.dashCd * 1000; else tooFar(); return; }
    const ck = advanceChain(now); cdStone = STONE.cd; if (LGT.sfx && !woodOn()) LGT.sfx.play('nem-da');
    const dmg = Math.max(1, Math.round(stoneDamage(str()) * buffMul() * stepMulFor(ck.step)));   // Phiên 224: Gậy dạy chó đòn 3 ×3;   // Phiên 127: Đánh thường = đòn cận chiến trúng ngay (không còn ném đá); Phiên 198: nhân theo đòn (đòn 3 ×1,5)
    const around = ck.step === BASIC.steps ? splashTargets(p, allMons(), BASIC.splashR, t.uid, bodyOf) : [];   // đòn 3 xoay 360°: mọi quái quanh người (trừ mục tiêu chính) dính sát thương lan
    hit(t.uid, dmg, { nho: ck.step < BASIC.steps });
    weaponFx(ck.step, t);   // Phiên 224: tiếng gỗ + sói khí đòn 3
    around.forEach((m, k) => hit(m.uid, Math.max(1, Math.round(dmg * BASIC.splashPct)), { i: k + 1 }));
  }
  function spear() {
    if (!here() || bossOn() || cdSpear > 0) return; const t0 = target(); if (!t0) { airSwing('spear'); return; } const t = aim(true); if (!t) return;
    cdSpear = SPEAR.cd; advanceChain(performance.now()); if (LGT.sfx) LGT.sfx.play('thuong'); hit(t.uid, Math.max(1, Math.round(spearDamage(str()) * buffMul())), { nho: true });
  }

  // Tự Động Hàng Yêu (Phiên 108; Phiên 127: tự LAO tới quái rồi Thương/Đánh thường, trong tầm autoRange). Dừng khi mở bảng, vào nhà, có yêu quái hằng tháng, hoặc hết thời gian hôm nay (60 phút + phần Trà sữa xoài hoàng kim đã uống).
  function stopAuto(msg) { if (!running) return; running = false; saveAuto(); if (msg) toast(msg, 3200); }
  function toggleAuto() {
    if (running) { stopAuto('Đã tắt tự động hàng yêu.'); if (LGT.sfx) LGT.sfx.play('tu-dong-tat'); return; }
    if (autoLeft(auto, Date.now()) <= 0) { toast('Hôm nay bạn đã dùng hết thời gian tự động hàng yêu. Mai dùng tiếp, hoặc uống Trà sữa xoài hoàng kim ở Tách Hoa để có thêm 30 phút!', 4200); return; }
    if (!here()) return;
    running = true; if (LGT.sfx) LGT.sfx.play('tu-dong-bat'); toast(`Tự động hàng yêu BẬT: nhân vật tự lao vào quái trong ${FARM_CFG.autoRange} m rồi múa côn đánh. Mở bảng sẽ tự dừng; chuyển sang tab khác thì nhân vật vẫn tiếp tục đánh.`, 4200);
  }
  /** Phiên 163: cộng `min` phút vào trần Tự động hàng yêu HÔM NAY (Trà sữa xoài hoàng kim). Trả số phút còn lại hôm nay. Nếu đang hết giờ thì bấm nút Tự động lại là chạy tiếp. */
  function addAutoMinutes(min) {
    const sec = Math.max(0, Math.floor((+min || 0) * 60)), now = Date.now();
    if (sec > 0) { auto = addAutoBonus(auto, sec, now); saveAuto(); }
    return Math.floor(autoLeft(auto, now) / 60);
  }
  // Phiên 239: boss theo giờ (yêu quái hằng tháng) — Tự động vẫn chạy, đánh bằng LGT.yq.
  const yqBoss = () => (bossOn() && LGT.yq.boss ? LGT.yq.boss : null);
  const yqBody = (b) => (YQ[b.type] ? YQ[b.type].body : 1.8);
  let skillAt = 0;
  const autoCast = () => { const n = performance.now(); if (n < skillAt || !LGT.heSkill || !LGT.heSkill.autoCast) return; if (LGT.heSkill.autoCast()) skillAt = n + 1200; };
  function autoBoss(b) {
    const s = LGT.yq.status ? LGT.yq.status() : {}, body = yqBody(b), d = gap(b, pos());
    if (d - body <= SPEAR.range + 3) autoCast();
    const act = nextAction({ gap: d, body, stoneReady: !(s.stoneCd > 0), spearReady: !(s.spearCd > 0), spearRange: SPEAR.range, range: 40 });
    if (act === 'spear') LGT.yq.spear(); else if (act === 'stone') LGT.yq.stone(); else if (act === 'rush') rushPoint(b, body);
  }
  function autoStep(dt) {
    if (LGT.panelOpen || LGT.heldBy || (LGT.world && LGT.world.mode && LGT.world.mode !== 'free')) return stopAuto('Tự động hàng yêu đã dừng.');
    const r = addAutoTime(auto, dt, Date.now()); auto = r.state; if (performance.now() - autoSaved > 5000) { autoSaved = performance.now(); saveAuto(); }
    if (r.out) return stopAuto('Hết thời gian tự động hàng yêu hôm nay. Mai dùng tiếp, hoặc uống Trà sữa xoài hoàng kim ở Tách Hoa nhé!');
    const yb = yqBoss(); if (yb) return autoBoss(yb);
    const p = pos(); let best = null, bd = Infinity; for (const m of allMons()) { const d = gap(m, p); if (d < bd) { bd = d; best = m; } }
    if (!best) return;
    if (bd <= FARM_CFG.autoRange && bd - bodyOf(best) <= SPEAR.range + 3) autoCast();
    const act = nextAction({ gap: bd, body: bodyOf(best), stoneReady: cdStone <= 0, spearReady: cdSpear <= 0, spearRange: SPEAR.range });
    if (act === 'spear') spear(); else if (act === 'stone') stone();
    else if (act === 'rush') rush(best);
  }
  // Phiên 127: Tự động LAO vào quái (trong autoRange) — đạp đất chạy nhanh tới sát tầm đâm, không xuyên cây/tường; tới nơi thì autoStep tự Thương/Đánh thường.
  // Phiên 198: trả true nếu đã lao (nút Đánh thường dùng chung hàm này khi quái xa tầm đâm nhưng trong tầm lao).
  function rush(m) { return rushPoint(m, bodyOf(m)); }
  /** Phiên 205: lao tới sát một điểm {x, z} có thân bán kính `body` (quái bãi rừng hoặc yêu quái hằng tháng — js/ui/yeuquai.js dùng chung). */
  function rushPoint(m, body) {
    const W = LGT.world; if (!W || !W.dash || W.dashing) return false;
    const to = rushTarget(pos(), m, { body, stand: 2.2, isBlocked: blocked }); if (!to) return false;
    const ok = W.dash(to, Math.max(0.25, Math.min(1.4, to.dist / 9)), { tilt: false }); if (ok && LGT.sfx) LGT.sfx.play('thiet-dau');
    return !!ok;
  }

  function tick() {
    const now = performance.now(), dt = Math.min(typeof document !== 'undefined' && document.hidden ? 1 : 0.25, (now - lastT) / 1000); lastT = now;   // Phiên 143: tab ẩn → nhịp có thể thưa, cho phép bước dài hơn để game không chậm lại
    cdStone = Math.max(0, cdStone - dt); cdSpear = Math.max(0, cdSpear - dt);
    const p = pos();
    if (!p || !here() || bossOn()) { if (view.mons.length) { view.mons = []; view.stones = []; view.target = ''; } box.hidden = true; if (!p || !here()) stopAuto('Tự động hàng yêu đã dừng.'); else if (running) autoStep(dt); return; }
    const mons = [];
    if (pbSp) {   // Phiên 237: trong phó bản chỉ có quái của lượt (không hồi sinh tự động, không sinh quái bãi rừng)
      for (const m of pbSp.mons) { m.uid = `pb:${m.id}`; m.flash = Math.max(0, (m.flash || 0) - dt); mons.push(m); }
    }
    const night = isNight(LGT.night);   // Phiên 130: ban ngày quái NGỦ trong bụi khoảng rừng; ban đêm nhiều hơn và TRÀN RA đường (spawn.js setNight)
    for (const id of pbSp ? [] : ZONE_IDS) {
      if (zoneDist(id, p, night) > FARM_CFG.nearMargin) { if (spawners[id]) away[id] = (away[id] || 0) + dt; continue; }
      if (!spawners[id]) spawners[id] = createSpawner(id, rng, { player: p, night });
      const sp = spawners[id];
      setNight(sp, night, rng, p);
      if (away[id] > 0) { for (let s = Math.min(away[id], 90); s > 0; s -= 5) tickSpawner(sp, Math.min(5, s), rng, p); away[id] = 0; }   // đi xa rồi quay lại: quái đã hồi sinh bù (tối đa 90 giây)
      tickSpawner(sp, dt, rng, p);
      for (const m of sp.mons) { m.zone = id; m.night = night; m.uid = `${id}:${m.id}`; m.flash = Math.max(0, (m.flash || 0) - dt); mons.push(m); }
    }
    if (mons.length > FARM_CFG.maxVisible) { mons.sort((a, b) => (b.boss ? 1e6 : 0) - (a.boss ? 1e6 : 0) || gap(a, p) - gap(b, p)); mons.length = FARM_CFG.maxVisible; }   // quá bể vẽ: giữ boss + quái gần nhất
    view.mons = mons;
    view.stones = view.stones.filter((s) => { s.t += dt; if (s.t < s.dur) return true; hit(s.uid, s.dmg); if (LGT.sfx) LGT.sfx.play('da-trung'); return false; });
    if (running) autoStep(dt); else attackStep();
    const t = target(); view.target = t ? t.uid : '';
    const show = !!t && !bossOn(); box.hidden = !show && now > hudUntil || bossOn();
    if (!box.hidden && t) {
      const pct = Math.max(0, Math.min(1, t.oan / Math.max(1, t.max)));
      nm.textContent = `${t.ten} · Cấp ${t.lv} · ${HE_TEN[t.he] || ''}${t.boss ? ' · Boss vùng' : t.elite ? ' · Tinh anh' : ''}`;
      fill.style.width = `${Math.round(pct * 100)}%`; box.classList.toggle('kim', t.he === 'kim'); box.classList.toggle('calm', pct <= 0.25);
      const tv = tuViOf(farm); tvEl.textContent = `Tu Vi ${tv.tuvi} · ${tv.need ? `${tv.into}/${tv.need}` : 'tối đa'}`;
      senEl.textContent = `Hạt sen hôm nay còn ${senLeft(farm, Date.now())}`;
    }
  }
  bgTick.on(tick);   // Phiên 143: nhịp từ Worker → chạy tiếp cả khi chuyển tab khác

  // Phiên 143: chiêu của phái (js/ui/heSkill.js) đánh quái gần nhất. skillReady() → { ok } | { ok:false, reason:'khong-quai'|'xa' }; skillHit(heSo) → { ok, dmg, ten }.
  function skillReady() {
    const b = yqBoss(); if (b) return gap(b, pos()) - yqBody(b) > SPEAR.range + 3 ? { ok: false, reason: 'xa' } : { ok: true, ten: YQ[b.type].ten };
    const t = target(); if (!t) return { ok: false, reason: 'khong-quai' }; if (gap(t, pos()) - bodyOf(t) > SPEAR.range + 3) return { ok: false, reason: 'xa' }; return { ok: true, ten: t.ten }; }
  function skillBoss(b, heSo) {
    const dmg = Math.max(1, Math.round(skillDamage(spearDamage(str()), heSo) * buffMul()));
    LGT.yq.ramHit(dmg); return { ok: true, dmg, ten: YQ[b.type].ten, n: 1, total: dmg };
  }
  const skillDmgOn = (m, heSo) => Math.max(1, Math.round(skillDamage(spearDamage(str()), heSo) * kHeOf(LGT.he, m.he) * buffMul()));
  /** Đánh TẤT CẢ quái trong `list` (đã chọn theo vùng chiêu): mỗi quái tính sát thương theo Hệ của nó. Trả { ok, dmg (quái đầu), ten, n (số quái trúng), total }. */
  function hitList(list, heSo, id) {
    if (!list || !list.length) return { ok: false, reason: 'khong-quai' };
    const first = list[0], out = { ok: true, dmg: skillDmgOn(first, heSo), ten: first.ten, n: list.length, total: 0 };
    list.forEach((m, i) => { const d = i === 0 ? out.dmg : skillDmgOn(m, heSo); out.total += d; hit(m.uid, d, { id, i }); });
    return out;
  }
  function skillHit(heSo, id) {   // Phiên 213: `id` = chiêu đang tung → trúng cả các quái khác nằm trong vùng của chiêu (tròn/đường/nón); thiếu id → chỉ quái đang nhắm như trước
    const b = yqBoss(); if (b) return skillReady().ok ? skillBoss(b, heSo) : { ok: false, reason: 'xa' };
    const t = target(); if (!t) return { ok: false, reason: 'khong-quai' };
    return hitList(pickAllAround(pos(), t, allMons(), id ? hinhOf(id) : null, bodyOf), heSo, id);
  }
  // Phiên 198: chiêu ĐỊNH HƯỚNG tung bằng lướt tay. Phiên 213: trúng TẤT CẢ quái nằm trong vùng báo (trước đây chỉ con gần nhất); không có quái trong hướng đó → { ok:false } (chiêu vẫn tung, không sát thương).
  function skillHitDir(heSo, ry, hinh, id) {
    const p = pos(), b = yqBoss();
    if (b && p && here()) return pickAllInDir(p, ry, [b], hinh, () => yqBody(b)).length ? skillBoss(b, heSo) : { ok: false, reason: 'khong-quai' };
    if (!p || !here() || bossOn()) return { ok: false, reason: 'khong-quai' };
    return hitList(pickAllInDir(p, ry, allMons(), hinh, bodyOf), heSo, id);
  }

  /** Phiên 237: vào / ra phó bản. sp = bộ sinh quái (js/world/dungeonRun.js) | null. */
  function setDungeon(sp) { pbSp = sp || null; lockUid = ''; attackOn = false; view.mons = []; view.stones = []; view.target = ''; }

  LGT.farm = {
    setDungeon,
    skillReady, skillHit, skillHitDir, pickAt, unlock, stopAttack, get attacking() { return attackOn; }, get locked() { return lockUid; }, get tuviInfo() { return tuViOf(farm); },
    stone, spear, toggleAuto, grantBoss, addAutoMinutes, remoteHit, claimKill,
    rushPoint, stepMulFor, chainStep: () => advanceChain(performance.now()).step,   // Phiên 205: yêu quái hằng tháng dùng chung lao tới + chuỗi 3 đòn
    get tuvi() { return tuViOf(farm).tuvi; }, get state() { return farm; },
    status() { const t = target(); return { active: !!t || running, ten: t ? t.ten : '', stoneCd: cdStone, spearCd: cdSpear, canAuto: true, auto: running, autoLeft: Math.floor(autoLeft(auto, Date.now()) / 60) }; },
  };
  return LGT.farm;
}
