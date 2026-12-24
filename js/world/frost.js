// Phiên 236: NÓN LÁ (khiên) + NHÀNH CÂY (tuyết rơi, cầu tuyết). LOGIC THUẦN (không DOM/three.js), có test: tests/nonla.test.mjs.
// Số theo yêu cầu: khiên nón lá phản 20% sát thương, +30% giáp; tuyết 2% + chậm 5%, cứ 3 đòn rơi 3s, hồi chiêu 5s; đòn thứ 9 cầu tuyết 20%.
// Hai chỗ yêu cầu chưa nói rõ (đổi số ở đây): "3s kích hoạt 1 lần" = khiên tự bật khi bị đánh, giữ 3s, tắt xong chờ 3s mới bật lại;
// % sát thương của tuyết / cầu tuyết tính theo Oán Khí TỐI ĐA của quái.
const DRAGON_R = 2.4;   // = DRAGON.radius (js/ui/dragonFx.js, tệp có three.js nên không nạp ở đây)

export const SHIELD = Object.freeze({ dur: 3, cd: 3, reduce: 0.30, reflect: 0.20, radius: 1.15 });
export const SNOW = Object.freeze({ every: 3, dur: 3, cd: 5, radius: DRAGON_R * 3, tick: 0.5, pct: 0.02, slow: 0.95, slowFor: 1 });
export const BALL = Object.freeze({ every: 9, radius: 2.0, pct: 0.20, back: 7, roll: 0.9, fade: 0.5 });
const IDLE = 8;   // ngừng đánh quá 8s thì đếm lại từ đầu

export const emptyShield = () => ({ until: 0, ready: 0 });
/** Bị đánh ở giây t: khiên đang bật / đã hồi thì bật. Trả { state, active, fresh }. */
export function shieldHit(st, t) {
  const s = st || emptyShield();
  if (t < s.until) return { state: s, active: true, fresh: false };
  if (t < s.ready) return { state: s, active: false, fresh: false };
  return { state: { until: t + SHIELD.dur, ready: t + SHIELD.dur + SHIELD.cd }, active: true, fresh: true };
}
export const shieldOn = (st, t) => !!st && t < st.until;
/** Sát thương thật nhận và phần phản lại khi khiên bật. */
export const shieldSplit = (dmg) => { const d = Math.max(0, +dmg || 0); return { taken: d > 0 ? Math.max(1, Math.round(d * (1 - SHIELD.reduce))) : 0, back: d > 0 ? Math.max(1, Math.round(d * SHIELD.reflect)) : 0 }; };

export const emptySnow = () => ({ n: 0, at: -1e9, until: 0, ready: 0 });
/** Một đòn đánh thường ở giây t. Trả { state, snow (bắt đầu rơi), ball (thả cầu tuyết) }. */
export function snowHit(st, t) {
  const s = st || emptySnow();
  const n = (t - s.at > IDLE ? 0 : s.n) + 1;
  const out = { ...s, n, at: t }, snow = n % SNOW.every === 0 && t >= s.ready, ball = n % BALL.every === 0;
  if (snow) { out.until = t + SNOW.dur; out.ready = t + SNOW.dur + SNOW.cd; }
  return { state: out, snow, ball };
}
export const pctDmg = (max, pct) => Math.max(1, Math.round((Number.isFinite(+max) && +max > 0 ? +max : 1) * pct));
