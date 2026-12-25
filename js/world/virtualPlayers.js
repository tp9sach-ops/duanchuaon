// Người chơi ảo — Phiên 235, BƯỚC 1 (logic thuần, không đụng three.js/DOM nên kiểm thử được bằng Node).
// Yêu cầu ptg: người chơi ảo như người thật; số lượng theo lệnh /nguoichoiao (mỗi lần gõ thêm 1 người);
// tên do hệ thống tự đặt ngẫu nhiên, tự nhiên như người thật (không lộ là máy); tin nhắn mở đầu bằng "/" chỉ người gõ thấy.
// Bước 1 làm: lệnh + tên + dáng + đi lại + lời chào. Các bước sau (nhiệm vụ, câu cá, đánh quái, tỷ thí…) nối vào cùng `createVirtual`.
import { AVATAR_COLORS } from './avatarLogic.js';

export const VP_CFG = {
  max: 12, auto: 8, autoPhone: 5,   // Phiên 240: tự vào game sẵn
                  // TẠM: tối đa 12 người ảo cùng lúc (giữ máy yếu không giật; phòng mạng tối đa 30 người)
  home: { x: 0, z: 50, r: 11 },   // vùng dạo ở sân trước tam quan, cách tường cổng (z = 34) vài mét (tạm; bước sau cho đi khắp nơi theo việc đang làm)
  speed: [1.5, 2.5],       // m/s khi đi bộ
  idleMs: [2500, 9000],    // đứng nghỉ giữa hai lần đi
  sayGapMs: [45000, 140000],
};

// Họ / đệm / tên phổ biến ở Việt Nam (trộn nam, nữ, trung tính để tên không có "khuôn" dễ nhận ra).
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Đinh', 'Lâm', 'Mai', 'Trương'];
const DEM_NU = ['Thị', 'Ngọc', 'Thùy', 'Kim', 'Bảo', 'Thanh', 'Minh', 'Diệu', 'Hồng', 'Mỹ', 'Phương', 'Quỳnh'];
const DEM_NAM = ['Văn', 'Minh', 'Quốc', 'Hữu', 'Đức', 'Thành', 'Hoàng', 'Gia', 'Anh', 'Tấn', 'Trọng', 'Công'];
const TEN_NU = ['Lan', 'Hương', 'Linh', 'Trang', 'Thảo', 'Ngân', 'Vy', 'Nhi', 'Hạnh', 'Mai', 'Hà', 'Yến', 'Trâm', 'Phượng', 'Ly', 'Thu', 'Châu', 'Oanh', 'Diễm', 'Tiên', 'Loan', 'Nguyệt'];
const TEN_NAM = ['Tuấn', 'Hùng', 'Long', 'Nam', 'Phúc', 'Khoa', 'Thịnh', 'Dũng', 'Hiếu', 'Sơn', 'Tài', 'Bình', 'Khang', 'Quân', 'Huy', 'Đạt', 'Tâm', 'Lộc', 'Nghĩa', 'Kiệt', 'Thiện', 'Trí', 'Giang', 'Vinh'];
const TEN_CHUNG = ['An', 'Bảo', 'Minh', 'Phong', 'Hân', 'Khánh', 'Duy', 'Anh', 'Thiên', 'Nhân'];
// Biệt danh kiểu người dùng mạng xã hội hay đặt (có chữ thường, có số năm sinh…); chỉ chiếm phần nhỏ.
const BIET_DANH = ['Bin', 'Tí', 'Su', 'Mít', 'Cún', 'Bống', 'Na', 'Bơ', 'Sóc', 'Heo', 'Cà Phê', 'Bánh Bao', 'Hạt Dẻ', 'Mây', 'Gió'];
const GHEP_DAU = ['Gió', 'Mây', 'Sói', 'Mèo', 'Trăng', 'Nắng', 'Lá', 'Mưa'];
const GHEP_CUOI = ['Lạnh', 'Đêm', 'Lười', 'Non', 'Khuya', 'Hạ', 'Con', 'Bay'];
const TIEN_TO = ['Chú', 'Anh', 'Chị', 'Cô', 'Bác', 'Em'];

const pick = (rng, a) => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];
const between = (rng, [lo, hi]) => lo + (hi - lo) * rng();
const stripTone = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/** Tên gọi = chữ cuối không phải số ("Trần An" → "an"): hai người trùng tên gọi thì chat "An ơi" không biết ai. */
export const tenGoi = (n) => { const w = String(n).toLowerCase().split(/\s+/).filter(Boolean); return w.filter((x) => !/^\d+$/.test(x)).pop() || w[0] || ''; };
const goiTrung = (n, used) => { const g = tenGoi(n); for (const u of used) if (tenGoi(u) === g) return true; return false; };

/** Danh sách mặc định, GIỐNG NHAU ở mọi máy (hạt giống cố định): [{ name, color, hair, lv }]. */
export function defaultRoster(count, used = new Set(), seed = 239) {
  let s = seed; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647, taken = new Set([...used].map((n) => String(n).toLowerCase())), out = [];
  for (let i = 0; i < count; i++) { const name = makeName(rng, taken); taken.add(name.toLowerCase()); out.push({ name, ...pickLook(rng), lv: 2 + Math.floor(rng() * 16) }); }
  return out;
}

/** Sinh MỘT cái tên (≤ 20 ký tự, hợp avatarLogic.cleanName). `used` (Set tên đã có, không phân biệt hoa thường) để không trùng. rng() ∈ [0,1). */
export function makeName(rng = Math.random, used = new Set()) {
  for (let tries = 0; tries < 40; tries++) {
    const nu = rng() < 0.5, k = rng();
    let n;
    if (k < 0.5) n = `${pick(rng, HO)} ${pick(rng, nu ? DEM_NU : DEM_NAM)} ${pick(rng, nu ? TEN_NU : TEN_NAM)}`;          // họ + đệm + tên
    else if (k < 0.68) n = `${pick(rng, HO)} ${pick(rng, nu ? TEN_NU : TEN_NAM)}`;                                          // họ + tên
    else if (k < 0.8) n = `${pick(rng, nu ? DEM_NU : DEM_NAM)} ${pick(rng, nu ? TEN_NU : TEN_NAM)}`;                       // đệm + tên (không họ), ví dụ "Minh Anh"
    else if (k < 0.88) n = pick(rng, nu ? TEN_NU : TEN_NAM);                                                                // chỉ tên
    else if (k < 0.93) n = `${pick(rng, TIEN_TO)} ${pick(rng, nu ? TEN_NU : TEN_NAM)}`;                                      // "Chị Lan", "Chú Tuấn"
    else if (k < 0.95) n = `${pick(rng, GHEP_DAU)} ${pick(rng, GHEP_CUOI)}`;                                               // nick kiểu game: "Gió Lạnh", "Sói Đêm"
    else if (k < 0.97) n = `${pick(rng, BIET_DANH)}${rng() < 0.5 ? ' ' + (1985 + Math.floor(rng() * 20)) : ''}`;            // biệt danh (có thể kèm năm sinh)
    else { const t = stripTone(`${pick(rng, nu ? TEN_NU : TEN_NAM)}${pick(rng, TEN_CHUNG)}`).toLowerCase(); n = t + (rng() < 0.6 ? String(10 + Math.floor(rng() * 89)) : ''); }   // kiểu tên đăng nhập không dấu
    n = Array.from(n).slice(0, 20).join('').trim();
    if (n && !/^khách/i.test(n) && !used.has(n.toLowerCase()) && (tries > 30 || !goiTrung(n, used))) return n;
  }
  return `${pick(rng, GHEP_DAU)} ${pick(rng, GHEP_CUOI)} ${100 + Math.floor(rng() * 900)}`;     // hết cách (cực hiếm): vẫn không trùng vì kèm số
}

/** Chọn áo + kiểu đầu ngẫu nhiên (chỉ áo trong bảng chọn của người chơi). Tóc búi thường hơn với tên nữ-ish không cần biết: chia đều 50/50. */
export function pickLook(rng = Math.random) {
  const col = pick(rng, AVATAR_COLORS);
  return { color: col.id, hair: rng() < 0.5 ? 'troc' : 'bui' };
}

/** Lời chào/lời nói ngắn tự nhiên (chỉ gồm chữ, ≤ 80 ký tự, không link/số điện thoại). */
export const CHAT_LINES = [
  'Nam mô A Di Đà Phật', 'A Di Đà Phật 🙏', 'Chào mọi người nha', 'Hôm nay chùa vắng ghê', 'Ai đi câu cá không?', 'Mình mới vào, chỉ mình với',
  'Đi bộ cho khỏe 😄', 'Trời đẹp quá', 'Có ai rủ đánh quái không', 'Chúc mọi người bình an', 'Mình đi thắp nhang đây', 'Tới giờ thiền rồi nè', 'Hello cả nhà',
  'Ủa mọi người ở đâu hết rồi', 'Cây bồ đề to ghê', 'Ai biết chỗ mua đất không ạ',
];
export const pickLine = (rng = Math.random) => pick(rng, CHAT_LINES);

/**
 * Tách lệnh gạch chéo. Trả null nếu tin KHÔNG bắt đầu bằng "/" (tin thường, gửi lên phòng như cũ).
 * Ngược lại trả { cmd, args } với cmd viết thường, bỏ dấu cách thừa — tin dạng này LUÔN chỉ người gõ thấy, không gửi lên mạng.
 */
export function parseSlash(text) {
  const s = String(text == null ? '' : text).trim();
  if (!s.startsWith('/')) return null;
  const parts = s.slice(1).trim().split(/\s+/).filter(Boolean);
  return { cmd: (parts[0] || '').toLowerCase(), args: parts.slice(1) };
}

/** Tin có phải lệnh "/..." không (dùng để chặn gửi lên mạng ở mọi đường gửi chữ). */
export const isSlash = (text) => String(text == null ? '' : text).trimStart().startsWith('/');

/**
 * Bộ não đi lại của một người ảo (thuần). Đứng nghỉ ngẫu nhiên → chọn điểm đến trong vùng `home` → đi tới → nghỉ…
 * blocked(x, z) → true nếu điểm bị vật cản (cây/đá/nhà…): gặp thì đổi hướng. Mỗi lần step trả {x, z, ry, state:'idle'|'walk', speed, say?}.
 */
export function createWanderer({ rng = Math.random, x, z, home = VP_CFG.home, blocked = () => false, speed = VP_CFG.speed } = {}) {
  const S = { x, z, ry: rng() * Math.PI * 2, tx: x, tz: z, walking: false, wait: between(rng, [200, 3000]) / 1000, v: between(rng, speed), sayIn: between(rng, VP_CFG.sayGapMs) / 1000, stuck: 0 };
  const inHome = (px, pz) => Math.hypot(px - home.x, pz - home.z) <= home.r;
  const choose = () => {
    for (let i = 0; i < 12; i++) {
      const a = rng() * Math.PI * 2, d = 3 + rng() * 11, px = S.x + Math.cos(a) * d, pz = S.z + Math.sin(a) * d;
      if (inHome(px, pz) && !blocked(px, pz)) { S.tx = px; S.tz = pz; S.walking = true; S.v = between(rng, speed); S.stuck = 0; return; }
    }
    S.wait = 1.5;   // không tìm được chỗ: đứng thêm rồi thử lại
  };
  return {
    get state() { return S; },
    step(dt) {
      dt = Math.max(0, Math.min(0.1, dt)); let say = '';
      S.sayIn -= dt; if (S.sayIn <= 0) { say = pickLine(rng); S.sayIn = between(rng, VP_CFG.sayGapMs) / 1000; }
      if (!S.walking) {
        S.wait -= dt; if (S.wait <= 0) choose();
        return { x: S.x, z: S.z, ry: S.ry, state: 'idle', speed: 0, say };
      }
      const dx = S.tx - S.x, dz = S.tz - S.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { S.walking = false; S.wait = between(rng, VP_CFG.idleMs) / 1000; return { x: S.x, z: S.z, ry: S.ry, state: 'idle', speed: 0, say }; }
      const step = Math.min(d, S.v * dt), nx = S.x + dx / d * step, nz = S.z + dz / d * step;
      if (blocked(nx, nz)) { S.stuck += dt; if (S.stuck > 0.4) { S.walking = false; S.wait = 0.3; } return { x: S.x, z: S.z, ry: S.ry, state: 'idle', speed: 0, say }; }
      S.x = nx; S.z = nz; S.ry = Math.atan2(dx, dz);   // ry = 0 nhìn về +z (cùng quy ước layout.SPAWN)
      return { x: S.x, z: S.z, ry: S.ry, state: 'walk', speed: step / (dt || 1), say };
    },
  };
}

/**
 * Bộ quản lý danh sách người ảo (thuần, không có three.js): add() thêm đúng 1 người (tối đa VP_CFG.max).
 * Mỗi người có id riêng (bắt đầu "ao-" để bước sau phân biệt khi đồng bộ), tên không trùng, dáng, bộ đi lại.
 */
export function createVirtual({ rng = Math.random, blocked = () => false, cfg = VP_CFG } = {}) {
  const list = [], used = new Set();
  let seq = 0;
  return {
    get list() { return list; },
    get count() { return list.length; },
    add(extraUsed, fixedName) {
      if (list.length >= cfg.max) return null;
      if (extraUsed) for (const n of extraUsed) used.add(String(n).toLowerCase());
      const name = fixedName ? String(fixedName).slice(0, 20) : makeName(rng, used); used.add(name.toLowerCase());
      const look = pickLook(rng), a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * cfg.home.r * 0.6;
      let x = cfg.home.x + Math.cos(a) * r, z = cfg.home.z + Math.sin(a) * r;
      for (let i = 0; i < 10 && blocked(x, z); i++) { x = cfg.home.x + (rng() - 0.5) * cfg.home.r; z = cfg.home.z + (rng() - 0.5) * cfg.home.r; }
      const p = { id: 'ao-' + (++seq).toString(36) + Math.floor(rng() * 1e6).toString(36).padStart(4, '0'), name, ...look, brain: createWanderer({ rng, x, z, home: cfg.home, blocked }) };
      list.push(p); return p;
    },
    remove(id) { const i = list.findIndex((p) => p.id === id); if (i < 0) return false; used.delete(list[i].name.toLowerCase()); list.splice(i, 1); return true; },
    clear() { list.length = 0; used.clear(); },
  };
}

// ───── Phiên 239: người ảo biết làm việc, trò chuyện, tỷ thí và lưu lịch sử (thuần, có test) ─────
export const VP_LOG_MAX = 100;
export const xpNeed = (lv) => 40 + lv * 20;

/** Thêm một dòng lịch sử (giữ VP_LOG_MAX dòng mới nhất). */
export function note(p, text, now = Date.now()) { p.log.push({ t: now, s: String(text) }); if (p.log.length > VP_LOG_MAX) p.log.splice(0, p.log.length - VP_LOG_MAX); }
function gain(p, xp, now) { p.xp += xp; while (p.xp >= xpNeed(p.lv)) { p.xp -= xpNeed(p.lv); p.lv++; note(p, `Lên cấp ${p.lv}`, now); } }

/** Chỉ số ban đầu / đọc bản lưu (có thể thiếu hoặc hỏng). */
export function statsFrom(o = {}, rng = Math.random) {
  const n = (v, d) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : d);
  return { lv: Math.max(1, n(o.lv, 1 + Math.floor(rng() * 12))), xp: n(o.xp, 0), kills: n(o.kills, 0), quests: n(o.quests, 0), wins: n(o.wins, 0), losses: n(o.losses, 0),
    log: Array.isArray(o.log) ? o.log.filter((e) => e && typeof e.s === 'string').slice(-VP_LOG_MAX) : [] };
}

export const QUESTS = Object.freeze(['tưới cây bồ đề', 'thắp nhang ở chánh điện', 'quét sân chùa', 'ngồi thiền', 'đi câu ở hồ sen']);

/** Chọn việc kế: { kind: 'farm'|'quest'|'dao', secs, ten? }. */
export function nextTask(rng = Math.random) {
  const k = rng();
  if (k < 0.45) return { kind: 'farm', secs: 40 + rng() * 80 };
  if (k < 0.75) return { kind: 'quest', secs: 20 + rng() * 40, ten: pick(rng, QUESTS) };
  return { kind: 'dao', secs: 15 + rng() * 45 };
}
export function killOne(p, mon, now = Date.now()) { p.kills++; gain(p, 12, now); note(p, `Thu phục ${mon}`, now); }
export function finishQuest(p, ten, now = Date.now()) { p.quests++; gain(p, 30, now); note(p, `Làm xong nhiệm vụ ${ten}`, now); }

/** Tỷ thí giao lưu: cấp cao thắng nhiều hơn nhưng không chắc thắng. won = người ảo thắng. */
export function spar(p, lvMe, rng = Math.random, now = Date.now()) {
  const won = rng() < Math.max(0.15, Math.min(0.85, 0.5 + (p.lv - (lvMe || 1)) * 0.04));
  if (won) p.wins++; else p.losses++;
  note(p, `Tỷ thí với bạn: ${won ? 'thắng' : 'thua'}`, now); return won;
}

/** Ý của một lời nói: 'bot' | 'spar' | 'stop' | 'follow' | 'level' | 'doing' | 'howto' | 'farm' | 'greet' | 'health' | 'praise' | 'thanks' | 'bye' | ''. */
export function intentOf(text) {
  const raw = ' ' + String(text).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const s = ' ' + stripTone(raw).trim() + ' ';
  const has = (re) => re.test(s), viet = (re) => re.test(raw);
  if (has(/ (bot|may|ai) (ha|a|khong|ko|k|hong|dung khong) | (la|phai) (bot|may|ai) | nguoi that | nguoi ao /)) return 'bot';
  // "đấu" (đánh nhau) phải giữ dấu: bỏ dấu thì trùng "đâu" ("bạn ở đâu")
  if (has(/ (ty thi|solo|pk|giao luu vo) /) || viet(/ (đấu|đánh nhau|đánh với|dau voi|dau khong|dau ko) /)) return 'spar';
  if (has(/ (dung theo|thoi theo|khoi theo|nghi di|o lai|dung day|dung lai) /)) return 'stop';
  if (has(/ (theo (minh|tui|toi|t|anh|chi|em)|di (voi|cung|chung)|di theo|lai day|qua day) /)) return 'follow';
  if (has(/ (ten gi|ten la gi|ban la ai) /)) return 'name';
  if (has(/ (que o dau|o que|nha o dau|bao nhieu tuoi|may tuoi|sinh nam|facebook|zalo|so dien thoai) /)) return 'private';
  if (has(/ (noel|giang sinh|merry) /)) return 'noel';
  if (has(/ (cap may|cap bao nhieu|level|lv) /)) return 'level';
  if (has(/ (lam gi|dang lam|o dau|dang o) /)) return 'doing';
  if (has(/ (lam sao|cach nao|kiem sao|chi minh|chi voi|huong dan|mua o dau) /)) return 'howto';
  if (has(/ (farm|quai|san|cay cap) /)) return 'farm';
  if (has(/ (chao|hello|hi|alo|xin chao) /)) return 'greet';
  if (has(/ (khoe khong|khoe ko|the nao roi) /)) return 'health';
  if (has(/ (gioi|hay qua|dinh|manh qua|pro|xin qua) /)) return 'praise';
  if (has(/ (cam on|thank|thanks|tks) /)) return 'thanks';
  if (has(/ (bye|tam biet|pp|di ngu) /)) return 'bye';
  return '';
}

export const busy = (task) => (task && task.kind === 'farm' ? 'Đang farm quái ở bãi rừng nè' : task && task.kind === 'quest' ? `Đang ${task.ten}` : task && task.kind === 'follow' ? 'Đang đi theo bạn nè' : 'Đi dạo chút thôi');

/** Câu trả lời theo ý của lời nói (≤ 80 ký tự). Hỏi có phải người thật không thì LUÔN trả lời thật. `who` = tên người hỏi. */
export function replyTo(text, p, task, rng = Math.random, who = '') {
  const ban = who && who.length <= 14 && !/^khách/i.test(who) ? who : 'bạn';
  switch (intentOf(text)) {
    case 'bot': return 'Mình là người chơi ảo (máy) á, không phải người thật đâu 😄';
    case 'name': return `Mình là ${String(p.name || 'người chơi').slice(0, 20)} nè`;
    case 'private': return pick(rng, ['Mình là người chơi ảo nên không có chuyện ngoài đời đâu á', 'Mình là máy, chỉ có chuyện trong game thôi 😄']);
    case 'noel': return pick(rng, ['Giáng sinh vui vẻ nha 🎄', `Merry Christmas ${ban} 🎄`, 'Cây thông ngoài sân đẹp ghê ha']);
    case 'spar': return pick(rng, ['Ok, đấu nè. Đứng yên đó nha', `Chơi luôn ${ban}, nhẹ tay thôi nha`, 'Giao lưu thì mình chiều 😆']);
    case 'follow': return pick(rng, ['Ok đi thôi, mình theo sau', `Đợi mình với ${ban}`, 'Đi liền nè']);
    case 'stop': return pick(rng, ['Ừa vậy mình đi làm việc tiếp nha', 'Ok, mình đứng đây thôi']);
    case 'level': return pick(rng, [`Mình cấp ${p.lv} rồi nè`, `Cấp ${p.lv}, đang cày tiếp`]);
    case 'doing': return busy(task);
    case 'howto': return pick(rng, ['Đánh quái bãi rừng với làm nhiệm vụ là lên cấp nhanh đó', 'Bấm ⋯ rồi xem hướng dẫn thử, mình cũng mò từ đó', 'Cấp 10 là gia nhập phái, có chiêu đánh đã lắm']);
    case 'farm': return pick(rng, ['Bãi rừng thông đông quái lắm', 'Rủ mình "đi chung" là mình theo liền', `Mình hạ được ${p.kills} con rồi đó`]);
    case 'greet': return pick(rng, [`Chào ${ban} nha`, `Hi ${ban} 👋`, `A Di Đà Phật, chào ${ban}`, 'Alo có mình đây']);
    case 'health': return pick(rng, ['Mình ổn nè, còn bạn?', 'Khỏe re, đang cày hăng']);
    case 'praise': return pick(rng, ['Hihi quá khen', 'Có gì đâu, cày nhiều thôi à']);
    case 'thanks': return pick(rng, ['Không có chi nè', `Hihi ok ${ban}`]);
    case 'bye': return pick(rng, [`Bye ${ban} nha`, 'Hẹn gặp lại nha']);
    default: return /\?\s*$/.test(String(text)) ? pick(rng, ['Cái này mình cũng chưa rõ á', 'Mình không chắc nữa, hỏi thử người khác nha']) : pick(rng, ['Ừa đúng á', 'Haha', 'Thiệt hả', 'Ok nha', 'Nghe vui đó']);
  }
}

/** Lời nói tự phát theo việc đang làm. */
export function taskLine(task, rng = Math.random) {
  const k = task && task.kind;
  if (k === 'farm') return pick(rng, ['Con quái này trâu ghê', 'Cày thêm chút nữa lên cấp', 'Ai farm chung không?', 'Bãi này đông quái thiệt']);
  if (k === 'quest') return pick(rng, [`Đang ${task.ten} nè`, 'Làm xong cái này là được thưởng', 'Nhiệm vụ này cũng nhẹ']);
  return pickLine(rng);
}

/** Gọi đích danh: trả người có tên (hoặc chữ cuối của tên) xuất hiện TRỌN CHỮ trong lời nói, không thì null. */
export function addressed(text, list) {
  const norm = (v) => ' ' + String(v).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const s = norm(text), last = (n) => n.split(/\s+/).filter((w) => !/^\d+$/.test(w)).pop() || n;
  return list.find((p) => s.includes(norm(p.name))) || list.find((p) => s.includes(norm(last(p.name)))) || null;
}

/** Đi một bước thẳng tới (tx, tz), né vật cản bằng cách lệch hướng. Sửa S = {x, z, ry}; trả { state, speed }. */
export function stepTo(S, tx, tz, dt, speed, blocked = () => false, stopAt = 0.3) {
  const d = Math.hypot(tx - S.x, tz - S.z);
  if (d <= stopAt) return { state: 'idle', speed: 0 };
  const step = Math.min(d - stopAt, speed * Math.max(0, Math.min(0.1, dt))), a = Math.atan2(tx - S.x, tz - S.z);
  for (const off of [0, 0.7, -0.7, 1.5, -1.5]) {
    const nx = S.x + Math.sin(a + off) * step, nz = S.z + Math.cos(a + off) * step;
    if (!blocked(nx, nz)) { S.x = nx; S.z = nz; S.ry = a + off; return { state: 'walk', speed: step / (dt || 1) }; }
  }
  return { state: 'idle', speed: 0 };
}
