import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/sim.js';
import { SHOP } from '../js/data.js';
const run = sec => { for (let t = 0; t < sec; t += .1) M.tick(.1); };

test('một ngày có doanh thu, có báo cáo, sang ngày mới trừ chi phí', () => {
  const s = M.newGame(); run(170); assert.equal(s.waiting, true);
  const r = M.report(); assert.ok(r.rev > 1500, 'doanh thu ' + r.rev);
  const m = s.money; M.nextDay(); assert.equal(s.money, m - r.power - r.wages); assert.equal(s.day, 2);
});
test('xây tầng cần cấp, tiền và đủ thời gian', () => {
  const s = M.newGame(); assert.equal(M.buildFloor(1, 'food').ok, false);
  s.lv = 2; assert.equal(M.buildFloor(1, 'food').ok, true); assert.equal(s.money, 26000);
  assert.equal(M.buildFloor(1, 'food').ok, false); assert.equal(M.openShop(1, 0, 'tea').ok, false);
  run(61); assert.equal(s.floors[1].state, 'open'); assert.equal(M.openShop(1, 0, 'tea').ok, true);
  assert.equal(M.openShop(1, 1, 'tea').ok, false); assert.equal(M.openShop(1, 1, 'apple').ok, false);
});
test('dùng kim cương để xây xong ngay', () => { const s = M.newGame(); s.lv = 2; M.buildFloor(1, 'fun'); assert.ok(M.rush(1).ok); assert.equal(s.gems >= 25, true); assert.equal(s.floors[1].state, 'open'); });
test('két có giới hạn, thu tiền cộng đúng', () => {
  const s = M.newGame(); run(120); const u = s.floors[0].units[0]; assert.ok(u.cash > 0 && u.cash <= M.tillMax(u));
  const m = s.money, c = u.cash; assert.equal(M.collect(0, 0), c); assert.equal(s.money, m + c);
});
test('thu ngân tự gom tiền', () => { const s = M.newGame(); s.staff.push({ id: 9, role: 'cashier', floor: 0, shifts: [true, true, true], energy: 100, speed: 80, kind: 80, hard: 80, wage: 700 }); const m = s.money; run(100); assert.ok(s.money > m); });
test('không tiêu quá số tiền có, không nâng quá 5', () => {
  const s = M.newGame(); s.money = 0; assert.equal(M.upgrade(0, 0, 'machine').ok, false); assert.equal(M.hire(0).ok, false);
  s.money = 1e9; for (let i = 0; i < 9; i++) M.upgrade(0, 0, 'machine'); assert.equal(s.floors[0].units[0].up.machine, 5);
});
test('sự cố xử lý được', () => { const s = M.newGame(); s.event = { id: 'lift' }; assert.equal(M.solve('tech').ok, false); assert.equal(M.solve('pay').ok, true); assert.equal(s.event, null); });
test('chạy 12 ngày với đủ tầng không lỗi, hàng chờ không kẹt', () => {
  const s = M.newGame(); s.lv = 9; s.money = 1e7;
  for (let i = 1; i < 5; i++) { M.buildFloor(i, ['', 'food', 'fashion', 'fun', 'food'][i]); s.floors[i].left = 0; run(.1); }
  s.floors.forEach((f, i) => { let k = 0; for (const x of Object.values(SHOP)) if (x.theme === f.theme && !f.units.some(u => u && u.id === x.id)) { while (f.units[k]) k++; assert.ok(M.openShop(i, k, x.id).ok); } });
  for (let d = 0; d < 12; d++) { run(100); if (s.event) M.solve('pay'); s.floors.forEach((f, i) => f.units.forEach((u, k) => M.collect(i, k))); run(70); assert.ok(s.waiting); assert.ok(s.day_.rev.every(r => r > 0)); for (const v of [s.money, s.mood, s.xp]) assert.ok(Number.isFinite(v)); M.nextDay(); }
});
