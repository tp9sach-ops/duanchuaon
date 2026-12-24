import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIELD, SNOW, BALL, shieldHit, shieldOn, shieldSplit, snowHit, pctDmg } from '../js/world/frost.js';
import { NONLA, BRANCH, HAT, buyNonLa, buyBranch, buyHat, toggleNonLa, toggleHat, loadItems, nonLaWorn, hatWorn } from '../js/world/items.js';
import { ownedMap, chooseHold } from '../js/world/loadout.js';
import { encodeGear, decodeGear, GEAR_RE } from '../js/world/gearSync.js';

test('giá, mua một lần, một đầu chỉ đội một nón', () => {
  assert.equal(NONLA.gia, 300); assert.equal(BRANCH.gia, 600);
  assert.equal(buyNonLa(null, 299).reason, 'poor');
  const h = buyHat(null, HAT.gia).state, a = buyNonLa(h, 300).state;
  assert.ok(nonLaWorn(a) && !hatWorn(a));
  assert.equal(buyNonLa(a, 999).reason, 'owned');
  const back = toggleHat(a); assert.ok(hatWorn(back) && !nonLaWorn(back));
  const again = toggleNonLa(back); assert.ok(nonLaWorn(again) && !hatWorn(again));
  const c = buyBranch(again, 600).state; assert.ok(loadItems(JSON.stringify(c)).canh);
  assert.ok(chooseHold(null, 'canh', ownedMap(c)).ok); assert.equal(chooseHold(null, 'canh', ownedMap()).reason, 'notowned');
});

test('khiên: bật khi bị đánh, giữ 3 giây, hồi 3 giây; giáp 30%, phản 20%', () => {
  let r = shieldHit(null, 10); assert.ok(r.active && r.fresh); assert.ok(shieldOn(r.state, 10 + SHIELD.dur - 0.01));
  assert.equal(shieldHit(r.state, 14).active, false);
  assert.equal(shieldHit(r.state, 16).active, true);
  assert.deepEqual(shieldSplit(100), { taken: 70, back: 20 });
});

test('tuyết mỗi 3 đòn, hồi 5 giây sau khi tạnh; cầu tuyết đòn 9', () => {
  let s = null, t = 0; const snows = [], balls = [];
  for (let i = 1; i <= 18; i++) { const r = snowHit(s, t); s = r.state; if (r.snow) snows.push(i); if (r.ball) balls.push(i); t += 1; }
  assert.deepEqual(balls, [9, 18]);
  assert.equal(snows[0], 3); assert.ok(snows[1] - snows[0] >= SNOW.dur + SNOW.cd);
  assert.equal(snowHit({ n: 8, at: 0, until: 0, ready: 0 }, 100).state.n, 1);
  assert.equal(pctDmg(500, SNOW.pct), 10); assert.equal(pctDmg(500, BALL.pct), 100); assert.equal(SNOW.radius, 2.4 * 3);
});

test('đồng bộ mạng: đủ cờ, không quá 8 chữ', () => {
  const s = encodeGear({ branch: true, nonla: true, ride: 'canh', regen: true, revive: true, shield: true, snow: true, ball: true });
  assert.ok(GEAR_RE.test(s)); const d = decodeGear(s);
  assert.ok(d.branch && d.nonla && d.shield && d.snow && d.ball && d.regen && d.revive); assert.equal(d.ride, 'thuong');
});
