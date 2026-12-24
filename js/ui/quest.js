// Nhiệm vụ + cấp độ (Phiên 17): nút "Nhiệm vụ" ở thanh dưới mở bảng; thẻ "Cấp N" cạnh số hạt sen. Logic ở js/world/quests.js (có test).
// Các nơi khác báo sự kiện bằng window.LGT.act(type, n | arg): nhang(n nén), bow, thien, kinh, niem, den, loc, npc(id), visit(id), chat.
// Mọi chữ hiển thị đến từ dữ liệu cố định của dự án và qua textContent/esc, không chèn HTML lạ.
import { loadProg, record, questStatus, levelOf, levelReward, QUESTS } from '../world/quests.js';
import { CHAPTERS } from '../world/chapters.js';
import { chaptersJustDone } from '../world/celebrate.js';
import { celebrate } from './celebrate.js';
import { placesAt } from '../world/outside.js';
import { storyRows } from '../world/story.js';
import { story2Rows, active2 } from '../world/story2.js';
import { initJourney } from './journey.js';

const KEY = 'lgt.prog';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** hud: phần tử HUD; opts: { toast(text, ms), addMerit(n), pillHost: phần tử chứa thẻ cấp }. Trả { open, close, toggle }. */
export function initQuest(hud, { toast = () => {}, addMerit = () => {}, pillHost = null } = {}) {
  const LGT = window.LGT || (window.LGT = {});
  let prog = loadProg(null); try { prog = loadProg(localStorage.getItem(KEY)); } catch (_) { /* bỏ qua */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (_) { /* chế độ riêng tư */ } };

  // ---- thẻ cấp độ cạnh số hạt sen
  const pill = document.createElement('button'); pill.type = 'button'; pill.className = 'hm-pill qs-pill'; pill.setAttribute('aria-label', 'Cấp độ và nhiệm vụ');
  pill.innerHTML = '<span class="qs-lv"></span><i class="qs-bar"><i></i></i>';
  if (pillHost) pillHost.appendChild(pill);
  const drawPill = () => {
    const L = levelOf(prog.xp); pill.querySelector('.qs-lv').textContent = 'Cấp ' + L.lv;
    pill.querySelector('.qs-bar > i').style.width = L.pct + '%';
    const meI = document.querySelector('.chip-me .me-tx i'), meB = document.querySelector('.chip-me .me-bar u'), meL = document.querySelector('.chip-me .me-lv');   // thẻ nhân vật góc trái-trên dùng chung cấp độ
    if (meI) meI.textContent = L.ten; if (meB) meB.style.width = L.pct + '%'; if (meL) meL.textContent = L.lv;
    pill.title = `${L.ten} · ${L.xp}${L.xp1 == null ? '' : ' / ' + L.xp1} điểm công hạnh (giá trị tạm)`;
  };

  // ---- bảng nhiệm vụ
  const box = document.createElement('section'); box.className = 'qs-box'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Nhiệm vụ');
  box.innerHTML = '<header><h3>Nhiệm vụ</h3><button type="button" class="qs-x" aria-label="Đóng">×</button></header><div class="qs-lvbox"></div><div class="qs-tabs"><button type="button" class="qs-tab on" data-t="q">Nhiệm vụ</button><button type="button" class="qs-tab" data-t="j">Lộ trình</button></div><div class="qs-list"></div><div class="qs-jn" hidden></div><p class="qs-note">Hoàn thành nhiệm vụ để nhận điểm công hạnh, hạt sen và lên cấp. Số điểm là giá trị tạm của bản thử.</p>';
  hud.appendChild(box);
  const lvBox = box.querySelector('.qs-lvbox'), list = box.querySelector('.qs-list'), jbox = box.querySelector('.qs-jn');
  let tab = 'q';   // Phiên 57: tab “Nhiệm vụ” | “Lộ trình” (ô hình + dấu ?)
  const journey = initJourney(jbox, { close: () => { box.hidden = true; } });
  const setTab = (t) => { tab = t; list.hidden = t !== 'q'; jbox.hidden = t !== 'j'; for (const b of box.querySelectorAll('.qs-tab')) b.classList.toggle('on', b.dataset.t === t); if (t === 'j') journey.draw(); };
  for (const b of box.querySelectorAll('.qs-tab')) b.addEventListener('click', () => setTab(b.dataset.t));
  /** Nhóm "Cốt truyện" (Phiên 34): các bước chương 1 từ js/world/story.js; bước chưa tới thì mờ, bước đang làm có nút Dẫn đường. */
  function storyGroup() {
    const st = window.LGT && window.LGT.story && window.LGT.story.state; if (!st) return '';
    const rows = storyRows(st).map((r) => {
      const prog = r.done ? '✓ xong' : r.locked ? 'chưa tới' : r.q.unit === 'giây' ? `${Math.floor(r.cur / 60)}:${String(r.cur % 60).padStart(2, '0')} / ${Math.floor(r.need / 60)}:00` : `${r.cur}/${r.need}`;
      return `<li class="${r.done ? 'done' : ''}${r.locked ? ' locked' : ''}"><div><b>${esc(r.q.ten)}</b><small>${esc(r.q.mo)}</small></div><div class="qs-r"><i class="qs-bar"><i style="width:${Math.round(r.cur / r.need * 100)}%"></i></i><span>${prog}</span><em>+${r.q.xp} điểm${r.q.sen ? ` · +${r.q.sen} sen` : ''}</em>${r.done ? '' : `<button type="button" class="qs-guide" data-q="${esc(r.q.id)}">Dẫn đường</button>`}</div></li>`;
    }).join('');
    return `<h4>Chương 1 · Làm quen — chăm sóc cây bồ đề</h4><ul>${rows}</ul>`;
  }
  /** Nhóm "Cốt truyện · Chương 2 · Mảnh chuông Đá" (Phiên 95): hiện khi đã xong chương 1; bước chưa tới thì mờ. */
  function story2Group() {
    const S = window.LGT && window.LGT.story, st = S && S.state, s2 = S && S.state2; if (!st || !s2 || st.step !== 'done') return '';
    const rows = story2Rows(s2, S.bac).map((r) => {
      const prog = r.done ? '✓ xong' : r.locked ? 'chưa tới' : r.q.unit === 'bậc' ? `bậc ${r.cur}/${r.need}` : `${r.cur}/${r.need}`;
      return `<li class="${r.done ? 'done' : ''}${r.locked ? ' locked' : ''}"><div><b>${esc(r.q.ten)}</b><small>${esc(r.q.mo)}</small></div><div class="qs-r"><i class="qs-bar"><i style="width:${Math.round(r.cur / r.need * 100)}%"></i></i><span>${prog}</span><em>+${r.q.xp} điểm${r.q.sen ? ` · +${r.q.sen} sen` : ''}</em>${r.done ? '' : `<button type="button" class="qs-guide" data-q="${esc(r.q.id)}">Dẫn đường</button>`}</div></li>`;
    }).join('');
    return `<h4 class="${active2(st, s2) ? '' : 'qs-chdone'}">Chương 2 · Mảnh chuông Đá${s2.shards && s2.shards.da ? ' · đã có mảnh Đá' : ''}</h4><p class="qs-chmo">Đại hồng chung vỡ làm ba mảnh. Tìm lại mảnh Đá ở vách Đại Phật.</p><ul>${rows}</ul>`;
  }
  function drawBox() {
    const L = levelOf(prog.xp);
    lvBox.innerHTML = `<b>Cấp ${L.lv} · ${esc(L.ten)}</b><i class="qs-bar big"><i style="width:${L.pct}%"></i></i><span>${L.xp1 == null ? 'Cấp cao nhất' : `${L.xp} / ${L.xp1} điểm để lên cấp ${L.lv + 1}`}</span>`;
    const st = questStatus(prog), nextId = LGT.nextGoalId || '';
    const rowHtml = (r) => `<li class="${r.done ? 'done' : ''}${!r.done && r.q.id === nextId ? ' next' : ''}"><div><b>${!r.done && r.q.id === nextId ? '▶ ' : ''}${esc(r.q.ten)}${r.q.loai === 'ngay' ? ' <u class="qs-dl">hằng ngày</u>' : ''}</b><small>${esc(r.q.mo)}</small></div><div class="qs-r"><i class="qs-bar"><i style="width:${Math.round(r.cur / r.need * 100)}%"></i></i><span>${r.done ? '✓ xong' : `${r.cur}/${r.need}`}</span><em>+${r.q.xp} điểm · +${r.q.sen} sen</em>${r.done ? '' : `<button type="button" class="qs-guide" data-q="${esc(r.q.id)}">Dẫn đường</button>`}</div></li>`;
    // Phiên 60: nhiệm vụ chia theo CHƯƠNG (js/world/chapters.js) — làm từ trên xuống; việc kế tiếp có dấu ▶; chương xong thì mờ
    const chapters = CHAPTERS.filter((c) => c.ids.length).map((c) => {
      const rows = c.ids.map((id) => st.find((r) => r.q.id === id)).filter(Boolean), done = rows.filter((r) => r.done).length, n = CHAPTERS.indexOf(c) + 1;
      return `<h4 class="${done === rows.length ? 'qs-chdone' : ''}">Chương ${n} · ${esc(c.ten)} <span>${done}/${rows.length}</span></h4><p class="qs-chmo">${esc(c.mo)}</p><ul>${rows.map(rowHtml).join('')}</ul>`;
    }).join('');
    if (tab === 'j') journey.draw();
    list.innerHTML = storyGroup() + story2Group() + chapters;
  }
  const open = () => { drawBox(); box.hidden = false; box.querySelector('.qs-x').focus({ preventScroll: true }); };
  const close = () => { box.hidden = true; };
  box.querySelector('.qs-x').addEventListener('click', close);
  list.addEventListener('click', (e) => { const b = e.target.closest('.qs-guide'); if (!b) return; close(); if (LGT.guide) LGT.guide.start(b.dataset.q); });   // Phiên 18: dẫn đường tới nhiệm vụ
  pill.addEventListener('click', () => (box.hidden ? open() : close()));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });

  // ---- nhận sự kiện từ khắp nơi
  const visited = new Set();
  function act(type, x) {
    const ev = (type === 'npc' || type === 'visit' || type === 'phoban') ? { type, arg: x } : { type, n: x };
    const r = record(prog, ev); if (r.prog === prog) return;
    const before = questStatus(prog); prog = r.prog; save();
    const lvInfo = r.levelUp ? { to: r.levelUp.to, ten: levelOf(prog.xp).ten, sen: r.levelUp.sen } : null;
    if (r.gain.sen) addMerit(r.gain.sen);
    let shown = null;
    if (r.done.length || lvInfo) { try { shown = celebrate({ done: r.done, levelUp: lvInfo, chapters: chaptersJustDone(before, questStatus(prog)) }); } catch (_) { shown = null; } }   // Phiên 64: hiệu ứng + âm thanh ăn mừng
    if (shown) { const m = []; r.done.forEach((q) => m.push(q.ten)); if (m.length) toast(`✓ ${m.join(' · ')}`, 3000); }
    else {
      r.done.forEach((q, i) => setTimeout(() => toast(`Hoàn thành nhiệm vụ: ${q.ten} · +${q.xp} điểm, +${q.sen} hạt sen`, 4500), i * 1200));
      if (r.levelUp) setTimeout(() => toast(`Chúc mừng! Bạn lên cấp ${r.levelUp.to} · ${levelOf(prog.xp).ten}${r.levelUp.sen ? ` · thưởng ${r.levelUp.sen} hạt sen` : ''}`, 6000), 400 + r.done.length * 1200);
    }
    drawPill(); if (!box.hidden) drawBox();
    if (LGT.story && LGT.story.refresh) LGT.story.refresh();   // Phiên 43: xong nhiệm vụ → thẻ "Việc kế tiếp" sang việc mới
  }
  /** Cộng điểm công hạnh từ nguồn ngoài nhiệm vụ (cốt truyện, Phiên 32). Lên cấp thì thưởng hạt sen như nhiệm vụ. */
  LGT.addXp = (n) => {
    n = Math.max(0, Math.min(500, Math.floor(+n) || 0)); if (!n) return;
    const before = levelOf(prog.xp).lv; prog = { ...prog, xp: prog.xp + n }; save();
    const after = levelOf(prog.xp).lv;
    if (after > before) { let bonus = 0; for (let l = before + 1; l <= after; l++) bonus += levelReward(l); if (bonus) addMerit(bonus); let ok = false; try { ok = !!celebrate({ levelUp: { to: after, ten: levelOf(prog.xp).ten, sen: bonus } }); } catch (_) { /* dùng toast */ } if (!ok) setTimeout(() => toast(`Chúc mừng! Bạn lên cấp ${after} · ${levelOf(prog.xp).ten}${bonus ? ` · thưởng ${bonus} hạt sen` : ''}`, 6000), 400); }
    drawPill(); if (!box.hidden) drawBox();
  };
  LGT.act = act; LGT.quests = { get prog() { return prog; }, count: QUESTS.length, redraw() { if (!box.hidden) drawBox(); } };
  // đặt chân tới một nơi (sân chùa, chánh điện, làng, thác, rừng...) thì tính "đã ghé"
  setInterval(() => {
    drawPill();   // thẻ nhân vật có thể được dựng sau lần gọi đầu
    const w = LGT.world; if (!w || !w.pos) return;
    for (const id of placesAt(w.pos)) if (!visited.has(id)) { visited.add(id); act('visit', id); }
  }, 900);
  drawPill();
  return { open, close, toggle: () => (box.hidden ? open() : close()), get isOpen() { return !box.hidden; } };
}
