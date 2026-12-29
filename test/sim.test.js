import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/sim.js';
import * as D from '../js/data.js';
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
  assert.equal(M.openShop(1, 1, 'tea').ok, false); s.money = 1e6; assert.equal(M.openShop(1, 1, 'apple').ok, true); assert.ok(M.price(s.floors[1].units[0], 1) > D.SHOP.tea.rate / 2.65);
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

test('khách đi vòng quanh giếng trời, vào tiệm, mua, ngồi ăn, rồi trở ra', () => {
  const s = M.newGame(); s.money = 1e6; s.lv = 9; ['coffee', 'flower', 'fish', 'toy', 'tea', 'pizza', 'sushi', 'book'].forEach((x, i) => assert.ok(M.openShop(0, i + 2, x).ok));
  const seen = new Set(); let cut = 0; const { cx, yb } = D.MALL;
  for (let i = 0; i < 1600 && !s.waiting; i++) {
    M.tick(.1); const w = M.S.crowd[0]; if (s.waiting) break;
    for (const c of w.cats) {
      seen.add(c.st); assert.ok(Number.isFinite(c.x + c.y));
      if (c.room < 0 && Math.abs(c.x - cx) < 280 && c.y > yb + 460 && c.y < yb + 900) cut++; // không ai lội qua đài phun nước
      if (c.room < 0) assert.ok(c.y >= D.wallY(c.x) + 8, `xuyên tường ${c.st} ${c.x},${c.y}`);
      if (c.room >= 0) assert.ok(c.x >= 0 && c.x <= 900 && c.y >= 400 && c.y <= 1200, `${c.st} ${c.x},${c.y}`);
      if (c.st === 'sit') { const q = D.SEATS[c.seat]; assert.deepEqual([c.x, c.y, c.dir], [q.x, q.y, q.dir]); assert.equal(w.seats[c.seat], c.id); }
      if (c.st === 'chair') assert.equal(w.rs[c.room][c.seat], c.id);
    }
  }
  assert.equal(cut, 0); for (const x of ['go', 'browse', 'queue', 'chair', 'exit', 'sit', 'leave']) assert.ok(seen.has(x), 'thiếu ' + x);
});

test('24 tiệm đều có phòng, chỗ đứng nằm trong phòng, tuyển đủ 3 người', () => {
  for (const id of Object.keys(SHOP)) {
    const R = D.room(id); assert.equal(D.ROOMS[id].crew.length, 3);
    for (const [x, y] of [...R.posts.flat(), ...R.browse, ...R.seats.map(q => q.stand), ...Array.from({ length: 8 }, (_, j) => R.queue(j))]) assert.ok(x > 40 && x < 860 && y > 420 && y < 1190, `${id} ${x},${y}`);
  }
  const s = M.newGame(); s.money = 1e6; const u = s.floors[0].units[0], t0 = M.serveTime(u, 0), p0 = M.price(u, 0), w0 = M.wages();
  M.enter(0); assert.equal(M.S.room.crew.length, 1); assert.ok(M.hireCrew(0, 0).ok); assert.ok(M.hireCrew(0, 0).ok); assert.equal(M.hireCrew(0, 0).ok, false);
  assert.equal(M.S.room.crew.length, 3); assert.ok(M.serveTime(u, 0) < t0 && M.price(u, 0) > p0 && M.wages() > w0); run(40); M.exitRoom(); assert.equal(M.S.room, null);
});

test('mở được bản lưu cũ có 6 ô', () => {
  const s = M.newGame(); s.floors.forEach(f => { f.units.length = 6; f.units.forEach(u => { if (u) delete u.crew; }); });
  const raw = JSON.stringify(s); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} };
  assert.equal(M.load(), true); assert.equal(M.S.s.floors[0].units.length, D.UNITS); assert.equal(M.S.s.floors[0].units[0].crew, 1); run(20); delete globalThis.localStorage;
});

test('nhân viên trên sảnh khớp với người đang trực và không giành cùng một tiệm', () => {
  M.newGame(); const s = M.S.s;
  s.staff = ['cashier', 'baker'].map((role, i) => ({ id: i + 1, name: 'A' + i, role, cat: i, face: i, floor: 0, speed: 80, kind: 80, hard: 80, wage: 1, energy: 100, shifts: [true, false, false] }));
  for (let i = 0; i < 300; i++) M.tick(.1);
  const a = M.S.crowd[0].crew; assert.equal(a.length, 2); assert.notEqual(a[0].unit, a[1].unit);
  s.hour = 14; M.tick(.1); assert.equal(M.S.crowd[0].crew.length, 0);
});

test('hai dãy tiệm sát vách nhau, không hở và không chồng', () => {
  const { sx, sy, cx, flat } = D.MALL;
  for (const side of [-1, 1]) { const row = D.SLOTS.filter(q => q.side === side); assert.equal(row.length, 5); row.forEach((q, i) => { assert.equal(q.k, i); assert.equal(Math.abs(q.x - cx) - sx / 2, flat + i * sx); if (i) assert.equal(q.y - row[i - 1].y, sy); }); }
});
test('tầng trên không ai đi ra từ cổng trệt', () => {
  const s = M.newGame(); s.lv = 9; s.money = 1e6; M.buildFloor(1, 'food'); s.floors[1].left = 0; M.tick(.1); ['tea', 'pizza', 'sushi', 'juice'].forEach((x, i) => M.openShop(1, i, x)); s.floors[0].units.fill(null);
  for (let i = 0; i < 900; i++) { M.tick(.1); for (const c of M.S.crowd[1].cats) if (c.room < 0) assert.ok(c.y < D.MALL.yb + 1200); }
});

test('tạm dừng: khách và đồng hồ đứng yên, việc xây tầng vẫn chạy', () => {
  const s = M.newGame(); s.lv = 9; s.money = 1e6; run(20); M.buildFloor(1, 'food'); const h = s.hour, left = s.floors[1].left, pos = JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y])), cand = s.candLeft;
  for (let i = 0; i < 50; i++) M.tick(.1, true);
  assert.equal(s.hour, h); assert.equal(JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y])), pos); assert.ok(Math.abs(left - 5 - s.floors[1].left) < 1e-6); assert.ok(s.candLeft < cand); run(1); assert.ok(s.hour > h);
});
test('thu hết chỉ lấy tiền của tầng đang xem', () => {
  const s = M.newGame(); s.floors[1].state = 'open'; s.floors[1].theme = 'food'; s.floors[1].units[0] = { ...s.floors[0].units[0], cash: 70 }; s.floors[0].units[0].cash = 30; s.floors[0].units[1].cash = 45; const m = s.money;
  assert.equal(M.cashOn(0), 75); assert.equal(M.collectAll(0), 75); assert.equal(s.money, m + 75); assert.equal(M.cashOn(0), 0); assert.equal(M.cashOn(1), 70);
});
test('thiếu tiền thì báo đúng số còn thiếu', () => {
  const s = M.newGame(); s.money = 1000; s.lv = 9; const r = M.openShop(0, 2, 'coffee'); assert.equal(r.ok, false); assert.equal(r.msg, `Thiếu ${M.fmt(SHOP.coffee.cost - 1000)} xu`); assert.equal(s.money, 1000);
});
test('bản lưu nhớ tiệm đang xem', () => {
  let raw; globalThis.localStorage = { getItem: () => raw, setItem: (k, v) => { raw = v; }, removeItem() {} };
  M.newGame(); M.enter(0); M.save(); assert.equal(JSON.parse(raw).inRoom, 0); M.exitRoom(); M.save(); assert.equal(JSON.parse(raw).inRoom, null); delete globalThis.localStorage;
});
