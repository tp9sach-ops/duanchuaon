// Cụm nút thao tác góc PHẢI-DƯỚI + lời chỉ chỗ bấm + nội dung Túi hồ lô (trước là Túi đồ; Phiên 62). LOGIC THUẦN (không DOM, có test): tests/dock.test.mjs. Giao diện: js/ui/dock.js, js/ui/bag.js.
// Mục đích: người chơi điện thoại chỉ cần nhìn một chỗ (ngón cái phải) cho nhảy / kỹ năng / thả cầu / bấm / thu cá / phóng sinh / túi hồ lô.
import { orbById, speciesById, ORBS } from './fishing.js';
import { furnitureById } from './furniture.js';
import { houseLevel } from './land.js';
import { KHINH_TEN, MAX_BAC } from './skills.js';
import { BOARD } from './board.js';
import { STONE, SPEAR } from './yeuquai.js';
import { COOLDOWN_S as KHI_CD } from './conKhi.js';
import { COOLDOWN_S as DAU_CD } from './thietDau.js';

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const num = (x) => (Number.isFinite(+x) ? Math.max(0, Math.floor(+x)) : 0);

/** Chữ chỉ chỗ bấm: hiện MỘT LẦN cạnh nút tương ứng (nhớ trong localStorage 'lgt.dockhint'). */
export const HINTS = {
  tap: 'Hoa sen nở thì bấm nút này NGAY!',
  cast: 'Bấm đây để thả cầu câu cá (đang đứng sát mép nước).',
  thu: 'Bấm “Thu cá” để nuôi cá trong ao riêng.',
  thietdau: 'Vừa nhảy xong bấm “Thiết đầu công”: nhân vật lao đầu về phía trước, đâm trúng yêu quái thì gây sát thương (Khinh thân bậc 4 trở lên; bậc càng cao lao càng xa, đâm càng đau).',
  nhay: 'Bấm “Nhảy” để bay lên (Khinh thân). Đang đi mà bấm thì bật tới trước; bấm thêm lần nữa khi còn trên không (hoặc vừa chạm đất) để lướt một đoạn và né chiêu quái.',
  kynang: 'Bạn đủ điều kiện luyện bậc kế — bấm vào đây.',
  tui: 'Túi hồ lô: xem bạn đang có những gì, chọn đồ cầm (Thương, Gậy như ý, Ván) và nhìn nhân vật mang đồ đó.',
  vantruot: 'Bấm “Lướt ván” để đứng lên ván trượt — đi nhanh gấp 1,5 lần (vào nhà, xuống nước hoặc đang đánh nhau thì tự xuống, ván bay về tay).',
  nemnpc: 'Có người dân ở gần — bấm “Ném NPC” để nhấc họ lên ném thẳng trước mặt (họ rơi an toàn rồi tự quay về; không ném trong chùa).',
  khiengnguoi: 'Có người ở gần — bấm “Khiêng người” để nhấc họ lên vai (chỉ khiêng được người cấp và sức mạnh nhỏ hơn bạn; không khiêng trong chùa). Khiêng 2 giây rồi ném đi.',
  nemnguoi: 'Bấm “Ném” để ném người đang trên vai ra phía trước mặt (không bấm thì sau 2 giây tự ném). “Thả xuống” để đặt họ xuống, không mất hạt sen.',
  khieng: 'Có vật khiêng được ngay đây — bấm “Khiêng”. Vật nặng cần sức mạnh cao hơn.',
  nem: 'Bấm “Ném” để ném vật ra phía trước mặt.',
  tudong: 'Bấm “Tự động”: nhân vật tự LAO vào quái trong 15 m rồi múa côn đánh, tối đa 60 phút mỗi ngày. Mở bảng hoặc rời trang sẽ tự dừng.',
  da: 'Lại gần yêu quái rồi bấm “Đánh thường” (bấm liên tục ra chuỗi múa côn). Khi nó gồng (vùng đỏ trên đất), chạy ra ngoài vùng đỏ!',
  thuong: 'Lại gần yêu quái rồi bấm “Thương” để đâm — mạnh hơn đánh thường.',
  lan: 'Bấm “Lặn” để lặn xuống nhặt ngọc trai (+1 hạt sen/viên). Hơi thở có hạn — hết hơi sẽ tự nổi lên.',
  nemyq: 'Bạn đủ mạnh để nhấc cả yêu quái lên ném!',
};
const HINT_ORDER = ['lan', 'tap', 'da', 'thuong', 'tudong', 'nemyq', 'cast', 'thu', 'nem', 'khieng', 'khiengnguoi', 'nemnguoi', 'nemnpc', 'thietdau', 'nhay', 'kynang', 'vantruot', 'tui'];

/**
 * Các nút cần hiện, xếp từ DƯỚI lên (nút đầu = gần ngón cái nhất).
 * c = { free (đang đi lại bình thường), khinh (bậc), canTrain, water (đứng sát mép nước, ngoài nhà), fish: { phase: 'idle'|'wait'|'lotus'|'caught', hasOrb, cracked, text }, carry: { holding, heldName, near }, yq: { active, ten, canThrow }, swim: { mode: 'land'|'swim'|'dive', say } }.
 * Mỗi nút { id, label, big?, hot?, say? }. Đang ngồi/thiền/lạy → không có nút nào.
 */
export function dockButtons(c = {}) {
  const k = isObj(c) ? c : {}, f = isObj(k.fish) ? k.fish : {}, out = [];
  if (!k.free) return out;
  if (f.phase === 'wait' || f.phase === 'lotus') return [{ id: 'tap', label: 'Bấm!', big: true, hot: f.phase === 'lotus', say: String(f.text || '') }];
  if (f.phase === 'caught') return [{ id: 'thu', label: 'Thu cá', big: true, say: String(f.text || '') }, { id: 'phong', label: 'Phóng sinh', say: '' }];
  const sw = isObj(k.swim) ? k.swim : {};
  if (sw.mode === 'swim' || sw.mode === 'dive') return [{ id: 'lan', label: sw.mode === 'dive' ? 'Nổi lên' : 'Lặn', big: true, say: sw.say ? String(sw.say) : '' }, { id: 'tui', label: 'Túi hồ lô' }];   // đang bơi/lặn: chỉ Lặn↔Nổi lên + Túi hồ lô (không câu/khiêng/nhảy dưới nước)
  const cr = isObj(k.carry) ? k.carry : {};
  if (cr.holding) return [{ id: 'nem', label: 'Ném', big: true, say: cr.heldName ? `Đang khiêng: ${cr.heldName}` : '' }, { id: 'ha', label: 'Đặt xuống' }];   // tay đang khiêng vật: chỉ Ném / Đặt xuống
  const pl = isObj(k.ply) ? k.ply : {};
  if (pl.holding) return [{ id: 'nemnguoi', label: 'Ném', big: true, hot: true, say: `Đang khiêng ${String(pl.heldName || 'một người')}${num(pl.left) > 0 ? ` · tự ném sau ${num(pl.left)} giây` : ''}` }, { id: 'thanguoi', label: 'Thả xuống' }];   // Phiên 91: người đang trên vai: chỉ Ném / Thả xuống
  if (cr.near) out.push({ id: 'khieng', label: 'Khiêng', big: true, say: `Gần: ${cr.near}` });
  if (pl.near && !(isObj(k.yq) && k.yq.active)) out.push({ id: 'khiengnguoi', label: 'Khiêng người', say: `Gần: ${pl.near}` });
  const np = isObj(k.npc) ? k.npc : {};
  if (np.near && !pl.near && !(isObj(k.yq) && k.yq.active)) out.push({ id: 'nemnpc', label: 'Ném NPC', say: `Gần: ${np.near}` });   // Phiên 89
  const yq = isObj(k.yq) ? k.yq : {};
  if (yq.active) { out.push({ id: 'da', label: 'Đánh thường', big: true, wait: +yq.stoneCd > 0, say: yq.ten ? `${yq.ten} đang ở làng!` : '' }, { id: 'thuong', label: 'Thương', wait: +yq.spearCd > 0 }); if (isObj(k.khi)) out.push({ id: 'chemkhi', label: 'Chém khí', hot: true, wait: +k.khi.cd > 0 }); if (yq.canThrow) out.push({ id: 'nemyq', label: 'Ném yêu quái' }); }
  const fm = isObj(k.farm) ? k.farm : {};   // Phiên 107: quái cố định ở bãi rừng (khác yêu quái hằng tháng): chỉ thêm Ném đá / Thương, vẫn giữ Nhảy, Kỹ năng, Túi hồ lô
  if (fm.active && !yq.active) out.push({ id: 'da', label: 'Đánh thường', big: true, wait: +fm.stoneCd > 0, say: fm.ten ? `Gần: ${fm.ten}` : '' }, { id: 'thuong', label: 'Thương', wait: +fm.spearCd > 0 });
  if (!fm.active && !yq.active && k.combat) out.push({ id: 'da', label: 'Đánh thường', big: true, wait: +fm.stoneCd > 0 }, { id: 'thuong', label: 'Thương', wait: +fm.spearCd > 0 });   // Phiên 190: không có quái vẫn có nút đánh (vung vào không khí, không gây sát thương); chỉ khi dock.js đặt c.combat
  if (fm.canAuto && (fm.active || yq.active)) out.push({ id: 'tudong', label: fm.auto ? 'Dừng đánh' : 'Tự động', hot: !!fm.auto, say: fm.auto ? `Đang tự đánh · còn ${num(fm.autoLeft)} phút hôm nay` : `Tự đánh quái · còn ${num(fm.autoLeft)} phút hôm nay` });   // Phiên 108: Tự Động Hàng Yêu
  if (k.water && !yq.active) out.push({ id: 'cast', label: f.cracked ? 'Sửa cầu' : f.hasOrb ? 'Thả cầu' : 'Mua cầu', big: true, say: f.text ? String(f.text) : '' });
  const hd = isObj(k.head) ? k.head : {};
  if (hd.open) out.push({ id: 'thietdau', label: 'Thiết đầu công', big: true, hot: true, wait: !!hd.wait, say: hd.dist ? `Lao ${hd.dist} m · −${hd.dmg} máu` : '' });   // Phiên 90
  if (yq.active) { if (num(k.khinh) > 0) out.push({ id: 'nhay', label: 'Nhảy' }); return out; }   // đang đánh yêu quái: chỉ giữ Ném đá / Thương / Ném yêu quái / Nhảy — ẩn Kỹ năng, Túi hồ lô, Nhảy mờ cho đỡ vướng
  if (num(k.khinh) > 0) { out.push({ id: 'nhay', label: 'Nhảy', big: !k.water }); out.push({ id: 'kynang', label: 'Kỹ năng', hot: !!k.canTrain }); }
  else out.push({ id: 'nhay', label: 'Nhảy', locked: true });   // chưa mở Khinh thân: vẫn hiện nút mờ, bấm vào được chỉ cách mở (người mới không phải đoán)
  const bd = isObj(k.board) ? k.board : {};
  if (bd.own && !k.inHouse) out.push({ id: 'vantruot', label: bd.on ? 'Xuống ván' : 'Lướt ván', hot: !!bd.on });   // Mục 1: có ván trượt thì có nút lướt/xuống ván
  out.push({ id: 'tui', label: 'Túi hồ lô' });
  return out;
}

/** Chọn lời chỉ chỗ bấm cho nút đang hiện mà người chơi chưa từng được chỉ. seen = mảng id đã thấy. Trả { id, text } | null. */
export function pickHint(buttons, seen = []) {
  const have = new Set(Array.isArray(buttons) ? buttons.map((b) => b.id) : []), done = new Set(Array.isArray(seen) ? seen : []);
  for (const id of HINT_ORDER) {
    if (!have.has(id) || done.has(id)) continue;
    const b = buttons.find((x) => x.id === id); if (id === 'kynang' && !b.hot) continue;
    return { id, text: HINTS[id] };
  }
  return null;
}
/** Đọc danh sách đã chỉ (chuỗi JSON hoặc mảng); hỏng → []. */
export function loadSeen(raw) {
  let o = raw; if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (_) { o = null; } }
  return Array.isArray(o) ? [...new Set(o.filter((s) => typeof s === 'string' && HINTS[s]))] : [];
}

/** Các loại hình trong ô Túi hồ lô (Phiên 92). js/ui/bagIcons.js vẽ mỗi loại một hình; loại lạ được vẽ ô dấu hỏi. */
export const BAG_ICON_KINDS = ['sen', 'la', 'orb', 'fish', 'turtle', 'squid', 'power', 'wing', 'house', 'board', 'bell',
  'altar', 'bed', 'bench', 'chair', 'crate', 'floorlamp', 'lamp', 'lantern', 'plant', 'rug', 'shelf', 'sofa', 'statue', 'stool', 'table', 'tank', 'tvunit', 'wardrobe'];
const ORB_COLOR = { go: '#a8763e', da: '#8d98a3', ngoc: '#3fbf9b', luuly: '#4a6fe0', kim: '#f0c23a' };
const FISH_COLORS = ['#e8863a', '#7aa5c9', '#6b8f4e', '#b9a27a', '#c96a5a', '#8e7cc3', '#5aa9a0'];
const hexOf = (n) => '#' + (Number(n) >>> 0 & 0xffffff).toString(16).padStart(6, '0');
function fishIcon(sp) {
  let h = 0; for (const ch of String(sp.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = sp.hiem ? '#f0c23a' : FISH_COLORS[h % FISH_COLORS.length];
  return { k: sp.loai === 'rua' || sp.loai === 'baba' ? 'turtle' : sp.loai === 'muc' ? 'squid' : 'fish', c };
}

/**
 * Nội dung Túi hồ lô khi ĐANG Ở NGOÀI NHÀ (chỉ để xem). ctx = { sen, la, fish, furni, khinh, land, board, strength }.
 * Trả [{ title, rows: [{ ten, mo, ic?: { k, c? }, n?, trong? }] }]. Hàng có `ic` là một ô có hình (n = số lượng ở góc ô); hàng `trong: true` là ô trống kèm lời chỉ chỗ lấy đồ.
 */
export function bagSections(ctx = {}) {
  const c = isObj(ctx) ? ctx : {}, f = isObj(c.fish) ? c.fish : {}, fu = isObj(c.furni) ? c.furni : {}, S = [];
  S.push({ title: 'Tiền', rows: [{ ten: 'Hạt sen', mo: String(num(c.sen)), ic: { k: 'sen' }, n: num(c.sen) }, { ten: 'Lá bồ đề', mo: String(num(c.la)), ic: { k: 'la' }, n: num(c.la) }] });
  const orbs = isObj(f.orbs) ? f.orbs : {}, orbRows = ORBS.filter((o) => orbs[o.id] !== undefined).map((o) => {
    const d = num(orbs[o.id]); return { ten: o.ten, mo: `${d <= 0 ? 'đã nứt' : `còn ${d}/${o.ben} lần`}${f.sel === o.id ? ' · đang dùng' : ''}`, ic: { k: 'orb', c: ORB_COLOR[o.id] || '#8d98a3' } };
  });
  S.push({ title: 'Quả cầu câu cá', rows: orbRows.length ? orbRows : [{ ten: 'Chưa có quả cầu nào', mo: 'Cầu Gỗ 50 hạt sen — mua ở nút “Mua cầu” khi đứng sát nước', trong: true }] });
  const cnt = {}; for (const p of Array.isArray(f.pond) ? f.pond : []) if (isObj(p) && speciesById(p.sp)) cnt[p.sp] = (cnt[p.sp] || 0) + 1;
  const pondRows = Object.keys(cnt).map((id) => ({ ten: speciesById(id).ten, mo: '× ' + cnt[id], ic: fishIcon(speciesById(id)), n: cnt[id] }));
  S.push({ title: 'Ao cá riêng', rows: pondRows.length ? pondRows : [{ ten: 'Chưa có con nào', mo: 'Câu được cá rồi bấm “Thu cá”', trong: true }] });
  const owned = isObj(fu.owned) ? fu.owned : {}, placed = Array.isArray(fu.placed) ? fu.placed : [];
  const fRows = Object.keys(owned).filter((id) => furnitureById(id) && num(owned[id]) > 0).map((id) => ({ ten: furnitureById(id).ten, mo: `× ${num(owned[id])} (đã đặt ${placed.filter((p) => p && p.id === id).length})`, ic: { k: furnitureById(id).kind, c: hexOf(furnitureById(id).color) }, n: num(owned[id]) }));
  S.push({ title: 'Nội thất', rows: fRows.length ? fRows : [{ ten: 'Chưa có món nào', mo: 'Mua ở “Cửa hàng” khi đang ở trong nhà', trong: true }] });
  const kb = Math.min(MAX_BAC, num(c.khinh)), own = isObj(c.land) && isObj(c.land.own) ? c.land.own : null;
  S.push({ title: 'Thân pháp & nhà', rows: [{ ten: 'Sức mạnh', mo: c.strength ? `${num(c.strength.value)} · ${String(c.strength.tier || '')} · khiêng tối đa ${num(c.strength.limit)} kg` : 'chưa có', ic: { k: 'power' } }, { ten: 'Khinh thân', mo: kb > 0 ? `bậc ${kb}/${MAX_BAC} · ${KHINH_TEN[kb]}` : 'chưa mở', ic: { k: 'wing' } }, { ten: 'Nhà', mo: own ? houseLevel(own.lv).ten : 'chưa có đất', ic: { k: 'house' } }, { ten: BOARD.ten, mo: isObj(c.board) && c.board.own ? (c.board.on ? 'đang lướt · đi nhanh gấp 1,5 lần' : 'đã có · bấm “Lướt ván” để dùng') : `chưa có — ${BOARD.gia} lá bồ đề ở Điện Máy Lam Sen`, ic: { k: 'board', c: '#f2a31b' } }] });
  // Phiên 96: ba mảnh Đại hồng chung (cốt truyện). ctx.bell = { da, nuoc, lua } (true = đã có). Mảnh chưa có hiện mờ (c: màu xám).
  const bl = isObj(c.bell) ? c.bell : {}, shardRow = (id, ten, hint) => ({ ten, mo: bl[id] ? 'đã có · giữ cho lễ đúc chuông' : hint, ic: { k: 'bell', c: bl[id] ? ({ da: '#b9b2a4', nuoc: '#6fb7e8', lua: '#f26a3d' })[id] : '#4b4f57' }, n: bl[id] ? 1 : 0 });
  S.push({ title: 'Mảnh chuông Diệu Giang', rows: [shardRow('da', 'Mảnh Đá', 'chưa có · tìm ở vách Đại Phật (Cốt truyện chương 2)'), shardRow('nuoc', 'Mảnh Nước', 'chưa có · sẽ mở ở chương sau'), shardRow('lua', 'Mảnh Lửa', 'chưa có · sẽ mở ở chương sau')] });
  return S;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// BỐ CỤC Ô CỐ ĐỊNH (Phiên 109). Trước đây các nút xếp thành MỘT CỘT dài và nút đầu cột đổi theo hoàn cảnh: yêu quái/quái vừa tới là "Ném đá" chen xuống đáy,
// đẩy "Nhảy" lên cao → ngón cái bấm nhầm. Giờ mỗi nút có MỘT Ô CỐ ĐỊNH trong lưới 3 cột × 3 hàng sát góc phải-dưới; nút nào không có thì để trống ô đó, không bao giờ dời chỗ.
//
//   hàng 3 (tiện ích, nhỏ):  [T1 Ván]      [T2 Kỹ năng]   [T3 Túi hồ lô]
//   hàng 2:                  [F  Tự động]  [D  Thiết đầu] [C  Nhảy]
//   hàng 1 (sát ngón cái):   [E  Chém khí] [B  Thương]    [A  HÀNH ĐỘNG CHÍNH]
//
// A = việc đang làm: Ném đá / Bấm! / Thả cầu / Thu cá / Khiêng / Ném / Lặn. B = việc phụ cùng hoàn cảnh: Thương / Phóng sinh / Đặt xuống / Thả xuống.
// Phím tắt trên máy tính: 1=A 2=B 3=E 4=D 5=F, Space=Nhảy (C), B=Túi hồ lô.
export const SLOT_POS = { A: { r: 1, c: 3 }, B: { r: 1, c: 2 }, E: { r: 1, c: 1 }, C: { r: 2, c: 3 }, D: { r: 2, c: 2 }, F: { r: 2, c: 1 }, T3: { r: 3, c: 3 }, T2: { r: 3, c: 2 }, T1: { r: 3, c: 1 } };
export const SLOT_OF = {
  tap: 'A', cast: 'A', thu: 'A', khieng: 'A', nem: 'A', nemnguoi: 'A', lan: 'A', da: 'A',
  phong: 'B', ha: 'B', thanguoi: 'B', thuong: 'B',
  nhay: 'C', thietdau: 'D', chemkhi: 'E', khiengnguoi: 'E', nemnpc: 'E', tudong: 'F', nemyq: 'T2',
  tui: 'T3', kynang: 'T2', vantruot: 'T1',
};
/** Khi nhiều nút cùng muốn ô A: người đứng trước được ô. Đánh nhau/câu cá đứng trước nhặt đồ. */
export const A_PRIORITY = ['tap', 'thu', 'nemnguoi', 'nem', 'da', 'cast', 'lan', 'khieng'];
const FALLBACK = ['B', 'E', 'D', 'F', 'C', 'T1', 'T2', 'T3'];   // nút thua tranh ô → ô trống đầu tiên theo thứ tự này
export const SLOT_KEY = { A: '1', B: '2', E: '3', D: '4', F: '5', C: 'Space', T3: 'B' };   // chữ hiện trên nút (máy tính)
export const SLOT_CODES = { A: ['Digit1', 'Numpad1'], B: ['Digit2', 'Numpad2'], E: ['Digit3', 'Numpad3'], D: ['Digit4', 'Numpad4'], F: ['Digit5', 'Numpad5'], T3: ['KeyB'] };   // Space do js/ui/skill.js lo

/** Đặt nút vào ô. list = kết quả dockButtons. Trả [{ id, slot, r, c, size: 'big'|'mid'|'small', key }]; hai nút không bao giờ trùng ô. */
export function dockLayout(list) {
  const items = (Array.isArray(list) ? list : []).filter((b) => b && typeof b.id === 'string');
  const prio = (id) => { const i = A_PRIORITY.indexOf(id); return i < 0 ? 99 : i; };
  const nat = {}, out = new Map(), losers = [];
  for (const b of items) { const s = SLOT_OF[b.id]; if (s) (nat[s] = nat[s] || []).push(b.id); else losers.push(b.id); }
  for (const s of Object.keys(nat)) { const ids = nat[s].slice().sort((x, y) => prio(x) - prio(y)); out.set(ids[0], s); losers.push(...ids.slice(1)); }
  const free = FALLBACK.filter((s) => !nat[s]); let over = 4;
  for (const id of losers) { const s = free.shift(); if (s) out.set(id, s); else out.set(id, 'X' + (over++)); }   // hết ô (rất hiếm): xếp thêm hàng phía trên
  return items.map((b) => {
    const slot = out.get(b.id), pos = SLOT_POS[slot] || { r: Number(String(slot).slice(1)) || 4, c: 3 };
    return { id: b.id, slot, r: pos.r, c: pos.c, size: slot === 'A' ? 'big' : /^T\d$/.test(slot) ? 'small' : 'mid', key: SLOT_KEY[slot] || '' };
  });
}

/** Phần hồi chiêu còn lại của nút, 0..1 (1 = vừa bấm xong, 0 = dùng được). c = cùng ngữ cảnh đưa cho dockButtons. Vẽ vòng quay trên nút. */
export function cooldownFrac(id, c = {}) {
  const k = isObj(c) ? c : {}, yq = isObj(k.yq) ? k.yq : {}, fm = isObj(k.farm) ? k.farm : {};
  const f = (left, max) => (Number.isFinite(+left) && +left > 0 && max > 0 ? Math.min(1, +left / max) : 0);
  if (id === 'da') return f(yq.active ? yq.stoneCd : fm.stoneCd, STONE.cd);
  if (id === 'thuong') return f(yq.active ? yq.spearCd : fm.spearCd, SPEAR.cd);
  if (id === 'chemkhi') return f(isObj(k.khi) ? k.khi.cd : 0, KHI_CD);
  if (id === 'thietdau') return f(isObj(k.head) ? k.head.cd : 0, DAU_CD);
  return 0;
}
