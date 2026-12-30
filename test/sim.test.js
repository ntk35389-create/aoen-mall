import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/sim.js';
import * as D from '../js/data.js';
import * as H from '../js/shift.js';
import { SHOP } from '../js/data.js';
const run = sec => { for (let t = 0; t < sec; t += .1) M.tick(.1); };

const fill = (fl, n) => { const f = M.S.s.floors[fl]; let k = 0; for (const x of Object.values(SHOP).sort((a, b) => (b.theme === f.theme) - (a.theme === f.theme))) { if (f.units.filter(Boolean).length >= n) return; if (f.units.some(u => u && u.id === x.id)) continue; while (f.units[k]) k++; assert.ok(M.openShop(fl, k, x.id).ok); } };

const stars = (fl, n) => { M.S.s.floors[fl].units.forEach(u => { if (u) { u.stars = Math.min(3, n); n -= u.stars; } }); };
const rng = (a = 7) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; // ngẫu nhiên lặp lại được
const shift = (id, o = {}) => H.newShift({ id, lvl: 0, fl: 0, price: 100, mult: 1, crew: 1, ...o }, rng());
const wait = (sh, sec) => { for (let t = 0; t < sec; t += .05) H.tick(sh, .05); };
/** Chơi hộ: cứ mỗi nhịp làm đúng một việc cần làm. */
function play(sh, every = .5) {
  for (let cd = 0; !sh.over; cd -= .05) {
    H.tick(sh, .05); const k = H.hint(sh); if (cd > 0 || !k) continue; cd = every;
    if (sh.kind === 'food') { const all = sh.cats.flatMap(c => c && c.st !== 'out' ? c.want.filter(w => !w.done).map(w => w.k) : []), i = sh.pots.findIndex(p => H.cooked(p) && all.includes(p.k)); if (i >= 0) H.serve(sh, i); else { for (const p of sh.pots) { const j = p ? all.indexOf(p.k) : -1; if (j >= 0) all.splice(j, 1); } if (all[0] && sh.pots.includes(null)) H.tap(sh, all[0]); } }
    else if (sh.kind === 'fashion') { const [a, p] = k.split(':'); H.tap(sh, a); H.wrap(sh, p); }
    else H.tap(sh, k);
  }
  return sh;
}

test('bốn kiểu chơi: đưa đúng đều thì thắng được mọi ca, đứng nhìn thì thua', () => {
  for (const id of ['apple', 'tea', 'hat', 'claw']) for (let lvl = 0; lvl < 4; lvl++) {
    const sh = play(shift(id, { lvl })); assert.ok(H.won(sh), `${id} ca ${lvl + 1}: ${sh.served}/${sh.goal}`); assert.ok(sh.coins > 0 && sh.best > 5);
    const idle = shift(id, { lvl }); wait(idle, idle.dur + 1); assert.ok(idle.over && !H.won(idle) && idle.coins === 0 && idle.lost > 0);
  }
});
test('cả 24 tiệm có đủ món khác nhau và chơi hết ca được', () => {
  for (const id of Object.keys(SHOP)) { assert.equal(new Set(D.ITEMS[id]).size, ['food', 'fashion'].includes(SHOP[id].theme) ? 4 : 5, id); assert.ok(play(shift(id, { lvl: 2 })).served > 0, id); }
});
test('chạm sai mất liền tay, đưa đúng thì liền tay tăng xu', () => {
  const sh = shift('apple'); wait(sh, 1); const k = H.hint(sh), bad = sh.items.find(x => !sh.cats.some(c => c?.want.some(w => w.k === x))); assert.ok(H.tap(sh, k)); assert.equal(sh.combo, 1);
  if (bad) { assert.equal(H.tap(sh, bad), false); assert.equal(sh.combo, 0); } assert.equal(H.tap(sh, 'không có'), false); assert.ok(sh.coins >= 35);
});
test('nồi: chưa chín không bưng được, để lâu thì cháy và nồi tự trống', () => {
  const sh = shift('tea', { easy: true }); wait(sh, 1); const k = H.hint(sh); assert.ok(H.tap(sh, k)); assert.equal(H.serve(sh, 0), false); wait(sh, D.COOK + .1); assert.ok(H.cooked(sh.pots[0])); assert.ok(H.serve(sh, 0)); assert.equal(sh.pots[0], null);
  for (let i = 0; i < 3; i++) assert.ok(H.tap(sh, k)); assert.equal(H.tap(sh, k), false); wait(sh, D.COOK + D.BURN + .2); assert.equal(H.cooked(sh.pots[0]), false); wait(sh, 2); assert.deepEqual(sh.pots, [null, null, null]);
});
test('gói quà cần đúng cả món lẫn giấy; nhớ món thì chạm khách để nghe lại', () => {
  const g = shift('hat'); wait(g, 1); const [a, p] = H.hint(g).split(':'); assert.equal(H.wrap(g, p), false); H.tap(g, a); assert.ok(H.wrap(g, p)); assert.equal(g.combo, 1);
  const f = shift('claw', { easy: true }); wait(f, 4); const c = f.cats[0]; assert.ok(c.show <= 0); const pat = c.pat; assert.ok(H.peek(f, 0)); assert.ok(c.show > 0 && c.pat < pat); assert.equal(H.peek(f, 0), false);
});
test('mười giây cuối nhân đôi xu, người phụ tự đưa món', () => {
  const a = shift('apple'), b = shift('apple'); wait(a, 1); wait(b, 1); b.t = 9; H.tap(a, H.hint(a)); H.tap(b, H.hint(b)); assert.ok(Math.abs(b.coins / a.coins - 2) < .05);
  const h = shift('apple', { crew: 3 }); wait(h, h.dur + 1); assert.ok(h.given > 3 && h.best === 0);
});
test('thắng ca: xu vào ví, tiệm thêm sao, khách quý vào sổ; đủ 3 sao thì ca khó dần', () => {
  const s = M.newGame(); assert.ok(M.startShift(0, 0).ok); M.S.shift.guest = M.guestDef('mup'); M.S.shift.guestAt = 1; assert.equal(M.endShift(), null); play(M.S.shift); const m = s.money, c = M.S.shift.coins, r = M.endShift();
  assert.ok(r.win && r.star && r.guest?.isNew); assert.equal(s.money, m + c); assert.equal(s.floors[0].units[0].stars, 1); assert.equal(s.book.mup, 1); assert.equal(M.S.shift, null); assert.ok(M.bookBonus() > 1);
  const u = s.floors[0].units[0]; u.stars = 3; const g = M.shiftInfo(u, 0).goal; M.startShift(0, 0); assert.equal(M.S.shift.goal, g); play(M.S.shift); assert.equal(M.endShift().star, false); assert.equal(u.stars, 3); assert.equal(M.shiftInfo(u, 0).goal, g + 1);
  M.startShift(0, 0); wait(M.S.shift, 80); assert.equal(M.endShift().win, false); assert.equal(u.heat, 0);
});
test('thua giữ xu và lần sau cần ít khách hơn, bỏ ngang thì không tính', () => {
  const s = M.newGame(), u = s.floors[0].units[0], g = M.shiftInfo(u, 0).goal; for (let i = 1; i < 7; i++) { M.startShift(0, 0); assert.equal(M.S.shift.goal, M.shiftInfo(u, 0).goal); wait(M.S.shift, 60); assert.equal(M.endShift().win, false); assert.equal(M.shiftInfo(u, 0).goal, g - Math.min(7, 2 * i)); } assert.equal(u.stars, 0);
  const n = s.stats.shifts; M.startShift(0, 0); M.quitShift(); assert.equal(s.stats.shifts, n); assert.equal(M.startShift(0, 5).ok, false);
});
test('nâng cấp và tuyển người làm ca dễ hơn, không tiêu quá tiền', () => {
  const s = M.newGame(), u = s.floors[0].units[0]; s.money = 0; assert.equal(M.upgrade(0, 0, 'machine').ok, false); assert.equal(M.hireCrew(0, 0).ok, false); s.money = 1e9; const t = M.shiftInfo(u, 0).time, p = M.price(u, 0);
  for (const x of ['machine', 'seats', 'decor']) for (let i = 0; i < 9; i++) M.upgrade(0, 0, x); assert.deepEqual(u.up, { machine: 5, seats: 5, decor: 5 }); assert.equal(M.shiftInfo(u, 0).time, t + 15); assert.ok(M.price(u, 0) > p * 1.45); M.startShift(0, 0); assert.equal(M.S.shift.dur, t + 15); M.quitShift();
});
test('xây tầng cần 10 sao ở tầng dưới, đủ tiền và đủ thời gian; tầng cao đông khách hơn', () => {
  const s = M.newGame(); s.money = 1e6; assert.equal(M.buildFloor(1, 'food').ok, false); assert.match(M.floorLock(1), /10 sao/); fill(0, 4); stars(0, 9); assert.notEqual(M.floorLock(1), '');
  stars(0, 10); s.money = 30000; assert.equal(M.floorLock(1), ''); assert.ok(M.buildFloor(1, 'food').ok); assert.equal(s.money, 30000 - D.FLOORS[1].cost); assert.equal(M.openShop(1, 0, 'tea').ok, false); run(D.FLOORS[1].time + 1); assert.equal(s.floors[1].state, 'open');
  s.money = 1e5; assert.ok(M.openShop(1, 0, 'apple').ok); assert.equal(M.openShop(1, 1, 'apple').ok, false); assert.ok(M.shiftInfo(s.floors[1].units[0], 1).goal > D.LEVELS[0].goal.market);
});
test('đủ 5 tầng và 60 sao mới mở chi nhánh, giá bán cao hơn, Sổ mèo giữ nguyên', () => {
  let s = M.newGame(1, 'Mèo Mart'); s.money = 1e9; const p0 = M.price(s.floors[0].units[0], 0); assert.equal(M.newBranch().ok, false); fill(0, 10); stars(0, 12);
  for (let i = 1; i < 5; i++) { assert.ok(M.buildFloor(i, 'food').ok); s.floors[i].left = 0; M.tick(.01); fill(i, 10); stars(i, i < 4 ? 12 : 11); } assert.equal(M.branchReady(), false); stars(4, 12); assert.ok(M.branchReady());
  s.sound = false; s.book = { mup: 3 }; assert.equal(M.newBranch(0).ok, false); assert.ok(M.newBranch(3).ok); s = M.S.s; assert.deepEqual([s.branch, s.money, s.name, s.mgr, s.sound, M.totalStars(), M.city(), s.book], [2, D.START_MONEY, 'Mèo Mart', 1, false, 0, 'Đà Lạt', { mup: 3 }]); assert.ok(M.price(s.floors[0].units[0], 0) > p0 * 1.4);
});
test('đông khách ×2: chỉ có sau ca đầu, chơi xong thì đổi tiệm', () => {
  const s = M.newGame(); run(5); assert.equal(s.rush, null); s.stats.shifts = 1; run(1); assert.ok(s.rush); const i = s.rush.unit; assert.ok(M.shiftInfo(s.floors[0].units[i], 0).x2); M.startShift(0, i); assert.equal(M.S.shift.mult, 2); play(M.S.shift); M.endShift(); assert.equal(s.rush, null); run(25); assert.notEqual(s.rush.unit, i);
});
test('khách quý: chỉ ghé khi đủ tiệm, cặp thì phải đứng sát nhau', () => {
  const s = M.newGame(); assert.equal(M.guestSpot(0, M.guestDef('mup')), 0); assert.equal(M.guestSpot(0, M.guestDef('doi2')), -1); assert.equal(M.guestSpot(0, M.guestDef('dn1')), -1); assert.equal(M.guestFor(0, 0, () => 0).id, 'mup'); s.book.mup = D.GUEST_HEARTS; assert.equal(M.guestFor(0, 0, () => 0), null);
  s.money = 1e6; M.openShop(0, 2, 'flower'); s.book = {}; const ids = [0, .3, .5].map(v => M.guestFor(0, 2, (n => () => n++ ? v : 0)(0))?.id); assert.ok(ids.includes('doi2'), ids.join());
});
test('bản lưu cũ: giữ tiền, tầng, tiệm, sổ; hoàn xu cho thứ đã bỏ', () => {
  for (const rules of [undefined, 2]) {
    const s = M.newGame(); s.floors.forEach(f => { f.units.length = 6; f.units.forEach(u => { if (u) { delete u.crew; delete u.stars; Object.assign(u, { cash: 50, up: { machine: 2, seats: 1, decor: 0, till: 1 } }); } }); }); delete s.rules; if (rules) s.rules = rules;
    Object.assign(s, { money: 1000, book: { mup: 2 }, staff: [{ role: 'cashier', floor: 0 }, { role: 'baker', floor: 1 }], event: { id: 'lift', t: 3 }, ads: 2 }); s.floors[1].state = 'open'; s.floors[1].theme = 'food';
    const raw = JSON.stringify(s); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} }; assert.equal(M.load(), true); const d = M.S.s;
    assert.deepEqual([d.rules, d.money, d.book.mup, d.floors[1].state, d.staff, d.event], [3, 1000 + 18000 + 100 + 5000, 2, 'open', undefined, undefined]); assert.equal(d.floors[0].units.length, D.UNITS); assert.deepEqual([d.floors[0].units[0].crew, d.floors[0].units[0].stars, d.floors[0].units[0].up], [1, 0, { machine: 2, seats: 1, decor: 0 }]); run(20); assert.ok(Number.isFinite(d.money)); M.startShift(0, 0); play(M.S.shift); assert.ok(M.endShift().win); delete globalThis.localStorage;
  }
});
test('tiệm tự bán lặt vặt, tiền vào ví luôn và ít hơn hẳn đứng ca', () => {
  const s = M.newGame(), m = s.money; run(120); const idle = (s.money - m) / 120; assert.ok(idle > 0); M.startShift(0, 0); play(M.S.shift, .9); assert.ok(M.S.shift.coins / M.S.shift.dur > idle * 5); M.quitShift(); s.rate = 10; s.saved = Date.now() - 100 * 3600e3; assert.equal(M.offline(), 72000);
});
test('chạy lâu với đủ 5 tầng không lỗi, hàng chờ không kẹt', () => {
  const s = M.newGame(); s.money = 1e9; fill(0, 10);
  for (let i = 1; i < 5; i++) { stars(i - 1, 10); assert.ok(M.buildFloor(i, ['', 'food', 'fashion', 'fun', 'food'][i]).ok); s.floors[i].left = 0; run(.1); fill(i, 10); }
  for (let d = 0; d < 6; d++) { const e = s.floors.map(f => f.units.reduce((n, u) => n + u.served, 0)); run(120); s.floors.forEach((f, i) => assert.ok(f.units.reduce((n, u) => n + u.served, 0) > e[i])); assert.ok(Number.isFinite(s.money + s.rate)); }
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
  const s = M.newGame(); s.money = 1e6; 
  M.enter(0); assert.equal(M.S.room.crew.length, 1); assert.ok(M.hireCrew(0, 0).ok); assert.ok(M.hireCrew(0, 0).ok); assert.equal(M.hireCrew(0, 0).ok, false);
  assert.equal(M.S.room.crew.length, 3); run(40); M.exitRoom(); assert.equal(M.S.room, null);
});
test('hai dãy tiệm sát vách nhau, không hở và không chồng', () => {
  const { sx, sy, cx, flat } = D.MALL;
  for (const side of [-1, 1]) { const row = D.SLOTS.filter(q => q.side === side); assert.equal(row.length, 5); row.forEach((q, i) => { assert.equal(q.k, i); assert.equal(Math.abs(q.x - cx) - sx / 2, flat + i * sx); if (i) assert.equal(q.y - row[i - 1].y, sy); }); }
});
test('tầng trên không ai đi ra từ cổng trệt', () => {
  const s = M.newGame(); s.money = 1e6; fill(0, 10); stars(0, 10); M.buildFloor(1, 'food'); s.floors[1].left = 0; M.tick(.1); ['tea', 'pizza', 'sushi', 'juice'].forEach((x, i) => M.openShop(1, i, x)); s.floors[0].units.fill(null);
  for (let i = 0; i < 900; i++) { M.tick(.1); for (const c of M.S.crowd[1].cats) if (c.room < 0) assert.ok(c.y < D.MALL.yb + 1200); }
});
test('tạm dừng: khách đứng yên, việc xây tầng vẫn chạy', () => {
  const s = M.newGame(); s.money = 1e6; fill(0, 10); stars(0, 10); run(20); M.buildFloor(1, 'food'); const left = s.floors[1].left, pos = JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y]));
  M.startShift(0, 0); const t = M.S.shift.t; for (let i = 0; i < 50; i++) M.tick(.1, true); assert.equal(M.S.shift.t, t); M.quitShift();
  assert.equal(JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y])), pos); assert.ok(Math.abs(left - 5 - s.floors[1].left) < 1e-6);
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
test('quà mỗi ngày: một lần một ngày, liên tiếp thì lớn dần, ngày 7 có mèo quà', () => {
  const s = M.newGame(); assert.equal(M.giftReady(), false); s.gift = { day: '', streak: 0 };
  let last = 0; for (let d = 1; d <= 7; d++) { const day = `2027-01-0${d}`, m = s.money, r = M.claimGift(day); assert.equal(r.n, d); assert.ok(r.coins > last); last = r.coins; assert.equal(s.money, m + r.coins); assert.equal(M.claimGift(day).ok, false); assert.equal(!!r.guest, d === 7); }
  assert.equal(M.bookCount(), 1); assert.equal(M.giftDay('2027-01-20'), 1);
});
