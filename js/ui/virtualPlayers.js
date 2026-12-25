// Người chơi ảo — Phiên 235, BƯỚC 1 (phần dựng trong cảnh + lệnh). Logic thuần ở js/world/virtualPlayers.js (có test).
// Lệnh "/nguoichoiao": mỗi lần gõ thêm đúng 1 người ảo (tên ngẫu nhiên tự nhiên, dáng + áo ngẫu nhiên) đi dạo trong sân, thỉnh thoảng nói một câu.
// Tin bắt đầu bằng "/" KHÔNG BAO GIỜ gửi lên mạng: khung chat (js/ui/chat.js) gọi LGT.virtual.command() và chỉ hiện kết quả cho người gõ.
// Bước 1: người ảo CHỈ hiện ở máy người gõ lệnh; đồng bộ cho mọi người online thấy là bước 2 (xem docs/PHIEN235_NGUOICHOIAO.md).
import { createAvatar } from '../world/avatar.js';
import { createVirtual, createWanderer, parseSlash, VP_CFG, statsFrom, nextTask, killOne, finishQuest, spar, replyTo, note, intentOf, busy, taskLine, addressed, stepTo, defaultRoster, tenGoi } from '../world/virtualPlayers.js';
import { FARM_ZONES, MONSTERS } from '../data/monsters.js';
import { solidAt, groundY, POND, HUB } from '../world/layout.js';

const blocked = (x, z) => solidAt(x, z, 0.5) || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.5;

export function initVirtual() {
  const LGT = window.LGT, W = LGT && LGT.world;
  if (!W || !W.avatar || !W.avatar.group.parent) return null;       // không có chế độ đi bộ (fallback không WebGL): bỏ qua
  const scene = W.avatar.group.parent, vp = createVirtual({ blocked }), views = new Map();   // id → avatar
  const used = () => { const s = new Set(); try { const n = LGT.room && LGT.room.name && LGT.room.name(); if (n) s.add(n); for (const p of (LGT.room && LGT.room.players()) || []) s.add(p.n); } catch (_) { /* bỏ qua */ } return s; };   // tên người thật đang thấy: người ảo không đặt trùng

  // Phiên 239: việc đang làm, trò chuyện, lưu lịch sử (lgt.vp)
  const SKEY = 'lgt.vp';
  const zone = FARM_ZONES.biaRungThong, rc = zone.rects[0], mon = MONSTERS[zone.normal[0]].ten;
  const PLACE = { farm: { x: (rc.x0 + rc.x1) / 2, z: (rc.z0 + rc.z1) / 2, r: 9 }, quest: { x: 0, z: 46, r: 5 }, dao: VP_CFG.home };
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(vp.list.map(({ name, color, hair, lv, xp, kills, quests, wins, losses, log }) => ({ name, color, hair, lv, xp, kills, quests, wins, losses, log })))); } catch (_) { /* bỏ qua */ } };
  const say = (p, text) => { const av = views.get(p.id); if (av) av.say(text); document.dispatchEvent(new CustomEvent('lgt:chat', { detail: { name: p.name, text } })); };
  const me = () => (LGT.world && LGT.world.pos) || null;
  const myName = () => { try { return (LGT.room && LGT.room.name && LGT.room.name()) || ''; } catch (_) { return ''; } };
  function begin(p, task) {
    p.task = task || nextTask(); p.hitIn = 2; p.round = 0; p.stuck = 0;
    const from = p.brain.state;
    if (p.task.kind === 'follow' || p.task.kind === 'spar') return;   // đi bằng stepTo, giữ nguyên chỗ đang đứng
    const h = PLACE[p.task.kind], x = h.x + (Math.random() - 0.5) * h.r, z = h.z + (Math.random() - 0.5) * h.r;
    if (Math.hypot(from.x - x, from.z - z) > 15) { from.x = x; from.z = z; }   // xa: tới thẳng nơi làm việc (không kẹt tường / cây)
    p.brain = createWanderer({ x: from.x, z: from.z, home: h, blocked });
  }
  // Quái đang hiện gần người ảo (người ảo chỉ đứng múa cạnh, KHÔNG trừ máu quái của người chơi).
  const monNear = (S) => { let best = null, bd = 20; for (const m of (LGT.farmView && LGT.farmView.mons) || []) { const d = Math.hypot(m.x - S.x, m.z - S.z); if (d < bd) { bd = d; best = m; } } return best; };
  const face = (S, t) => { S.ry = Math.atan2(t.x - S.x, t.z - S.z); };
  /** Đi tới gần điểm t; xa quá hoặc kẹt lâu thì tới thẳng. */
  function approach(p, t, dt, stopAt) {
    const S = p.brain.state, d = Math.hypot(t.x - S.x, t.z - S.z);
    if (d > 40 || p.stuck > 2) { S.x = t.x + stopAt; S.z = t.z; p.stuck = 0; }
    const r = stepTo(S, t.x, t.z, dt, 4.2, blocked, stopAt);
    p.stuck = r.state === 'idle' && d > stopAt + 0.5 ? p.stuck + dt : 0;
    if (r.state === 'idle') face(S, t);
    return r;
  }
  function endSpar(p) {
    let lv = 1; try { lv = LGT.capHieuDung ? LGT.capHieuDung() : 1; } catch (_) { /* bỏ qua */ }
    const won = spar(p, lv); save();
    say(p, won ? 'Mình thắng rồi nha 😆 đấu lại không?' : 'Bạn mạnh quá, mình thua rồi');
    begin(p);
  }
  /** Một nhịp làm việc của người ảo → { state, speed }. */
  function work(p, dt) {
    const S = p.brain.state, t = p.task; t.secs -= dt; p.hitIn -= dt;
    const swing = () => { const av = views.get(p.id); if (av) av.swing(); };
    let r;
    if (t.kind === 'follow' || t.kind === 'spar') {
      const m = me(); if (!m) { begin(p); return { state: 'idle', speed: 0 }; }
      r = approach(p, m, dt, t.kind === 'spar' ? 1.6 : 2.4);
      if (t.kind === 'spar') {
        if (Math.hypot(m.x - S.x, m.z - S.z) < 2.4 && p.hitIn <= 0) {
          p.hitIn = 0.9; p.round++; face(S, m);
          if (p.round % 2) swing(); else { try { const av = LGT.world.avatar; if (av && av.swing) av.swing(); } catch (_) { /* bỏ qua */ } }
          if (p.round >= 6) endSpar(p);
        } else if (t.secs <= 0) { say(p, 'Bạn chạy đâu mất rồi, hẹn lần sau đấu nha'); begin(p); }
        return r;
      }
    } else {
      const mo = t.kind === 'farm' ? monNear(S) : null;
      if (mo) r = approach(p, mo, dt, 1.6);
      else { const w = p.brain.step(dt); r = { state: w.state, speed: w.speed }; if (w.say) chatter(p, taskLine(t)); }
      if (t.kind === 'farm' && p.hitIn <= 0 && r.state === 'idle') { p.hitIn = 2; swing(); p.hits = (p.hits || 0) + 1; if (p.hits % 5 === 0) { killOne(p, mo ? mo.ten : mon); save(); } }
    }
    if (t.secs <= 0) { if (t.kind === 'quest') { finishQuest(p, t.ten); save(); say(p, `Xong nhiệm vụ ${t.ten} rồi 🎉`); } begin(p); }
    return r;
  }
  // Nói tự phát; thỉnh thoảng một người ảo khác đáp lại cho giống đang trò chuyện.
  let lastTalk = 0;
  function chatter(p, line) {
    if (Date.now() - lastTalk < 20000) return;   // đông người ảo: cả nhóm tối đa 1 câu tự phát / 20 giây
    lastTalk = Date.now();
    say(p, line);
    const others = vp.list.filter((x) => x !== p);
    if (!others.length || Math.random() > 0.35) return;
    const q = others[Math.floor(Math.random() * others.length)];
    setTimeout(() => { if (vp.list.includes(q)) say(q, replyTo(line, q, q.task, Math.random, p.name)); }, 2500 + Math.random() * 2500);
  }
  // Người chơi lại gần thì chào (mỗi người ảo tối đa 1 lần / 3 phút).
  function greetNear(p) {
    const m = me(), S = p.brain.state, now = Date.now();
    if (!m || now - (p.greetedAt || 0) < 180000 || Math.hypot(m.x - S.x, m.z - S.z) > 3.5) return;
    p.greetedAt = now; say(p, replyTo('chào', p, p.task, Math.random, myName()));
  }
  function order(p, kind) {
    if (kind === 'follow') { begin(p, { kind: 'follow', secs: 120 }); note(p, 'Đi cùng bạn'); save(); }
    else if (kind === 'spar') begin(p, { kind: 'spar', secs: 30 });
    else if (kind === 'stop') begin(p);
  }
  function spawn(saved) {
    const p = vp.add(used(), saved && saved.name); if (!p) return null;
    if (saved && saved.name) Object.assign(p, { color: saved.color, hair: saved.hair });
    Object.assign(p, statsFrom(saved || {})); if (!saved) note(p, 'Vào game');
    begin(p); setTimeout(paint, 0);
    const av = createAvatar({ name: p.name, color: p.color, hair: p.hair, mine: false });
    av.group.position.set(p.brain.state.x, groundY(p.brain.state.x, p.brain.state.z), p.brain.state.z); av.setFacing(p.brain.state.ry, true); scene.add(av.group); views.set(p.id, av);
    return p;
  }
  function clear() { for (const av of views.values()) { scene.remove(av.group); av.dispose(); } views.clear(); vp.clear(); paint(); }
  /** Số đang online trên đầu màn hình: người thật + người ảo (ghi rõ số ảo). */
  function paint() {
    const el = document.getElementById('online-tx'); if (!el) return;
    const real = (LGT.room && LGT.room.count) || 1;
    el.textContent = `${real + vp.count} đang online${vp.count ? ` · ${vp.count} ảo` : ''}`;
  }
  // Phiên 240: người ảo tự vào game. Đã "xoa" (lưu "[]") thì tôn trọng, không tự thêm lại.
  let old = null; try { old = JSON.parse(localStorage.getItem(SKEY)); } catch (_) { /* bản lưu hỏng */ }
  if (!Array.isArray(old) || old.length) {
    const phone = !!(document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('phone'));
    const want = phone ? VP_CFG.autoPhone : VP_CFG.auto, seen = new Set(used());
    const keep = (old || []).filter((o) => { const n = o && String(o.name || '').toLowerCase(); if (!n || /^khách/.test(n) || seen.has(n)) return false; seen.add(n); return true; }).slice(0, VP_CFG.max);
    const goi = new Set([...seen].map(tenGoi));
    const more = defaultRoster(VP_CFG.max, seen).filter((o) => !goi.has(tenGoi(o.name))).slice(0, Math.max(0, want - keep.length));
    [...keep, ...more].forEach((o) => { const p = spawn(o); if (p && !p.log.length) note(p, 'Vào game'); });
    save(); paint();
  }

  let last = performance.now();
  (function loop(t) {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    try {
      const hub = !LGT.zones || !LGT.zones.current || LGT.zones.current === HUB;   // sang võ đài / phó bản / luyện chiêu thì ẩn (bước 2 cho họ đi theo vùng đang chơi)
      for (const p of vp.list) {
        const av = views.get(p.id); if (!av) continue;
        av.group.visible = hub; if (!hub) continue;
        const r = work(p, dt), S = p.brain.state; greetNear(p);
        av.group.position.set(S.x, groundY(S.x, S.z), S.z); av.setFacing(S.ry); av.setState(r.state, r.speed); av.update(dt);
      }
    } catch (e) { console.warn('[Diệu Giang Tự] Người chơi ảo lỗi:', e && e.message); }
    requestAnimationFrame(loop);
  })(last);

  /** Chạy một lệnh gạch chéo. Trả chuỗi báo lại cho NGƯỜI GÕ (không gửi đi đâu), hoặc null nếu tin không bắt đầu bằng "/". */
  function command(text) {
    const c = parseSlash(text); if (!c) return null;
    if (c.cmd === 'nguoichoiao') {
      if (c.args[0] === 'xoa') { const n = vp.count; clear(); save(); return n ? `Đã cho ${n} người chơi ảo rời đi.` : 'Hiện chưa có người chơi ảo nào.'; }
      const sub = (c.args[0] || '').toLowerCase();
      const find = () => { const q = c.args.slice(1).join(' ').toLowerCase(); return vp.list.find((x) => q && x.name.toLowerCase().includes(q)) || (q ? null : vp.list[0]); };
      const brief = (p) => `${p.name} · cấp ${p.lv} · hạ ${p.kills} quái · ${p.quests} nhiệm vụ · thắng ${p.wins}/thua ${p.losses}`;
      if (sub === 'danhsach' || (sub === 'lichsu' && c.args.length === 1)) return vp.count ? vp.list.map(brief).join('\n') + '\nXem chi tiết: /nguoichoiao lichsu [tên]' : 'Chưa có người chơi ảo nào.';
      if (['lichsu', 'tythi', 'theo', 'nghi'].includes(sub)) {
        const p = find(); if (!p) return 'Không thấy người chơi ảo đó.';
        if (sub === 'tythi') { order(p, 'spar'); return `${p.name} (cấp ${p.lv}) đang tới tỷ thí với bạn. Đứng yên một chút nhé.`; }
        if (sub === 'theo') { order(p, 'follow'); return `${p.name} sẽ đi theo bạn trong 2 phút.`; }
        if (sub === 'nghi') { order(p, 'stop'); return `${p.name} quay lại làm việc của mình.`; }
        return [brief(p), ...p.log.slice(-15).map((e) => `${new Date(e.t).toLocaleString('vi-VN')}: ${e.s}`)].join('\n');
      }
      const want = Math.max(1, Math.min(VP_CFG.max, parseInt(sub, 10) || 1)), added = [];
      for (let i = 0; i < want; i++) { const p = spawn(); if (!p) break; added.push(p.name); }
      if (!added.length) return `Đã đủ ${VP_CFG.max} người chơi ảo, không thêm nữa được.`;
      save();
      return `Đã thêm người chơi ảo: ${added.join(', ')} (${vp.count}/${VP_CFG.max}).\nLệnh: /nguoichoiao [số] · danhsach · lichsu [tên] · tythi [tên] · theo [tên] · nghi [tên] · xoa`;
    }
    return 'Chưa có lệnh "/' + c.cmd + '". Lệnh hiện có: /nguoichoiao ([số], danhsach, lichsu, tythi, theo, nghi, xoa)';
  }
  /** Người chơi vừa nhắn: người được gọi tên (hoặc người đứng gần nhất) đáp lại; lời chào chung thì có thể thêm một người nữa. */
  function hear(text) {
    if (!vp.count) return;
    const m = me(), dist = (p) => (m ? Math.hypot(p.brain.state.x - m.x, p.brain.state.z - m.z) : 0);
    const sorted = [...vp.list].sort((x, y) => dist(x) - dist(y)), kind = intentOf(text);
    const who = [addressed(text, vp.list) || sorted[0]];
    if (kind === 'greet' && sorted.length > 1 && Math.random() < 0.6) who.push(sorted.find((x) => x !== who[0]));
    who.forEach((p, i) => {
      let out = replyTo(text, p, p.task, Math.random, myName());
      for (let k = 0; k < 4 && out === p.lastReply; k++) out = replyTo(text, p, p.task, Math.random, myName());
      p.lastReply = out;
      setTimeout(() => {
        if (!vp.list.includes(p)) return;
        say(p, out); note(p, `Trò chuyện: "${String(text).slice(0, 40)}" → "${out}"`); save(); order(p, kind);
      }, 900 + out.length * 60 + Math.random() * 1500 + i * 1800);   // trễ theo độ dài câu như đang gõ
    });
  }
  LGT.virtual = { command, hear, spawn, clear, get count() { return vp.count; }, paint, players: () => vp.list.map((p) => ({ id: p.id, name: p.name, n: p.name, lv: p.lv, x: p.brain.state.x, z: p.brain.state.z, doing: busy(p.task) })) };
  return LGT.virtual;
}
