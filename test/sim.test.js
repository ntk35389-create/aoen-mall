import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/sim.js';
import * as D from '../js/data.js';
import { CARDS, DIR, DIR_AT } from '../js/choices.js';
import { SHOP } from '../js/data.js';
import * as K from '../js/market.js';
import { DISH, FIT, FITS, JOBS } from '../js/menu.js';
const run = sec => { for (let t = 0; t < sec; t += .1) M.tick(.1); };

const fill = (fl, n) => { const f = M.S.s.floors[fl]; let k = 0; for (const x of Object.values(SHOP).sort((a, b) => (b.theme === f.theme) - (a.theme === f.theme))) { if (f.units.filter(Boolean).length >= n) return; if (f.units.some(u => u && u.id === x.id)) continue; while (f.units[k]) k++; assert.ok(M.openShop(fl, k, x.id).ok); } };

// Chạy tới hết ngày hiện tại; gặp tình huống thì chọn lựa chọn thứ pick.
const nextDay = (pick = 0) => { const d = M.S.s.day; for (let n = 0; M.S.s.day === d && n < 5000; n++) { if (M.S.s.ask) answer(pick); M.tick(.1); } assert.equal(M.S.s.day, d + 1); };
const answer = pick => { const o = M.card().o; for (const i of [Math.min(pick, o.length - 1), 0, 1, 2, 3]) if (o[i]) return M.decide(i); };
const calm = s => { s.askIn = 1e9; }; // tắt tình huống để đo riêng dòng tiền

test('mọi tình huống có 3 hoặc 4 lựa chọn, hậu quả đều là loại đã biết, việc nối tiếp có thật', () => {
  const known = new Set(['m', 'q', 'h', 'w', 'p', 't', 's', 'g', 'days', 'd', 'loan', 'later', 'crew', 'r', 'perm', 'clear']);
  for (const [id, c] of Object.entries(CARDS)) {
    assert.ok(c.o.length >= 3 && c.o.length <= 4, id); assert.ok(c.t && c.d && c.who.length === 2, id);
    for (const { t, e } of c.o) { assert.ok(t.length < 40, t); for (const k in e) assert.ok(known.has(k), `${id} ${k}`); if (e.d) assert.ok(DIR[e.d[0]], id); if (e.later) assert.ok(CARDS[e.later[1]].link, id); if (e.days) assert.ok(e.p || e.t || e.s || e.g || e.h || e.w, id); if (e.r) assert.ok(e.perm, id); }
  }
});
test('không lựa chọn nào hơn hẳn mọi lựa chọn khác trong cùng tình huống', () => {
  const v = e => ({ m: (e.m || 0) + (e.loan ? -.1 : 0), q: e.q || 0, h: e.h || 0, w: e.w || 0, p: e.p || 0, t: e.t || 0, s: -(e.s || 0), g: -(e.g || 0), r: -(e.r || 0) });
  for (const [id, c] of Object.entries(CARDS)) if (!c.o.some(x => x.e.loan)) c.o.forEach((a, i) => { if (a.e.d || a.e.later || a.e.crew || a.e.loan) return; const A = v(a.e), best = c.o.every((b, j) => i === j || Object.entries(v(b.e)).every(([k, x]) => A[k] >= x)); assert.ok(!best, `${id}: ${a.t}`); });
});
test('trung tâm tự bán hàng, cuối ngày trả lương và tiền nhập hàng', () => {
  const s = M.newGame(); M.warm(); calm(s); const m = s.money; run(D.DAY - 1); assert.equal(s.day, 1); assert.ok(s.today.sold > 0 && s.today.goods > 0); assert.equal(s.money, m + s.today.sold);
  const b = M.bills(); assert.equal(b.wages, 2 * 0 + s.floors[0].units.filter(Boolean).reduce((n, u) => n + M.wage(u, 0), 0)); assert.equal(b.land, M.rent()); assert.ok(b.land > 0); assert.equal(b.total, b.wages + b.goods + b.land); run(1.5); assert.equal(s.day, 2); assert.ok(s.money < m + s.stats.earned); assert.equal(s.hist.length, 1);
});
test('cứ 5 ngày đóng thuế một lần trên phần lãi, lỗ thì không phải đóng', () => {
  const s = M.newGame(); calm(s); s.day = 4; assert.equal(M.taxLeft(), 1); assert.equal(M.bills().taxNow, 0); s.day = 5; s.profit = 10000; assert.equal(M.taxLeft(), 0); assert.ok(M.bills().taxNow > 1000); nextDay(); assert.equal(s.profit, 0); assert.equal(M.taxLeft(), 4);
  s.day = 10; s.profit = -50000; assert.equal(M.bills().taxNow, 0);
});
test('thiếu tiền thì hỏi cách xoay, ngày mới chỉ bắt đầu sau khi chọn', () => {
  for (let i = 0; i < 4; i++) {
    const s = M.newGame(); calm(s); s.money = 5e4; M.openShop(0, 2, 'coffee'); M.openShop(0, 3, 'flower'); s.loans = [{ n: 3000, due: 1 }]; s.clock = D.DAY - .05; s.money = 500; M.tick(.1); assert.equal(s.ask, 'short'); assert.equal(s.day, 1); const need = s.short; assert.ok(need > 0);
    M.tick(5); assert.equal(s.day, 1); assert.equal(M.card().o.length, 4); const was = { mood: s.mood, q: s.q, n: M.shopCount() }; assert.ok(M.decide(i).ok); assert.equal(s.day, 2); assert.equal(s.ask, null); assert.ok(s.money >= 0);
    if (i === 0) { assert.equal(s.loans.length, 1); assert.ok(s.loans[0].n > need && s.loans[0].due === 1 + D.RESCUE.days); } if (i === 1) assert.ok(s.mood < was.mood - 8); if (i === 2) assert.ok(s.q < was.q); if (i === 3) assert.equal(M.shopCount(), was.n - 1);
  }
});
test('vay thì tới hạn phải trả cả lãi', () => {
  const s = M.newGame(); calm(s); s.ask = 'bank'; const m = s.money; M.decide(1); const got = s.money - m, l = s.loans[0]; assert.ok(got > 0 && l.n > got * 1.15); assert.equal(M.bills().loans, 0); s.day = l.due; assert.equal(M.bills().loans, l.n); s.money = 1e6; calm(s); nextDay(); assert.equal(s.loans.length, 0);
});
test('có bốn tiệm thì được hỏi bán hàng kiểu nào, chỉ hỏi một lần', () => {
  const s = M.newGame(); s.money = 1e6; assert.notEqual(M.nextCard(), 'four'); fill(0, 4); assert.equal(M.nextCard(), 'four'); s.ask = 'four'; const p = M.rate('p'), t = M.rate('t'), q = s.q; M.decide(0); assert.ok(M.rate('p') > p && M.rate('t') < t && s.q > q); assert.equal(s.dir.lux, 2); s.day += 100; for (let i = 0; i < 60; i++) assert.notEqual(M.nextCard(), 'four');
});
test('tác dụng có hạn thì hết, chuyện hẹn trước thì tới đúng ngày', () => {
  const s = M.newGame(); s.ask = 'rain'; M.decide(2); calm(s); assert.ok(M.rate('t') < .9); for (let i = 0; i < 3; i++) nextDay(); assert.equal(M.rate('t'), 1); assert.equal(s.temp.length, 0);
  s.ask = 'raise'; s.day = 10; M.decide(2); assert.deepEqual(s.later, [{ day: 14, id: 'strike' }]); s.day = 13; assert.notEqual(M.nextCard(), 'strike'); s.day = 14; assert.equal(M.nextCard(), 'strike'); s.ask = 'strike'; M.decide(0); assert.equal(s.later.length, 0);
});
test('không đủ xu thì vẫn chọn được, phần thiếu thành khoản vay có hạn trả', () => {
  const s = M.newGame(); s.money = 100; s.ask = 'seven'; const i = CARDS.seven.o.findIndex(x => x.e.m < 0), miss = M.lack(CARDS.seven.o[i].e); assert.ok(miss > 0); assert.ok(M.decide(i).ok); assert.ok(s.money >= 0 && s.money < 1); assert.equal(s.loans[0].n, M.debt(miss)); assert.ok(s.loans[0].n > miss);
  for (const id in CARDS) CARDS[id].o.forEach((x, k) => { const g = M.newGame(); g.money = 0; g.ask = id; assert.ok(M.decide(k).ok, id); assert.ok(g.money >= 0, id); });
});
test('đi sâu một hướng thì lên cấp và có lợi thế riêng', () => {
  const s = M.newGame(), u = s.floors[0].units[0], base = { p: M.price(u, 0), t: M.traffic(), g: M.goods(u, 0), v: M.serveTime(u) }; assert.equal(M.lead().lvl, 0);
  s.dir.lux = DIR_AT[0]; assert.deepEqual([M.lead().id, M.lead().lvl], ['lux', 1]); assert.ok(M.price(u, 0) > base.p); s.dir = { lux: 0, pop: DIR_AT[2], fam: 0, eco: 0 }; assert.equal(M.lead().lvl, 3); assert.ok(M.traffic() > base.t && M.serveTime(u) < base.v); s.dir = { lux: 0, pop: 0, fam: 0, eco: 8 }; assert.ok(M.goods(u, 0) < base.g);
  s.dir = { lux: 1, pop: 0, fam: 0, eco: 0 }; s.ask = 'four'; assert.equal(M.decide(0).up.lvl, 1);
});
test('khách vui và hàng tốt kéo khách tới, giá cao và tiệm quá đông làm khách bớt vui', () => {
  const s = M.newGame(), t0 = M.targets().happy; s.q = 80; assert.ok(M.targets().happy > t0); s.q = 50; s.pol.p = 1.3; assert.ok(M.targets().happy < t0); s.pol.p = 1; s.today.count = 20; s.today.lost = 20; assert.ok(M.targets().happy < t0 - 15); const a = M.traffic(); s.happy = 90; assert.ok(M.traffic() > a);
});
test('nhân viên: tuyển thêm bán nhanh hơn mà tốn lương, cho nghỉ thì buồn, chán quá thì bỏ việc', () => {
  const s = M.newGame(), u = s.floors[0].units[0]; s.money = 1e6; const v = M.serveTime(u), w = M.bills().wages; assert.ok(M.hireCrew(0, 0).ok && M.hireCrew(0, 0).ok); assert.equal(M.hireCrew(0, 0).ok, false); assert.ok(M.serveTime(u) < v); assert.equal(M.bills().wages, w + 2 * M.wage(u, 0)); const m = s.mood; assert.ok(M.fireCrew(0, 0).ok); assert.equal(u.crew, 2); assert.ok(s.mood < m); s.mood = 0; s.pol.g = .7; calm(s); s.temp = [{ id: 'x', e: { t: 1 }, left: 9 }]; nextDay(); assert.equal(u.crew, 1); assert.equal(M.fireCrew(0, 0).ok, false);
});
test('xây tầng cần 6 tiệm ở tầng dưới, đủ tiền và đủ thời gian', () => {
  const s = M.newGame(); calm(s); s.money = 1e6; assert.match(M.floorLock(1), /6 tiệm/); assert.equal(M.buildFloor(1, 'food').ok, false); fill(0, 6); assert.equal(M.floorLock(1), ''); s.money = 100; assert.equal(M.buildFloor(1, 'food').ok, false); s.money = 1e5; assert.ok(M.buildFloor(1, 'food').ok); assert.equal(s.money, 1e5 - D.FLOORS[1].cost); assert.equal(M.openShop(1, 0, 'tea').ok, false); for (let i = 0; i < 210; i++) M.tick(.1, true); assert.equal(s.floors[1].state, 'open'); assert.ok(M.openShop(1, 0, 'tea').ok); assert.equal(M.openShop(1, 1, 'tea').ok, false);
});
test('lên hạng 1 mới mở chi nhánh; Sổ mèo và cài đặt giữ nguyên, sổ sách làm lại', () => {
  let s = M.newGame(1, 'Mèo Mart'); s.money = 1e9; assert.equal(M.newBranch().ok, false); s.beat = 8; s.known = ['cat', 'fit', 'invest']; assert.equal(M.branchReady(), false); s.beat = 9; assert.ok(M.branchReady()); assert.equal(M.rank(), 1);
  const p = M.basePrice({ id: 'apple' }, 0); s.sound = false; s.book = { mup: 3 }; s.dir.lux = 9; s.day = 40; assert.equal(M.newBranch(0).ok, false); assert.ok(M.newBranch(3).ok); s = M.S.s; assert.deepEqual([s.branch, s.money, s.name, s.mgr, s.sound, s.book, s.dir.lux, s.day, M.city()], [2, D.START_MONEY, 'Mèo Mart', 1, false, { mup: 3 }, 0, 1, 'Đà Lạt']); assert.deepEqual([M.rank(), s.known.length, s.goal.need], [10, 3, D.RIVALS[0].val * 1.5]); assert.ok(M.basePrice({ id: 'apple' }, 0) > p * 1.4);
});
test('bản lưu của ba lối chơi cũ đều mở được: giữ tiền, tầng, tiệm, người, sổ; hoàn xu cho thứ đã bỏ', () => {
  for (const rules of [undefined, 2, 3]) {
    const s = M.newGame(), old = { v: 1, mgr: 1, name: 'Cũ', cityId: 0, branch: 1, money: 1000, floor: 0, floors: JSON.parse(JSON.stringify(s.floors)), book: { mup: 2 }, gift: { day: '', streak: 0 }, sound: true, coach: 3, saved: Date.now(), stats: { served: 9 } }; if (rules) old.rules = rules;
    old.floors.forEach(f => { f.units.length = 6; f.units.forEach(u => { if (u) { u.up = { machine: 2, seats: 1, decor: 0 }; u.crew = 2; if (rules === 3) Object.assign(u, { stars: 3, best: 9, heat: 2 }); else Object.assign(u, { cash: 50, up: { ...u.up, till: 1 } }); } }); }); if (rules !== 3) old.staff = [{ role: 'cashier', floor: 0 }, { role: 'baker', floor: 1 }];
    const raw = JSON.stringify(old); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} }; assert.equal(M.load(), true); const d = M.S.s; assert.deepEqual([d.rules, d.money, d.book.mup, d.day, d.staff], [5, rules === 3 ? 1000 : 1000 + 18000 + 100 + 5000, 2, 1, undefined]); assert.equal(d.floors[0].units.length, D.UNITS); const u = d.floors[0].units[0]; assert.deepEqual([u.crew, u.up, u.stars], [2, { machine: 2, seats: 1, decor: 0 }, undefined]); for (let i = 0; i < 4; i++) nextDay(i); assert.ok(Number.isFinite(d.money)); delete globalThis.localStorage;
  }
});
test('đang hỏi thì lưu và mở lại vẫn còn nguyên tình huống', () => {
  let raw; globalThis.localStorage = { getItem: () => raw, setItem: (k, v) => { raw = v; }, removeItem() {} }; const s = M.newGame(); s.ask = 'music'; M.save(); M.newGame(); assert.ok(M.load()); assert.equal(M.S.s.ask, 'music'); assert.equal(M.card().o.length, 4); delete globalThis.localStorage;
});
test('tua nhanh ×3 bán được gấp ba trong cùng thời gian', () => {
  const s = M.newGame(); calm(s); s.speed = 3; run(10); assert.ok(Math.abs(s.clock - 30) < .5); M.tick(1, true); assert.ok(Math.abs(s.clock - 30) < .5);
});
test('vắng mặt thì vẫn có lãi nhưng ít, lỗ thì không bị trừ', () => {
  const s = M.newGame(); s.hist = [1200, 1200]; s.saved = Date.now() - 3600e3; const n = M.offline(); assert.ok(Math.abs(n - 3600) < 20, String(n)); s.saved = Date.now() - 100 * 3600e3; assert.ok(M.offline() <= 14400); s.hist = [-900]; s.saved = Date.now() - 3600e3; assert.equal(M.offline(), 0);
});
test('khách quý tự ghé khi đủ tiệm, cặp thì phải đứng sát nhau', () => {
  const s = M.newGame(); calm(s); assert.equal(M.guestSpot(0, M.guestDef('mup')), 0); assert.equal(M.guestSpot(0, M.guestDef('doi2')), -1); assert.equal(M.guestSpot(0, M.guestDef('dn1')), -1); for (let i = 0; i < 25 && M.bookCount() < 2; i++) { s.money = 1e5; nextDay(); } assert.deepEqual(Object.keys(s.book).sort(), ['bong', 'mup']); assert.ok(M.bookBonus() > 1);
});
test('chơi 60 ngày với lựa chọn bất kỳ, đủ 5 tầng: không lỗi, chỉ số luôn trong khoảng, hàng chờ không kẹt', () => {
  const s = M.newGame(); s.money = 1e9; s.speed = 3; fill(0, 10); for (let i = 1; i < 5; i++) { assert.ok(M.buildFloor(i, ['', 'food', 'fashion', 'fun', 'food'][i]).ok); s.floors[i].left = 0; M.tick(.01, true); fill(i, 10); }
  for (let d = 0; d < 60; d++) { if (d === 30) s.money = 0; const n = s.stats.served; nextDay(d % 4); assert.ok(s.stats.served > n); for (const k of ['happy', 'q', 'mood']) assert.ok(s[k] >= 0 && s[k] <= 100); assert.ok(Number.isFinite(s.money) && s.money >= 0 && s.floors.every(f => f.units.every(u => !u || u.crew >= 1))); }
});

test('khách đi vòng quanh giếng trời, vào tiệm, mua, ngồi ăn, rồi trở ra', () => {
  const s = M.newGame(); M.S.s.floors[0].fit = { seat: 1 }; s.money = 1e6; s.askIn = 1e9; ['coffee', 'flower', 'fish', 'toy', 'tea', 'pizza', 'sushi', 'book'].forEach((x, i) => assert.ok(M.openShop(0, i + 2, x).ok));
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
  const s = M.newGame(); s.money = 1e6; s.askIn = 1e9; fill(0, 10); M.buildFloor(1, 'food'); s.floors[1].left = 0; M.tick(.1); ['tea', 'pizza', 'sushi', 'juice'].forEach((x, i) => M.openShop(1, i, x)); s.floors[0].units.fill(null);
  for (let i = 0; i < 900; i++) { M.tick(.1); for (const c of M.S.crowd[1].cats) if (c.room < 0) assert.ok(c.y < D.MALL.yb + 1200); }
});
test('tạm dừng: khách đứng yên, việc xây tầng vẫn chạy', () => {
  const s = M.newGame(); s.money = 1e6; s.askIn = 1e9; fill(0, 10); run(20); M.buildFloor(1, 'food'); const left = s.floors[1].left, pos = JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y]));
  const t = s.clock; for (let i = 0; i < 50; i++) M.tick(.1, true); assert.equal(s.clock, t);
  assert.equal(JSON.stringify(M.S.crowd[0].cats.map(c => [c.x, c.y])), pos); assert.ok(Math.abs(left - 5 - s.floors[1].left) < 1e-6);
});
test('thiếu tiền thì báo đúng số còn thiếu', () => {
  const s = M.newGame(); s.money = 1000; const r = M.openShop(0, 2, 'coffee'); assert.equal(r.ok, false); assert.equal(r.msg, `Thiếu ${M.fmt(M.shopCost(0, 'coffee') - 1000)} xu`); assert.equal(s.money, 1000);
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

// ---------- đầu tư ----------
test('cổ phiếu: mua bán mất phí, có mức giữ tối đa, mỗi tối có cổ tức, giá lên thì lời', () => {
  const s = M.newGame(); calm(s); s.money = 10000; const v0 = M.value(), r = M.buyStock('food', 2000); assert.ok(r.ok); assert.equal(s.money, 8000); assert.ok(Math.abs(M.held('food') - 2000 * (1 - K.FEE)) < 5); assert.ok(v0 - M.value() < 40); s.mk.co.food.heat *= 1.3; const up = M.sellStock('food'); assert.ok(up.gain > 400); assert.equal(s.mk.hold.food, undefined); assert.equal(M.sellStock('food').ok, false);
  s.money = 1e6; for (let i = 0; i < 40; i++) M.buyStock('fun'); assert.ok(M.held('fun') <= M.value() * K.CAP * 1.02); s.money = 0; assert.equal(M.buyStock('food').ok, false);
});
test('nhu cầu thị trường làm giá bán của tiệm cùng ngành lên xuống, mùa ế thì cả khu bán rẻ đi', () => {
  const s = M.newGame(), u = s.floors[0].units[0], p = M.price(u, 0); s.mk.co.market.heat = 1.4; assert.ok(M.price(u, 0) > p * 1.15); s.mk.co.market.heat = 1; s.mk.season = { dir: -1, left: 2 }; assert.ok(M.price(u, 0) < p * .7);
});
test('thị trường 400 ngày: nhu cầu trong khoảng, tin đúng khoảng 3 trên 4, mùa nào cũng được báo trước', () => {
  const mk = K.newMarket(); let ok = 0, n = 0, slump = 0; for (let d = 0; d < 4000; d++) { const t = mk.news && { ...mk.news }; K.step(mk); if (t) { n++; ok += mk.co[t.k].dir === t.dir; } for (const k of K.KEYS) assert.ok(mk.co[k].heat >= .6 && mk.co[k].heat <= 1.6); slump += mk.season?.dir < 0; } assert.ok(ok / n > .68 && ok / n < .82, String(ok / n)); assert.ok(slump / 4000 > .08 && slump / 4000 < .25);
});
test('hùn vốn: trừ tiền ngay, đúng ngày thì có kết quả, thắng lời và thua lỗ', () => {
  const s = M.newGame(); calm(s); s.money = 5000; s.day = 3; s.ask = 'deal_lend'; const e = M.card().o[2].e.bet; M.decide(2); assert.equal(s.money, 5000 - e.n); assert.equal(s.mk.bets.length, 1); let done = null; M.on((t, d) => { if (t === 'day' && d.done.length && M.S.s === s) done = d.done[0]; }); for (let i = 0; i < e.days; i++) { calm(s); nextDay(); } assert.ok(done); assert.equal(done.got, Math.round(e.n * (done.win ? e.up : e.dn))); assert.equal(s.mk.bets.length, 0);
});
test('leo hạng: đủ giá trị thì vượt đúng một đối thủ, mở thêm phần chơi, không tụt lại; trễ hẹn thì bị phạt và có hẹn mới', () => {
  let s = M.newGame(); s.askIn = 1e6; assert.equal(M.rank(), 10); assert.equal(s.goal.need, D.RIVALS[0].val); M.tick(.1); assert.equal(s.ask, null);
  s.money = 45000; for (const [r, k] of [[9, 'cat'], [8, 'fit'], [7, 'invest']]) { assert.equal(M.has(k), false); M.tick(.1); assert.equal(s.ask, 'rankup'); const c = M.card(); assert.ok(c.t.includes(`hạng ${r}`) && c.part === D.PARTS[k] && c.o.length > 2); assert.equal(M.decide(0).id, 'rankup'); assert.equal(M.rank(), r); assert.ok(M.has(k)); }
  M.tick(.1); assert.equal(s.ask, null); s.money = 0; M.tick(.1); assert.equal(M.rank(), 7); assert.ok(s.goal.need > s.goal.from);
  s = M.newGame(); calm(s); s.day = s.goal.day; s.clock = D.DAY - .05; M.tick(.1); assert.equal(s.day, 11); assert.ok(s.later.some(l => l.id === 'boardbad')); assert.equal(s.goal.day, 20); assert.equal(M.rank(), 10);
  s = M.newGame(); s.askIn = 1e6; s.money = 1e9; for (let i = 0; i < 9; i++) { M.tick(.1); assert.equal(s.ask, 'rankup'); const p = M.rate('p'); M.decide(0); s.day += 50; assert.ok(M.rate('p') > p); } assert.equal(M.rank(), 1); assert.equal(M.rival(), null); assert.equal(s.goal, null); for (let i = 0; i < 3; i++) nextDay(); assert.ok(M.branchReady()); for (const j of JOBS) s.jobs[j.id] = 1; assert.equal(M.nextStep().go, 'branch');
});
test('người mới: mở xong tiệm thứ ba rồi mới có tình huống đầu tiên; mèo vàng, khách quý, đầu tư chờ lên hạng', () => {
  const s = M.newGame(); M.warm(); run(35); assert.equal(s.ask, null); assert.equal(s.luck.n, 0); s.money = 3000; M.openShop(0, 2, 'coffee'); s.askIn = 1; s.clock = 1; run(3); assert.ok(s.ask); assert.ok(!/^deal_|^tip$|^bubble$/.test(s.ask));
});
test('thẻ định hướng luôn chỉ một việc làm được, hoặc nói rõ còn thiếu bao nhiêu', () => {
  const s = M.newGame(); calm(s); assert.deepEqual([M.nextStep().id, M.nextStep().miss], ['s3', 0]); s.money = 0; assert.ok(M.nextStep().miss > 0);
  s.beat = 5; s.known = ['cat', 'fit', 'invest']; for (const j of JOBS) s.jobs[j.id] = 1; const n = M.nextStep(); assert.ok(n.buy && n.t && n.miss > 0 && n.pay > 0); for (let b = 0; b < 9; b++) { s.beat = b; s.jobs = {}; assert.ok(M.nextStep().t); assert.ok(JOBS.some(j => j.ch === b)); }
});
test('bản lưu 1.3: xếp hạng theo giá trị đang có, phần nào cũng mở sẵn, không dồn thưởng', () => {
  const s = M.newGame(); s.money = 50000; const old = JSON.parse(JSON.stringify(s)); delete old.beat; delete old.known; delete old.seen; old.wins = 2; old.goal = { day: 5, from: 1, need: 2 }; const raw = JSON.stringify(old); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} };
  assert.ok(M.load()); const d = M.S.s; assert.equal(M.rank(), 7); assert.ok(['cat', 'fit', 'invest'].every(M.has)); assert.equal(d.goal.need, D.RIVALS[3].val); d.askIn = 1e6; M.tick(.1); assert.equal(d.ask, null); delete globalThis.localStorage;
});
test('bán lại tiệm được một phần giá, luôn giữ ít nhất hai tiệm', () => {
  const s = M.newGame(); assert.equal(M.sellShop(0, 0).ok, false); s.money = 1e5; fill(0, 4); const v = M.value(), m = s.money, r = M.sellShop(0, 2); assert.ok(r.ok && s.money === m + r.n && r.n > 0); assert.ok(M.value() < v); assert.equal(s.floors[0].units[2], null);
});
test('để yên hai tiệm thì về sau lỗ, nợ quá tài sản thì có người cứu, không bị kẹt', () => {
  const s = M.newGame(); s.day = 40; s.money = 300; for (let i = 0; i < 25; i++) nextDay(3); assert.ok(s.hist.filter(x => x < 0).length >= 4); assert.ok(s.asked.broke !== undefined || M.value() >= 0);
});
test('bản lưu 1.1 mở được: giữ nguyên ngày, tiền, hướng đi, có thêm thị trường và mục tiêu', () => {
  const s = M.newGame(); s.money = 7777; s.day = 12; s.dir.pop = 5; const old = JSON.parse(JSON.stringify(s)); for (const k of ['mk', 'goal', 'perk', 'wins']) delete old[k]; old.rules = 4; old.clock = 58; old.ask = 'short'; const raw = JSON.stringify(old); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} }; assert.ok(M.load()); const d = M.S.s; assert.deepEqual([d.rules, d.money, d.day, d.dir.pop, d.ask], [5, 7777, 12, 5, null]); assert.ok(d.goal.day === 21 && d.mk.co.food && d.clock < D.DAY); for (let i = 0; i < 3; i++) nextDay(i); delete globalThis.localStorage;
});
test('bán cổ phiếu hay bán tiệm mà vẫn chưa đủ trả thì phần còn lại thành nợ, không được xoá', () => {
  const s = M.newGame(); calm(s); s.money = 1000; M.buyStock('food', 300); s.money = 200; s.loans = [{ n: 4000, due: 1 }]; s.clock = D.DAY - .05; M.tick(.1); assert.equal(s.ask, 'short'); const o = M.card().o, i = o.findIndex(x => x.e.dump); assert.ok(i >= 0 && o[i].e.rest > 1000); M.decide(i); assert.equal(s.day, 2); assert.equal(s.loans.length, 1); assert.ok(s.loans[0].n > o[i].e.rest); assert.equal(M.stocks(), 0);
});

// ---------- món mới, đồ sảnh, việc nên làm ----------
test('mỗi tiệm có đúng ba món, tên không trùng nhau', () => {
  assert.deepEqual(Object.keys(DISH).sort(), Object.keys(SHOP).sort()); const l = Object.values(DISH).flat(); assert.equal(l.length, 72); assert.equal(new Set(l).size, 72); for (const x of Object.values(DISH)) assert.equal(x.length, 3);
});
test('mèo vàng: khách mua đủ thì cho chọn một trong ba món, chọn xong gom lại từ đầu, lấy hết 72 món thì thôi', () => {
  const s = M.newGame(); s.known = ['cat']; M.warm(); calm(s); for (let i = 0; i < 6 && !M.luckReady(); i++) nextDay(); assert.ok(M.luckReady()); assert.equal(s.luck.pick.length, 3); assert.equal(new Set(s.luck.pick.map(o => o[1])).size, 3); for (const [id] of s.luck.pick) assert.ok(['apple', 'donut'].includes(id));
  const [id, k] = s.luck.pick[0], u = s.floors[0].units.find(x => x.id === id), p = M.price(u, 0); assert.ok(M.dishGain(id, k) > 0); const r = M.takeDish(0); assert.ok(r.ok && M.knows(id, k) && M.price(u, 0) > p); assert.equal(M.luckReady(), false); assert.equal(s.luck.n, 0); assert.equal(M.takeDish(0).ok, false);
  s.menu = Object.fromEntries(Object.keys(SHOP).map(x => [x, [0, 1, 2]])); s.luck.n = s.luck.need; for (let i = 0; i < 2; i++) nextDay(); assert.equal(M.luckReady(), false); assert.ok(M.targets().happy <= 98);
});
test('đồ sảnh: trừ tiền, mỗi bộ có tác dụng, mua một lần, giá trị công ty không tụt', () => {
  const s = M.newGame(); calm(s); s.money = 1e5; fill(0, 6); const u = s.floors[0].units[0], v = M.value(), p = M.price(u, 0), h = M.targets().happy, c = M.pull(0); for (const k of FITS) { assert.equal(M.hasProp(0, FIT[k].k[0]), false); const m = s.money, g = M.fitGain(0, k); assert.ok(g > 0, k); assert.equal(s.floors[0].fit[k], undefined); assert.ok(M.buyFit(0, k).ok); assert.equal(s.money, m - M.fitCost(0, k)); assert.ok(M.hasProp(0, FIT[k].k[0])); assert.equal(M.buyFit(0, k).ok, false); }
  assert.equal(M.value(), v); assert.ok(M.price(u, 0) > p && M.targets().happy > h && M.pull(0) > c); assert.equal(M.buyFit(1, 'tree').ok, false); assert.ok(M.hasProp(0, 'luckyfount'));
});
test('việc nên làm: xong thì nhận thưởng một lần, việc xong đứng đầu', () => {
  const s = M.newGame(); calm(s); assert.equal(M.todo().length, 2); s.beat = 3; assert.equal(M.todo(1)[0].id, 's3'); assert.equal(M.claimJob('s3').ok, false); s.money = 1e5; M.openShop(0, 2, 'coffee'); M.buyStock('food', 500); const t = M.todo(3); assert.ok(t[0].done && t[0].id === 's3' && t.some(j => j.id === 'stock' && j.done)); const m = s.money, r = M.claimJob('s3'); assert.ok(r.ok && s.money === m + r.coins); assert.equal(M.claimJob('s3').ok, false);
  assert.equal(new Set(JOBS.map(j => j.id)).size, JOBS.length); for (const j of JOBS) { s.jobs[j.id] = 1; } assert.deepEqual(M.todo(), []);
});
test('bản lưu 1.2: sảnh giữ nguyên đồ, tầng chưa xây thì trống, việc đã xong không trả thưởng dồn', () => {
  const s = M.newGame(); s.money = 1e6; fill(0, 6); const old = JSON.parse(JSON.stringify(s)); for (const k of ['menu', 'luck', 'jobs', 'did']) delete old[k]; old.floors.forEach(f => { delete f.fit; }); old.money = 5000; const raw = JSON.stringify(old); globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} }; assert.ok(M.load()); const d = M.S.s; assert.equal(d.money, 5000); assert.deepEqual(Object.keys(d.floors[0].fit).sort(), [...FITS].sort()); assert.deepEqual(d.floors[1].fit, {}); assert.ok(d.jobs.s6 && !d.jobs.f2 && !M.todo().some(j => j.done)); for (let i = 0; i < 2; i++) nextDay(i); delete globalThis.localStorage;
});
test('khách trên sảnh luôn có điều để nói', () => { const s = M.newGame(); s.known = ['invest']; M.warm(); for (const c of M.S.crowd[0].cats) { const t = M.thought(c); assert.ok(t.length > 5 && t.length < 60 && !/undefined/.test(t), t); } s.mk.news = { k: 'food', dir: 1, t: 'x' }; assert.ok(Array.from({ length: 80 }, () => M.thought({})).some(t => t.includes('Ẩm thực'))); });
