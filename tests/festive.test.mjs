import test from 'node:test';
import assert from 'node:assert/strict';
import { festiveOf, parseFestive } from '../js/world/festive.js';
const at = (y, m, d) => Date.UTC(y, m - 1, d, 5);
test('Noel từ 1/12, giữ tới trước ông Táo; Tết từ 23 tháng Chạp tới rằm tháng Giêng', () => {
  assert.equal(festiveOf(at(2026, 11, 30)), '');
  assert.equal(festiveOf(at(2026, 12, 23)), 'noel');
  assert.equal(festiveOf(at(2027, 1, 20)), 'noel');
  assert.equal(festiveOf(at(2027, 1, 30)), 'tet');   // 23 tháng Chạp Bính Ngọ
  assert.equal(festiveOf(at(2027, 2, 6)), 'tet');    // mùng 1 Đinh Mùi
  assert.equal(festiveOf(at(2027, 2, 20)), 'tet');   // rằm tháng Giêng
  assert.equal(festiveOf(at(2027, 2, 21)), '');
});
test('?le= ép xem thử', () => {
  assert.equal(parseFestive('?le=tet', at(2026, 7, 1)), 'tet');
  assert.equal(parseFestive('?le=khong', at(2026, 12, 25)), '');
  assert.equal(parseFestive('', at(2026, 12, 25)), 'noel');
});
