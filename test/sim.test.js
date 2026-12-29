import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/sim.js';
import * as D from '../js/data.js';
import { SHOP } from '../js/data.js';
const run = sec => { for (let t = 0; t < sec; t += .1) M.tick(.1); };

const fill = (fl, n) => { const f = M.S.s.floors[fl]; let k = 0; for (const x of Object.values(SHOP).sort((a, b) => (b.theme === f.theme) - (a.theme === f.theme))) { if (f.units.filter(Boolean).length >= n) return; if (f.units.some(u => u && u.id === x.id)) continue; while (f.units[k]) k++; assert.ok(M.openShop(fl, k, x.id).ok); } };

test('sao của tầng: 5 tiệm, đủ 10 tiệm, rồi nâng cấp cả 10', () => {
  const s = M.newGame(), got = []; M.on((t, d) => t === 'star' && got.push(d.n)); s.money = 1e7;
  assert.equal(M.floorStars(0), 0); fill(0, 5); assert.equal(M.floorStars(0), 1); fill(0, 10); assert.equal(M.floorStars(0), 2);
  for (let k = 0; k < D.UNITS; k++) assert.ok(M.upgrade(0, k, 'decor').ok); assert.equal(M.floorStars(0), 3); assert.deepEqual(got, [1, 2, 3]); M.S.listeners.length = 0;
});
test('xây tầng cần 2 sao ở tầng dưới, đủ tiền và đủ thời gian', () => {
  const s = M.newGame(); s.money = 1e6; assert.equal(M.buildFloor(1, 'food').ok, false); assert.match(M.floorLock(1), /2 sao/);
  fill(0, 10); s.money = 30000; assert.equal(M.floorLock(1), ''); assert.equal(M.buildFloor(1, 'food').ok, true); assert.equal(s.money, 6000);
  assert.equal(M.openShop(1, 0, 'tea').ok, false); run(D.FLOORS[1].time + 1); assert.equal(s.floors[1].state, 'open'); s.money = 1e5; assert.equal(M.openShop(1, 0, 'tea').ok, true);
  assert.equal(M.openShop(1, 1, 'tea').ok, false); assert.equal(M.openShop(1, 1, 'apple').ok, true);
});
test('đủ 15 sao mới mở chi nhánh, chi nhánh mới bán giá cao hơn', () => {
  let s = M.newGame(1, 'Mèo Mart'); s.money = 1e9; assert.equal(M.newBranch().ok, false); const p0 = M.price(s.floors[0].units[0], 0);
  for (let i = 0; i < 5; i++) { if (i) { assert.ok(M.buildFloor(i, 'food').ok); s.floors[i].left = 0; M.tick(.01); } fill(i, 10); for (let k = 0; k < D.UNITS; k++) M.upgrade(i, k, 'seats'); }
  assert.equal(M.totalStars(), 15); s.sound = false; assert.ok(M.newBranch().ok); s = M.S.s;
  assert.deepEqual([s.branch, s.money, s.name, s.mgr, s.sound, M.totalStars(), M.city()], [2, D.START_MONEY, 'Mèo Mart', 1, false, 0, D.CITIES[1]]); assert.ok(M.price(s.floors[0].units[0], 0) > p0 * 1.4);
});
test('két có giới hạn, thu tiền cộng đúng', () => {
  const s = M.newGame(); run(120); const u = s.floors[0].units[0]; assert.ok(u.cash > 0 && u.cash <= M.tillMax(u));
  const m = s.money, c = u.cash; assert.equal(M.collect(0, 0), c); assert.equal(s.money, m + c);
});
test('thuê thu ngân một lần, tiền tự về ví, không phải trả lương', () => {
  const s = M.newGame(); s.money = 6000; assert.ok(M.hire(0, 'cashier').ok); assert.equal(s.money, 0); s.money = 1e5; assert.equal(M.hire(0, 'cashier').ok, false); assert.equal(M.hire(1, 'baker').ok, false);
  const m = s.money; run(100); assert.ok(s.money > m);
});
test('không tiêu quá số tiền có, không nâng quá 5', () => {
  const s = M.newGame(); s.money = 0; assert.equal(M.upgrade(0, 0, 'machine').ok, false); assert.equal(M.hire(0, 'barista').ok, false);
  s.money = 1e9; for (let i = 0; i < 9; i++) M.upgrade(0, 0, 'machine'); assert.equal(s.floors[0].units[0].up.machine, 5);
});
test('chuyện bất ngờ: chạm thì được thưởng, bỏ qua cũng không mất gì', () => {
  const s = M.newGame(); s.event = { id: 'lift', t: 0 }; const m = s.money, r = M.solve(); assert.ok(r.ok && r.n >= 500); assert.equal(s.money, m + r.n); assert.equal(s.event, null);
  s.event = { id: 'spill', t: 0 }; const m2 = s.money; run(D.EVENT_STAY + 1); assert.equal(s.event, null); assert.equal(s.money, m2);
});
test('chạy lâu với đủ 5 tầng không lỗi, hàng chờ không kẹt', () => {
  const s = M.newGame(); s.money = 1e9;
  for (let i = 0; i < 5; i++) { if (i) { assert.ok(M.buildFloor(i, ['', 'food', 'fashion', 'fun', 'food'][i]).ok); s.floors[i].left = 0; run(.1); } fill(i, 10); }
  for (let d = 0; d < 6; d++) { const e = s.floors.map(f => f.units.reduce((n, u) => n + u.served, 0)); run(120); if (s.event) M.solve(); s.floors.forEach((f, i) => { assert.ok(f.units.reduce((n, u) => n + u.served, 0) > e[i]); M.collectAll(i); }); assert.ok(Number.isFinite(s.money + s.rate)); }
});

test('khách đi vòng quanh giếng trời, vào tiệm, mua, ngồi ăn, rồi trở ra', () => {
  const s = M.newGame(); s.money = 1e6; ['coffee', 'flower', 'fish', 'toy', 'tea', 'pizza', 'sushi', 'book'].forEach((x, i) => assert.ok(M.openShop(0, i + 2, x).ok));
  const seen = new Set(); let cut = 0; const { cx, yb } = D.MALL;
  for (let i = 0; i < 1600; i++) {
    M.tick(.1); const w = M.S.crowd[0];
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
  const s = M.newGame(); s.money = 1e6; const u = s.floors[0].units[0], t0 = M.serveTime(u, 0), p0 = M.price(u, 0);
  M.enter(0); assert.equal(M.S.room.crew.length, 1); assert.ok(M.hireCrew(0, 0).ok); assert.ok(M.hireCrew(0, 0).ok); assert.equal(M.hireCrew(0, 0).ok, false);
  assert.equal(M.S.room.crew.length, 3); assert.ok(M.serveTime(u, 0) < t0 && M.price(u, 0) > p0); run(40); M.exitRoom(); assert.equal(M.S.room, null);
});

test('mở được bản lưu của lối chơi cũ, người không còn việc thì hoàn tiền', () => {
  const s = M.newGame(); s.floors.forEach(f => { f.units.length = 6; f.units.forEach(u => { if (u) delete u.crew; }); });
  delete s.rules; delete s.branch; Object.assign(s, { lv: 4, gems: 30, day: 3, money: 1000, staff: ['cashier', 'guard', 'cashier'].map((role, i) => ({ id: i + 1, name: 'A' + i, role, floor: 0, face: i, cat: i, wage: 500, energy: 50, shifts: [true, true, false] })) });
  const raw = JSON.stringify(s); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} };
  assert.equal(M.load(), true); const d = M.S.s; assert.equal(d.floors[0].units.length, D.UNITS); assert.equal(d.floors[0].units[0].crew, 1); assert.deepEqual([d.money, d.staff.length, d.branch, d.lv, d.gems], [7000, 1, 1, undefined, undefined]); run(20); delete globalThis.localStorage;
});

test('mèo đã thuê đi lại trên sảnh và không giành cùng một tiệm', () => {
  M.newGame(); const s = M.S.s; s.money = 1e6; M.hire(0, 'cashier'); M.hire(0, 'baker');
  for (let i = 0; i < 300; i++) M.tick(.1);
  assert.equal(M.S.crowd[0].crew.length, 2);
});

test('hai dãy tiệm sát vách nhau, không hở và không chồng', () => {
  const { sx, sy, cx, flat } = D.MALL;
  for (const side of [-1, 1]) { const row = D.SLOTS.filter(q => q.side === side); assert.equal(row.length, 5); row.forEach((q, i) => { assert.equal(q.k, i); assert.equal(Math.abs(q.x - cx) - sx / 2, flat + i * sx); if (i) assert.equal(q.y - row[i - 1].y, sy); }); }
});
test('tầng trên không ai đi ra từ cổng trệt', () => {
  const s = M.newGame(); s.money = 1e6; fill(0, 10); M.buildFloor(1, 'food'); s.floors[1].left = 0; M.tick(.1); ['tea', 'pizza', 'sushi', 'juice'].forEach((x, i) => M.openShop(1, i, x)); s.floors[0].units.fill(null);
  for (let i = 0; i < 900; i++) { M.tick(.1); for (const c of M.S.crowd[1].cats) if (c.room < 0) assert.ok(c.y < D.MALL.yb + 1200); }
});

test('tạm dừng: khách đứng yên, việc xây tầng vẫn chạy', () => {
  const s = M.newGame(); s.money = 1e6; fill(0, 10); run(20); M.buildFloor(1, 'food'); const left = s.floors[1].left, pos = JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y]));
  for (let i = 0; i < 50; i++) M.tick(.1, true);
  assert.equal(JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y])), pos); assert.ok(Math.abs(left - 5 - s.floors[1].left) < 1e-6);
});
test('thu hết chỉ lấy tiền của tầng đang xem', () => {
  const s = M.newGame(); s.floors[1].state = 'open'; s.floors[1].theme = 'food'; s.floors[1].units[0] = { ...s.floors[0].units[0], cash: 70 }; s.floors[0].units[0].cash = 30; s.floors[0].units[1].cash = 45; const m = s.money;
  assert.equal(M.cashOn(0), 75); assert.equal(M.collectAll(0), 75); assert.equal(s.money, m + 75); assert.equal(M.cashOn(0), 0); assert.equal(M.cashOn(1), 70);
});
test('thiếu tiền thì báo đúng số còn thiếu', () => {
  const s = M.newGame(); s.money = 1000; const r = M.openShop(0, 2, 'coffee'); assert.equal(r.ok, false); assert.equal(r.msg, `Thiếu ${M.fmt(SHOP.coffee.cost - 1000)} xu`); assert.equal(s.money, 1000);
});
test('bản lưu nhớ tiệm đang xem', () => {
  let raw; globalThis.localStorage = { getItem: () => raw, setItem: (k, v) => { raw = v; }, removeItem() {} };
  M.newGame(); M.enter(0); M.save(); assert.equal(JSON.parse(raw).inRoom, 0); M.exitRoom(); M.save(); assert.equal(JSON.parse(raw).inRoom, null); delete globalThis.localStorage;
});

test('hai tiệm hợp nhau đứng sát nhau thì bán đắt hơn, đổi chỗ không mất tiền', () => {
  const s = M.newGame(); s.money = 1e6; const apple = s.floors[0].units[0], p0 = M.price(apple, 0);
  assert.ok(M.openShop(0, 3, 'flower').ok); assert.deepEqual(M.pairsOn(0), []); // khác dãy thì chưa hợp
  const m = s.money; assert.ok(M.swap(0, 3, 2).ok); assert.equal(s.money, m); assert.deepEqual(M.pairsOn(0), [[0, 2]]); assert.ok(Math.abs(M.price(apple, 0) / p0 - 1.3) < .02);
  s.cityId = 2; assert.ok(Math.abs(M.price(apple, 0) / p0 - 1.6) < .02); assert.equal(M.swap(0, 7, 8).ok, false);
});
test('khách quý: chỉ ghé khi đủ tiệm, chạm thì vào sổ, gặp lại thêm tim, giữ nguyên qua chi nhánh', () => {
  const s = M.newGame(); const mup = M.guestDef('mup'), pair = M.guestDef('doi2'), city = M.guestDef('dn1');
  assert.equal(M.guestSpot(0, mup), 0); assert.equal(M.guestSpot(0, pair), -1); assert.equal(M.guestSpot(0, city), -1);
  run(D.GUEST_STAY); assert.ok(M.S.guest, 'khách quý phải tới trong nửa phút đầu');
  const id = M.S.guest.def.id, m = s.money, r = M.welcome(); assert.ok(r.ok && r.isNew && r.n >= 400); assert.equal(s.money, m + r.n); assert.equal(M.welcome().ok, false); assert.equal(s.book[id], 1);
  assert.ok(M.bookBonus() > 1); run(40); assert.notEqual(M.S.guest?.st, 'visit');
  s.book = { mup: 3 }; s.money = 1e9; for (let i = 0; i < 5; i++) { if (i) { M.buildFloor(i, 'food'); s.floors[i].left = 0; run(.1); } fill(i, 10); for (let k = 0; k < D.UNITS; k++) M.upgrade(i, k, 'seats'); }
  assert.equal(M.newBranch(0).ok, false); assert.ok(M.newBranch(3).ok); assert.equal(M.city(), 'Đà Lạt'); assert.deepEqual(M.S.s.book, { mup: 3 });
});
test('quà mỗi ngày: một lần một ngày, liên tiếp thì lớn dần, ngày 7 có mèo quà', () => {
  const s = M.newGame(); assert.equal(M.giftReady(), false); s.gift = { day: '', streak: 0 };
  let last = 0; for (let d = 1; d <= 7; d++) { const day = `2027-01-0${d}`, m = s.money, r = M.claimGift(day); assert.equal(r.n, d); assert.ok(r.coins > last); last = r.coins; assert.equal(s.money, m + r.coins); assert.equal(M.claimGift(day).ok, false); assert.equal(!!r.guest, d === 7); }
  assert.equal(M.bookCount(), 1); assert.equal(M.giftDay('2027-01-20'), 1);
});
