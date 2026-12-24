// Phiên 236: sát thương của tuyết / cầu tuyết / phản đòn khiên. Cùng đường đánh với rồng hồng (js/ui/dragonHit.js); chỉ máy của CHỦ gọi.
import { SNOW, BALL, pctDmg } from '../world/frost.js';
import { stoneDamage, YQ } from '../world/yeuquai.js';

const bodyOf = (m) => (m.boss ? 1.8 : m.elite ? 1.1 : 0.55);
/** Trừ máu quái `m` của mình; quái chết thì nhận thưởng. */
export function hurtMonster(m, dmg, at, LGT = globalThis.LGT) {
  try {
    const F = LGT && LGT.farm; if (!F || typeof F.remoteHit !== 'function') return false;
    const r = F.remoteHit(m.uid, dmg, undefined, at && at.x, at && at.z); if (!r) return false;
    if (r.dead && F.claimKill) F.claimKill(r.type);
    return true;
  } catch (_) { return false; }
}
// Yêu quái hằng tháng (máu dùng chung nhiều người): cùng tỉ lệ nhưng chặn trần bằng 3 đòn thường để không hạ quá nhanh.
function hurtBoss(x, z, reach, pct, LGT) {
  const yq = LGT.yq; if (!yq || !yq.active || !yq.boss || !yq.ramHit) return false;
  const b = yq.boss, body = (YQ[b.type] && YQ[b.type].body) || 1.8; if (Math.hypot(b.x - x, b.z - z) > reach + body) return false;
  const str = LGT.strength && Number.isFinite(+LGT.strength.value) ? +LGT.strength.value : 6;
  return !!yq.ramHit(Math.min(pctDmg(b.max, pct), stoneDamage(str) * 3));
}
/** Một nhịp tuyết: mọi quái trong tầm trúng tối đa 1 hạt / SNOW.tick giây: 2% + chậm 5%. rec: Map uid → giây trúng gần nhất. */
export function snowTick(p, t, rec, LGT = globalThis.LGT) {
  if (!LGT || !p) return 0;
  let n = 0;
  if (t - (rec.get('yq') ?? -1e9) >= SNOW.tick && hurtBoss(p.x, p.z, SNOW.radius, SNOW.pct, LGT)) { rec.set('yq', t); n++; }
  for (const m of [...((LGT.farmView && LGT.farmView.mons) || [])]) {
    if (Math.hypot(m.x - p.x, m.z - p.z) > SNOW.radius + bodyOf(m) || t - (rec.get(m.uid) ?? -1e9) < SNOW.tick) continue;
    rec.set(m.uid, t); m.slowUntil = t + SNOW.slowFor;
    if (hurtMonster(m, pctDmg(m.max, SNOW.pct), p, LGT)) n++;
  }
  return n;
}
/** Cầu tuyết đang ở (x, z): quái nào bị cán trúng mất 20% (mỗi quả mỗi quái một lần). */
export function ballTick(x, z, rec, at, LGT = globalThis.LGT) {
  if (!LGT) return 0;
  let n = 0;
  if (!rec.has('yq') && hurtBoss(x, z, BALL.radius, BALL.pct, LGT)) { rec.set('yq', 1); n++; }
  for (const m of [...((LGT.farmView && LGT.farmView.mons) || [])]) {
    if (rec.has(m.uid) || Math.hypot(m.x - x, m.z - z) > BALL.radius + bodyOf(m)) continue;
    rec.set(m.uid, 1); if (hurtMonster(m, pctDmg(m.max, BALL.pct), at, LGT)) n++;
  }
  return n;
}
