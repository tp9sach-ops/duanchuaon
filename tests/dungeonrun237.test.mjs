// Phiên 237: phó bản được nối vào game (farm.setDungeon + main.js nạp dungeonRun), bánh hồi máu 50%/giây, nhiệm vụ phó bản.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DUNGEON_IDS } from '../js/data/dungeons.js';
import { enter } from '../js/world/dungeon.js';
import { newSpawner, fillWave, wakeAll } from '../js/world/dungeonRun.js';
import { createVitals } from '../js/world/monsterAttack.js';
import { emptyProg, record, questStatus } from '../js/world/quests.js';
import { planGuide } from '../js/world/questGuide.js';

const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('phó bản đã được nối: main.js nạp dungeonRun, farm.js có setDungeon và báo quái bị hạ', () => {
  assert.match(src('js/main.js'), /initDungeonRun/);
  const farm = src('js/ui/farm.js');
  assert.match(farm, /function setDungeon\(sp\)/); assert.match(farm, /\n {4}setDungeon,\n/); assert.match(farm, /dungeonRun\.onKill\(\)/);
});

test('mỗi phó bản: lượt 1 đặt được quái thật, thả ra thì lao vào', () => {
  for (const id of DUNGEON_IDS) {
    const E = enter(null, id), sp = newSpawner(); fillWave(sp, id, E.mobs);
    assert.equal(sp.mons.length, E.mobs.length, id); assert.ok(sp.mons.length > 0); wakeAll(sp); assert.ok(sp.mons.every((m) => m.aggro && m.zone === 'pb' && m.oan > 0));
  }
});

test('heal: hồi ngay cả khi vừa bị đánh, không quá tối đa, đang gục thì không', () => {
  const v = createVitals({ tuvi: 20 }); v.take(Math.floor(v.max * 0.6)); const before = v.hp;
  v.heal(v.max * 0.5 * 0.2); assert.ok(v.hp > before); assert.ok(v.grace > 0, 'không rút bất tử');
  v.heal(1e9); assert.equal(v.hp, v.max);
  const d = createVitals({ tuvi: 1 }); for (let i = 0; i < 20 && !d.down; i++) { d.take(d.max); d.step(0.25); d.step(0.25); d.step(0.25); } assert.equal(d.down, true); d.heal(100); assert.equal(d.hp, 0);
});

test('nhiệm vụ phó bản: hạ quái cộng nhiệm vụ ngày; chinh phục cộng nhiệm vụ một lần; đủ 4 nơi khác nhau mới xong', () => {
  let p = emptyProg(); for (let i = 0; i < 10; i++) p = record(p, { type: 'pbquai' }).prog;
  assert.ok(questStatus(p).find((r) => r.q.id === 'n-phoban').done);
  assert.equal(record(p, { type: 'phoban' }).prog, p, 'thiếu id phó bản → bỏ qua');
  for (let i = 0; i < 4; i++) p = record(p, { type: 'phoban', arg: 'rungmoc' }).prog;
  const row = (id) => questStatus(p).find((r) => r.q.id === id);
  assert.ok(row('m-phoban1').done); assert.equal(row('m-phoban4').done, false); assert.equal(row('m-phoban4').cur, 1);
  for (const id of DUNGEON_IDS) p = record(p, { type: 'phoban', arg: id }).prog;
  assert.ok(row('m-phoban4').done);
});

test('dẫn đường nhiệm vụ phó bản tới người gác', () => {
  for (const id of ['m-phoban1', 'n-phoban', 'm-phoban4']) { const plan = planGuide(id, emptyProg(), { x: 0, z: 6 }); assert.equal(plan.target.kind, 'npc', id); assert.match(plan.target.spot, /^npc-pb/); }
});
