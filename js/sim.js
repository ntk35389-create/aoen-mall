// Mô phỏng trung tâm thương mại. Không đụng tới giao diện, nên chạy được cả trong Node để kiểm thử.
import * as D from './data.js';
import { CARDS, DIR_AT } from './choices.js';
import * as K from './market.js';
import { DISH, KIND, HAPPY_MAX, FIT, FITS, FIT_MULT, setOf, JOBS } from './menu.js';

export const KEY = 'meo-mall-save-1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// room: tiệm đang xem bên trong ({ unit, crew }), không lưu lại. say: cả sảnh đang vui hay buồn vì lựa chọn vừa rồi.
export const S = { s: null, crowd: [], fx: [], say: null, room: null, cam: null, listeners: [] };
export const on = fn => S.listeners.push(fn);
const emit = (type, data) => S.listeners.forEach(f => f(type, data));

const newFloor = () => ({ state: 'none', theme: null, units: Array(D.UNITS).fill(null), left: 0, total: 0, fit: {} });
const newShop = id => ({ id, up: { machine: 0, seats: 0, decor: 0 }, crew: 1, today: 0, last: 0, served: 0 });

export function newGame(mgr = 0, name = 'AOEN Mall') {
  const floors = D.FLOORS.map(newFloor);
  floors[0].state = 'open'; floors[0].theme = 'market';
  floors[0].units[0] = newShop('apple'); floors[0].units[1] = newShop('donut');
  S.s = {
    v: 1, rules: 5, mgr, name, branch: 1, cityId: 0, book: {}, gift: { day: today(), streak: 0 }, money: D.START_MONEY, floor: 0,
    floors, stats: { served: 0, earned: 0 }, sound: true, saved: Date.now(), ...newBooks(), menu: {}, luck: { n: 0, need: 10 }, jobs: {}, did: {}, known: [], seen: 0,
  };
  setGoal();
  S.say = null; resetCrowd();
  return S.s;
}
/** Sổ sách và chính sách của một trung tâm mới. pol: tỉ lệ lâu dài; temp: tác dụng có hạn; hist: lãi lỗ các ngày qua. */
function newBooks() {
  return { day: 1, clock: 0, speed: 1, q: 50, happy: 55, mood: 60, base: 0, pol: { p: 1, t: 1, s: 1, g: 1 }, temp: [], loans: [], dir: { lux: 0, pop: 0, fam: 0, eco: 0 },
    today: { sold: 0, goods: 0, count: 0, lost: 0 }, profit: 0, hist: [], asked: {}, later: [], ask: null, askIn: 14, chosen: 0, perk: { p: 1, t: 1, s: 1, g: 1, r: 1 }, mk: K.newMarket(), goal: null, beat: 0 };
}
/** Bản lưu của các lối chơi cũ: giữ tiền, tầng, tiệm, người và Sổ mèo; những thứ đã bỏ thì hoàn lại xu. Sổ sách bắt đầu từ ngày 1. */
function migrate(d) {
  if (d.rules === 5) return d;
  if (d.rules === 4) { const n = newBooks(); return { ...d, rules: 5, clock: Math.min(d.clock, D.DAY - 6), perk: n.perk, mk: n.mk, goal: null, ask: d.ask === 'short' ? null : d.ask }; }
  if (d.rules !== 3) d.money += (d.staff || []).reduce((n, p) => n + 6000 * ((p.floor || 0) + 1), 0);
  for (const f of d.floors) f.units = f.units.map(u => { if (!u) return null; d.money += (u.cash || 0) + 2500 * (u.up.till || 0); const n = newShop(u.id); for (const k in n.up) n.up[k] = u.up[k] || 0; n.crew = u.crew || 1; n.served = u.served || 0; return n; });
  const keep = { v: 1, rules: 5, stats: { served: d.stats?.served || 0, earned: 0 }, branch: d.branch || 1, ...newBooks() };
  for (const k of ['mgr', 'name', 'cityId', 'book', 'gift', 'money', 'floor', 'floors', 'sound', 'calm', 'text', 'saved']) if (d[k] !== undefined) keep[k] = d[k];
  return keep;
}
/** Bản lưu trước 1.3: sảnh nào đang mở thì giữ nguyên đồ đang có, việc đã làm rồi thì coi như xong nhưng không trả thưởng dồn. */
function furnish(s) {
  s.menu ||= {}; s.luck ||= { n: 0, need: 10 }; s.did ||= {}; const old = !s.jobs; s.jobs ||= {};
  for (const f of s.floors) f.fit ||= f.state === 'none' ? {} : Object.fromEntries(FITS.map(k => [k, 1]));
  if (!s.known) { // bản lưu trước 1.4: xếp hạng theo giá trị đang có, phần nào cũng mở sẵn
    s.beat = D.RIVALS.filter(r => value() >= r.val * cityScale()).length; s.known = Object.keys(D.PARTS); s.goal = null; s.later = s.later.filter(l => l.id !== 'boardok'); if (s.ask === 'boardok') s.ask = null;
  }
  if (!s.goal) setGoal();
  if (old) for (const j of JOBS) if (jobDone(j)) s.jobs[j.id] = 1;
}
export function resetCrowd() { S.crowd = D.FLOORS.map(() => ({ cats: [], next: 1, q: Array(D.UNITS).fill(0).map(() => []), rs: Array(D.UNITS).fill(0).map(() => [null, null, null, null]), serve: Array(D.UNITS).fill(0), seats: Array(D.SEATS.length).fill(null) })); S.fx = []; if (S.room) makeCrew(); }

export function save() {
  if (!S.s) return;
  S.s.saved = Date.now(); S.s.inRoom = S.room ? S.room.unit : null; if (S.cam && !S.room) S.s.view = [S.cam.x, S.cam.y, S.cam.z];
  try { localStorage.setItem(KEY, JSON.stringify(S.s)); } catch { /* bộ nhớ đầy hoặc bị chặn */ }
}
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (!d || d.v !== 1 || !Array.isArray(d.floors)) return false;
    for (const f of d.floors) { while (f.units.length < D.UNITS) f.units.push(null); for (const u of f.units) if (u) u.crew ||= 1; } // bản lưu cũ chỉ có 6 ô
    S.s = migrate(d); S.s.book ||= {}; S.s.gift ||= { day: '', streak: 0 }; S.s.cityId ??= (S.s.branch - 1) % D.CITY.length; furnish(S.s); resetCrowd(); return true;
  } catch { return false; }
}
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } S.s = null; };

/** Lãi mỗi ngày gần đây, tính trung bình 5 ngày. */
export const netDay = () => { const h = S.s.hist.slice(-5); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0; };
/** Lúc không mở game trung tâm vẫn bán nhưng chậm hơn nhiều, tối đa 4 giờ. Không có quyết định hay hoá đơn nào khi bạn vắng mặt. */
export function offline(now = Date.now()) {
  const s = S.s, sec = clamp((now - s.saved) / 1000, 0, 4 * 3600);
  advanceBuild(sec);
  if (sec < 60) return 0;
  const got = Math.max(0, Math.round(netDay() / D.DAY * sec / 30 / 10) * 10);
  s.money += got; return got;
}

// ---------- chỉ số ----------
export const branchBonus = () => 1 + .5 * (S.s.branch - 1); // khách thành phố mới chịu chi hơn
export const city = () => D.CITY[S.s.cityId].name;
/** Các ô sát cạnh đang hợp với tiệm ở ô i. Hai ô sát nhau khi cùng một dãy và liền kề. */
export function partners(fl, i) {
  const units = S.s.floors[fl].units, u = units[i]; if (!u) return [];
  return [i - 2, i + 2].filter(k => units[k] && D.likes(u.id).includes(units[k].id));
}
/** Các cặp [ô, ô] đang hợp nhau trên một tầng. */
export const pairsOn = fl => S.s.floors[fl].units.flatMap((u, i) => partners(fl, i).filter(k => k > i).map(k => [i, k]));
export const pairBonus = () => D.PAIR_BONUS * (D.CITY[S.s.cityId].pair || 1);
export const bookCount = () => Object.keys(S.s.book).length;
/** Mèo trong sổ làm cả mall bán đắt hơn, giữ nguyên khi mở chi nhánh. */
export const bookBonus = () => 1 + Object.values(S.s.book).reduce((n, h) => n + D.BOOK_NEW + D.BOOK_HEART * (h - 1), 0);
/** Hướng đang dẫn đầu và cấp của nó: { id, lvl }, chưa rõ hướng thì lvl là 0. */
export function lead() { const [id, n] = Object.entries(S.s.dir).sort((a, b) => b[1] - a[1])[0]; return { id, n, lvl: DIR_AT.filter(v => n >= v).length }; }
const dirBonus = (id, k) => { const l = lead(); return l.id === id ? l.lvl * k : 0; };
/** Tỉ lệ đang áp dụng, gồm phần lâu dài và phần có hạn. k: p giá, t khách, s tiền hàng, g lương. */
export const rate = k => clamp(S.s.pol[k] * S.s.perk[k] * S.s.temp.reduce((n, e) => n * (1 + (e.e[k] || 0)), 1), .4, 2.4);
/** Giá gốc của một món, chưa tính chính sách. */
export const basePrice = (u, fl) => D.SHOP[u.id].rate / 1.03 * D.FLOOR_PRICE[fl] * branchBonus();
export const price = (u, fl) => Math.round(basePrice(u, fl) * (1 + .08 * u.up.decor) * (S.s.floors[fl].theme === D.SHOP[u.id].theme ? D.MATCH : 1)
  * (1 + pairBonus() * partners(fl, S.s.floors[fl].units.indexOf(u)).length) * (D.CITY[S.s.cityId].hot?.includes(u.id) ? 1.5 : 1) * bookBonus() * K.demand(S.s.mk, D.SHOP[u.id].theme) * (.7 + S.s.q / 166) * rate('p') * (1 + dirBonus('lux', .04) + dirBonus('fam', .05)) * (1 + (knows(u.id, 0) ? KIND[0].p : 0)) * (S.s.floors[fl].fit.lamp ? 1 + FIT.lamp.p : 1));
/** Tiền nhập lại một món vừa bán. */
export const goods = (u, fl) => basePrice(u, fl) * D.GOODS * (.55 + S.s.q / 111) * rate('s') * (1 - dirBonus('eco', .12));
const round10 = n => Math.round(n / 10) * 10;
export const wage = (u, fl) => round10(basePrice(u, fl) * D.WAGE * rate('g'));
/** Mất mấy giây để bán xong một món. */
export const serveTime = u => D.SERVE / (1 + D.CREW_SPEED * (u.crew - 1)) / (1 + .08 * u.up.machine) / (1 + (knows(u.id, 1) ? KIND[1].v : 0)) / (.6 + S.s.mood / 125) / (1 + dirBonus('pop', .17));
/** Đông hay vắng so với bình thường. */
export const traffic = () => (.2 + S.s.happy / 62) * rate('t') * (1 + dirBonus('pop', .17));
/** Đồ trên sảnh của tầng làm khách ghé tầng đó đông hơn. */
export const pull = fl => { const k = S.s.floors[fl].fit; return 1 + (k.seat ? FIT.seat.c : 0) + (k.play ? FIT.play.c : 0); };
export const queueMax = 3;
const each = f => S.s.floors.forEach((F, fl) => F.units.forEach((u, i) => { if (u) f(u, fl, i); }));
const sum = f => { let n = 0; each((u, fl, i) => { n += f(u, fl, i); }); return n; };
export const shopCount = fl => fl === undefined ? sum(() => 1) : S.s.floors[fl].units.filter(Boolean).length;
export const crewCount = () => sum(u => u.crew);
const round100 = n => Math.round(n / 100) * 100;
export const shopCost = (fl, id) => round100(D.SHOP[id].cost * D.FLOOR_MULT[fl]);
export const upCost = (u, id, fl) => { const b = D.UPGRADES.find(x => x.id === id).cost; return round100(b * (D.SHOP[u.id].cost / 8500 * .5 + .5) * Math.pow(1.6, u.up[id]) * D.FLOOR_MULT[fl]); };
export const crewCost = (u, fl) => round100(D.SHOP[u.id].cost * (u.crew > 1 ? .4 : .2) * D.FLOOR_MULT[fl]);

// ---------- hoá đơn cuối ngày ----------
/** Tiền mặt bằng và điện nước: mỗi tầng một khoản, và khu phố càng ngày càng đắt đỏ. */
export const rent = () => { const s = S.s, n = s.floors.reduce((a, f, i) => a + (f.state === 'open' ? D.RENT.floor[i] : 0), 0); return round10((n + D.RENT.day * Math.min(s.day - 1, D.RENT.max)) * s.perk.r); };
export const taxLeft = () => D.TAX_EVERY - 1 - (S.s.day - 1) % D.TAX_EVERY; // 0: tối nay đóng thuế
/** Tối nay phải trả những gì. tax: số thuế tạm tính tới lúc này, chỉ cộng vào tổng khi đến kỳ. */
export function bills() {
  const s = S.s, wages = sum((u, fl) => u.crew * wage(u, fl)), g = Math.round(s.today.goods), loans = s.loans.filter(l => l.due <= s.day).reduce((n, l) => n + l.n, 0), land = rent();
  const tax = Math.max(0, Math.round((s.profit + s.today.sold - g - wages - land) * D.TAX)), due = taxLeft() === 0;
  return { goods: g, wages, land, loans, tax, taxNow: due ? tax : 0, total: g + wages + land + loans + (due ? tax : 0) };
}
/** Ước tính tới tối: đầu ngày dựa vào mức bán bình thường, càng về tối càng dựa vào số đã bán. */
export function forecast() {
  const s = S.s, b = bills(), p = clamp(s.clock / D.DAY, 0, 1), last = s.today.sold, more = (dayGross() * (1 - p) + last) * (1 - p), ratio = last > 0 ? s.today.goods / last : D.GOODS;
  return { ...b, more, end: s.money + more - (b.total + more * ratio) };
}
/** Doanh thu một ngày bình thường, dùng để đo các khoản trong tình huống. */
export const dayGross = () => Math.max(1200, sum(shopGross));
/** Một tiệm bán được khoảng bao nhiêu mỗi ngày với lượng khách hiện tại. */
const shopGross = (u, fl) => { const want = 5.6 * D.DAY / 60 * traffic() * pull(fl); return price(u, fl) * .84 * want / Math.cbrt(1 + (want * serveTime(u) / D.DAY) ** 3); };
/** Lãi mỗi ngày của một tiệm, chưa tính mặt bằng và thuế. */
export const shopNet = (u, fl) => { const g = shopGross(u, fl); return g * (1 - goods(u, fl) / price(u, fl)) - u.crew * wage(u, fl); };
/** Ước tính cho tiệm chưa mở. */
export const planNet = (fl, id) => shopNet(newShop(id), fl);
/** Lãi ước tính mỗi ngày của cả trung tâm, dùng để cho thấy một lựa chọn vừa đổi được gì. */
export const estNet = () => Math.round(sum(shopNet) - rent());

// ---------- giá trị công ty ----------
/** Tiền, tiệm, tầng, nâng cấp, cổ phiếu và vốn đang góp, trừ nợ. Mở tiệm không làm giá trị tụt: tiền chỉ đổi thành tài sản. */
export function value() {
  const s = S.s; let n = s.money + K.stocks(s.mk) + s.mk.bets.reduce((a, b) => a + b.n, 0) - s.loans.reduce((a, l) => a + l.n, 0);
  s.floors.forEach((f, i) => { if (f.state !== 'none') n += D.FLOORS[i].cost; for (const k in f.fit) n += fitCost(i, k); });
  each((u, fl) => { n += shopCost(fl, u.id); for (const id in u.up) for (let k = 0; k < u.up[id]; k++) n += upCost({ id: u.id, up: { [id]: k } }, id, fl); }); return Math.round(n);
}
const cityScale = () => 1 + .5 * (S.s.branch - 1);
/** Hạng trong thành phố: 10 là chót, 1 là nhất. */
export const rank = () => D.RIVALS.length + 1 - S.s.beat;
/** Đối thủ ngay phía trên; không còn ai thì null. Vượt rồi là qua hẳn, không bị tụt lại. */
export const rival = () => D.RIVALS[S.s.beat] || null;
export const rivalValue = i => D.RIVALS[i].val * cityScale();
/** Phần chơi k đã mở chưa. Đã mở một lần thì sang thành phố khác vẫn có. */
export const has = k => S.s.known.includes(k);
/** Hẹn với cổ đông: phải vượt đối thủ kế tiếp trước cuối ngày goal.day. from: vạch xuất phát của thanh tiến độ. */
function setGoal() { const s = S.s, r = rival(); s.goal = r ? { day: s.day + r.days - 1, from: s.beat ? Math.min(rivalValue(s.beat - 1), value()) : Math.min(5000, value()), need: rivalValue(s.beat) } : null; }
function climb() { const s = S.s, r = rival(); if (!r) return; if (r.open && !has(r.open)) s.known.push(r.open); s.beat++; setGoal(); }
/** Bán lại một tiệm: được một phần giá mở, ngành đang chuộng thì được giá hơn. */
export const resale = (u, fl) => round100(shopCost(fl, u.id) * D.RESALE * K.demand(S.s.mk, D.SHOP[u.id].theme));
export function sellShop(fl, i) {
  const u = S.s.floors[fl].units[i]; if (!u) return fail('Chưa có tiệm'); if (shopCount() < 3) return fail('Cần giữ lại ít nhất 2 tiệm');
  const n = resale(u, fl); S.s.floors[fl].units[i] = null; S.s.money += n; clearUnit(fl, i); save(); return { ok: true, n };
}

// ---------- cổ phiếu ----------
export const quote = k => K.quote(S.s.mk, k), held = k => K.held(S.s.mk, k), stocks = () => K.stocks(S.s.mk), heat = k => K.demand(S.s.mk, k);
/** Mỗi lần mua khoảng một phần năm số tiền đang có, làm tròn, không quá mức cho phép với một công ty. */
export function lotSize(k) { const s = S.s, room = Math.max(0, value() * K.CAP - held(k)), n = Math.min(s.money, room, Math.max(500, s.money * .2)), r = n >= 20000 ? 5000 : n >= 5000 ? 1000 : n >= 1000 ? 500 : 100; return Math.floor(n / r) * r; }
export function buyStock(k, n = lotSize(k)) { if (!K.CO[k]) return fail('Không có công ty này'); if (n < 100) return fail(S.s.money < 100 ? 'Không đủ xu để mua' : 'Đã giữ đủ nhiều công ty này rồi'); if (!pay(n)) return poor(n); K.buy(S.s.mk, k, n); S.s.did.stock = 1; save(); return { ok: true, n }; }
export function sellStock(k, part = 1) { if (!S.s.mk.hold[k]) return fail('Chưa giữ công ty này'); const cost = S.s.mk.hold[k].cost * part, n = K.sell(S.s.mk, k, part); S.s.money += n; save(); return { ok: true, n, gain: Math.round(n - cost) }; }

// ---------- xây tiếp ----------
export const branchReady = () => !rival();
/** Vì sao chưa xây được tầng i; chuỗi rỗng nghĩa là xây được. */
export function floorLock(i) {
  if (!i) return ''; if (S.s.floors[i - 1].state !== 'open') return `Cần xây xong tầng ${i} trước`;
  return shopCount(i - 1) < D.SHOPS_NEXT ? `Tầng ${i} cần ${D.SHOPS_NEXT} tiệm, đang có ${shopCount(i - 1)}` : '';
}

// ---------- hành động của người chơi ----------
const fail = msg => ({ ok: false, msg });
const ok = (msg) => { save(); return { ok: true, msg }; };
const poor = n => fail(`Thiếu ${fmt(n - S.s.money)} xu`);
const pay = n => { if (S.s.money < n) return false; S.s.money -= n; return true; };

export function buildFloor(i, theme) {
  const s = S.s, f = s.floors[i], d = D.FLOORS[i];
  if (!f || f.state !== 'none' || !D.THEMES[theme]) return fail('Tầng này không xây được');
  const w = floorLock(i); if (w) return fail(w);
  if (!pay(d.cost)) return poor(d.cost);
  Object.assign(f, { state: 'build', theme, left: d.time, total: d.time }); return ok();
}
function advanceBuild(dt) {
  S.s.floors.forEach((f, i) => {
    if (f.state !== 'build') return;
    f.left = Math.max(0, f.left - dt);
    if (f.left <= 0) { f.state = 'open'; emit('floor', i); }
  });
}
export function openShop(fl, unit, id) {
  const s = S.s, f = s.floors[fl], d = D.SHOP[id];
  if (f.state !== 'open' || f.units[unit] || !d) return fail('Ô này không mở được');
  if (f.units.some(u => u && u.id === id)) return fail('Tầng này đã có tiệm đó');
  const c = shopCost(fl, id); if (!pay(c)) return poor(c);
  f.units[unit] = newShop(id); return ok();
}
export function upgrade(fl, unit, id) {
  const u = S.s.floors[fl].units[unit]; if (!u || !(id in u.up)) return fail('Không nâng được');
  if (u.up[id] >= D.UP_MAX) return fail('Đã tối đa');
  if (!pay(upCost(u, id, fl))) return poor(upCost(u, id, fl));
  u.up[id]++; return ok();
}
/** Tuyển người tiếp theo cho riêng một tiệm (tối đa 3 người). */
export function hireCrew(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u) return fail('Chưa có tiệm'); if (u.crew >= 3) return fail('Tiệm đã đủ người');
  if (!pay(crewCost(u, fl))) return poor(crewCost(u, fl)); u.crew++; if (S.room?.unit === unit && fl === S.s.floor) makeCrew(); return ok();
}
/** Cho một người nghỉ: đỡ lương mỗi ngày nhưng cả nhóm buồn. */
export function fireCrew(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u || u.crew < 2) return fail('Tiệm chỉ còn chủ tiệm');
  u.crew--; bump('mood', -6); if (S.room?.unit === unit && fl === S.s.floor) makeCrew(); return ok();
}
/** Đổi chỗ hai ô trên cùng tầng (ô trống cũng được), để ghép các tiệm hợp nhau. Đổi không mất tiền. */
export function swap(fl, a, b) {
  const units = S.s.floors[fl].units; if (a === b || !(a in units) || !(b in units) || (!units[a] && !units[b])) return fail('Không đổi được');
  [units[a], units[b]] = [units[b], units[a]];
  const w = S.crowd[fl]; w.cats = []; w.q = w.q.map(() => []); w.rs = w.rs.map(() => [null, null, null, null]); w.serve.fill(0); w.seats.fill(null); // khách trong sảnh đi lại từ đầu
  return ok();
}
// ---------- tình huống và lựa chọn ----------
function bump(k, n) { S.s[k] = clamp(S.s[k] + n, 0, 100); }
/** Số xu của một khoản tính theo ngày doanh thu, làm tròn cho dễ đọc. */
export const worth = m => { const n = Math.abs(m) * dayGross() * .5, r = n > 20000 ? 1000 : n > 2000 ? 100 : 50; return Math.sign(m) * Math.max(r, Math.round(n / r) * r); };
const context = () => { const s = S.s, g = dayGross(); return { day: s.day, shops: shopCount(), floors: s.floors.filter(f => f.state === 'open').length, happy: s.happy, mood: s.mood, q: s.q, price: rate('p'), loans: s.loans.length, rich: s.money > g * 3 }; };
/** Chọn tình huống tiếp theo: việc đã hẹn trước, rồi cột mốc, rồi ngẫu nhiên trong những việc hợp hoàn cảnh. */
export function nextCard(rng = Math.random) {
  const s = S.s, c = context(), due = s.later.find(l => l.day <= s.day); if (due) return due.id;
  const cash = s.money; // chuyện đầu tư chen vào giữa các tình huống thường
  if (has('invest') && cash >= 600) {
    const big = K.KEYS.find(k => held(k) > 400 && s.mk.co[k].heat > 1.28); if (big && s.day - (s.asked.bubble ?? -9) >= 6) return 'bubble';
    if (s.mk.news && s.day - (s.asked.tip ?? -9) >= 5 && rng() < .5) return 'tip';
    const deals = Object.keys(K.DEALS).filter(id => s.day - (s.asked['deal_' + id] ?? -99) >= D.ASK_AGAIN); if (s.day >= 3 && deals.length && s.day - (s.dealt ?? -9) >= 3 && rng() < .55) return 'deal_' + deals[Math.floor(rng() * deals.length)];
  }
  const free = Object.entries(CARDS).filter(([id, k]) => !k.link && (!k.when || k.when(c)) && (s.asked[id] === undefined || (!k.first && s.day - s.asked[id] >= D.ASK_AGAIN)));
  const first = free.find(([, k]) => k.first); if (first) return first[0];
  const urgent = free.filter(([id]) => ['quiet', 'tired', 'angry'].includes(id)), list = urgent.length ? urgent : free; return list.length ? list[Math.floor(rng() * list.length)][0] : null;
}
/** Các lựa chọn khi tới tối mà không đủ tiền. Thiếu bao nhiêu thì tính theo bấy nhiêu. */
function rescue() {
  const s = S.s, need = s.short, back = Math.ceil(need * 1.15 * D.RESCUE.rate / 50) * 50; let worst = null;
  each((u, fl, i) => { const v = resale(u, fl); if (shopCount() > 2 && (!worst || (v >= need ? worst.v < need || v < worst.v : v > worst.v))) worst = { fl, i, v, id: u.id }; }); // tiệm rẻ nhất mà đủ bù, không có thì tiệm đáng giá nhất
  return { who: [s.mgr ? 3 : 0, 'flat'], t: 'Tối nay thiếu tiền!', d: `Trả hết lương và tiền hàng thì còn thiếu ${fmt(need)} xu.`, o: [
    ...(s.loans.filter(l => l.due > s.day).length < 3 ? [{ t: 'Vay nóng ngân hàng', e: { back } }] : []), { t: 'Khất lương, mai trả bù', e: { owe: Math.ceil(need * 1.1 / 10) * 10, w: -Math.round(15 + 8 * (s.skips || 0)) } }, { t: 'Nhập hàng kém cho rẻ', e: { q: -Math.round(clamp(10 + need / dayGross() * 25, 10, 35)), h: -10 } },
    ...(stocks() * .99 >= need || (stocks() > 0 && !worst) ? [{ t: 'Bán hết cổ phiếu', e: { dump: Math.round(stocks() * .99), rest: Math.max(0, need - Math.floor(stocks() * .99) + 1) } }] : worst ? [{ t: `Bán lại ${/^Tiệm/.test(D.SHOP[worst.id].name) ? '' : 'tiệm '}${D.SHOP[worst.id].name}`, e: { sell: worst, rest: Math.max(0, need - worst.v) } }] : [])] };
}
/** Một vụ hùn vốn: bốn mức góp, càng góp nhiều thì lời hay lỗ càng lớn. */
function deal(id) {
  const s = S.s, d = K.DEALS[id], win = K.chance(id, s), n = p => { const v = s.money * p, r = v > 20000 ? 1000 : v > 2000 ? 100 : 50; return Math.max(50, Math.round(v / r) * r); };
  return { ...d, o: [...[['Góp thử một ít', .12], ['Góp vừa', .28], ['Góp lớn', .5]].map(([t, p]) => ({ t, e: { bet: { id, n: n(p), win, up: d.up, dn: d.dn, days: d.days } } })), { t: 'Không góp', e: {} }] };
}
function tip() {
  const { k, dir, t } = S.s.mk.news, c = K.CO[k], n = p => Math.max(100, Math.round(S.s.money * p / 100) * 100), up = dir > 0, h = held(k);
  return { who: [3, 'glasses'], t: `Tin nóng: ${c.of}`, d: `${t}. Cổ phiếu ${c.name} và các tiệm ${c.of} có thể ${up ? 'lên' : 'xuống'} giá. Tin kiểu này đúng khoảng 3 trên 4 lần.`, o: up || !h
    ? [{ t: up ? 'Mua mạnh' : 'Không tin, mua lúc rẻ', e: { buy: { k, n: n(.4) } } }, { t: 'Mua một ít', e: { buy: { k, n: n(.15) } } }, { t: 'Đứng ngoài', e: {} }]
    : [{ t: 'Bán hết trước khi xuống', e: { off: { k, part: 1 } } }, { t: 'Bán một nửa', e: { off: { k, part: .5 } } }, { t: 'Giữ nguyên', e: {} }] };
}
function bubble() {
  const k = K.KEYS.filter(x => held(x) > 0).sort((a, b) => S.s.mk.co[b].heat - S.s.mk.co[a].heat)[0]; if (!k) return null; const c = K.CO[k], h = S.s.mk.hold[k], g = Math.round((held(k) / h.cost - 1) * 100);
  return { who: [7, 'glasses'], t: `${c.name} đang rất cao`, d: `Bạn đang ${g >= 0 ? 'lời' : 'lỗ'} ${Math.abs(g)}%. Lên nữa thì lời thêm, mà rớt thì mất phần lời.`, o: [{ t: 'Bán hết, chốt lời', e: { off: { k, part: 1 } } }, { t: 'Bán một nửa cho chắc', e: { off: { k, part: .5 } } }, { t: 'Giữ, còn lên nữa', e: {} }] };
}
/** Vượt được một đối thủ: chủ bên đó tới chúc, bạn chọn một phần thưởng. */
function rankup() {
  const r = rival(); if (!r) return null; const p = r.open && !has(r.open) ? D.PARTS[r.open] : null, top = rank() === 2;
  return { who: [r.cat, r.hat], t: top ? `Số 1 ${city()} rồi!` : `Bạn lên hạng ${rank() - 1}!`, d: `Đã vượt ${r.name}. ${top ? 'Giờ bạn mở được chi nhánh ở thành phố khác.' : ''} Chọn một phần thưởng.`, part: p, o: CARDS.rankup.o };
}
export function card() { const a = S.s.ask; return a === null ? null : a === 'short' ? rescue() : a === 'rankup' ? rankup() : a === 'tip' ? S.s.mk.news && tip() : a === 'bubble' ? bubble() : a.startsWith('deal_') ? deal(a.slice(5)) : CARDS[a]; }
/** Lựa chọn tốn hơn số xu đang có thì vẫn chọn được, phần thiếu thành khoản vay. */
export const lack = e => e.m < 0 ? Math.max(0, -worth(e.m) - S.s.money) : 0;
export const debt = (n, L = D.LOAN) => Math.round(n * L.rate / 50) * 50;
/** Áp dụng lựa chọn thứ i của tình huống đang hỏi. Trả về { e, up } để giao diện báo lại. */
export function decide(i) {
  const s = S.s, id = s.ask, k = card(), pick1 = k?.o[i]; if (!pick1) return fail('Không có lựa chọn này');
  const e = pick1.e, was = lead(), net0 = estNet(), miss = lack(e);
  if (miss) borrow(miss, D.LOAN); if (e.m) s.money = Math.max(0, s.money + worth(e.m));
  if (e.loan) borrow(worth(e.loan), D.LOAN);
  if (e.back) { s.money += Math.ceil(e.back / D.RESCUE.rate); s.loans.push({ n: e.back, due: s.day + D.RESCUE.days }); }
  if (e.owe) { s.skips = Math.min(5, (s.skips || 0) + 1); s.loans.push({ n: e.owe, due: s.day + 1 }); } // khất càng nhiều lần thì nhân viên càng giận
  if (e.clear) { s.loans = []; s.money = Math.max(s.money, D.START_MONEY); }
  if (e.bet && pay(e.bet.n)) { s.mk.bets.push({ ...e.bet, due: s.day + e.bet.days - 1 }); s.dealt = s.day; }
  if (e.buy) { const n = Math.min(e.buy.n, s.money); if (pay(n)) { K.buy(s.mk, e.buy.k, n); s.did.stock = 1; } }
  if (e.off) s.money += K.sell(s.mk, e.off.k, e.off.part);
  if (e.dump) for (const x of K.KEYS) s.money += K.sell(s.mk, x);
  if (e.sell) { s.floors[e.sell.fl].units[e.sell.i] = null; s.money += e.sell.v; clearUnit(e.sell.fl, e.sell.i); }
  if (id === 'short' && e.rest && bills().total > s.money) borrow(bills().total - s.money, D.RESCUE); // bán rồi mà vẫn chưa đủ thì vay nốt
  bump('q', e.q || 0); bump('happy', e.h || 0); bump('mood', e.w || 0); s.base = clamp(s.base + (e.h || 0) * .5, -25, 25);
  if (e.crew) { let best = null; each(u => { if (u.crew < 3 && (!best || (u.lost || 0) > (best.lost || 0))) best = u; }); if (best) best.crew++; }
  if (e.perm) for (const x of ['p', 't', 's', 'g', 'r']) { if (e[x]) s.perk[x] *= 1 + e[x]; }
  else if (e.days) s.temp.push({ id, e: Object.fromEntries(['p', 't', 's', 'g'].filter(x => e[x]).map(x => [x, e[x]])), left: e.days });
  else for (const x of ['p', 't', 's', 'g']) if (e[x]) s.pol[x] = clamp(s.pol[x] * (1 + e[x]), .7, 1.6);
  if (e.d) s.dir[e.d[0]] += e.d[1];
  s.later = s.later.filter(l => l.id !== id); if (e.later) s.later.push({ day: s.day + e.later[0], id: e.later[1] });
  s.asked[id] = s.day; s.ask = null; s.chosen++; s.askIn = D.DAY * rnd(.7, 1.05);
  const n = (e.h || 0) + (e.q || 0) * .6 + (e.t || 0) * 40 - (e.p || 0) * 60; S.say = { good: n >= 0, d: e.d?.[0], t: 0 };
  const gain = estNet() - net0; if (id === 'short') settle(true); if (id === 'rankup') climb();
  const now = lead(), up = now.lvl > (was.id === now.id ? was.lvl : 0) ? now : null; save(); return { ok: true, e, up, gain, id };
}
function borrow(n, L) { S.s.money += n; S.s.loans.push({ n: debt(n, L), due: S.s.day + L.days }); }
function clearUnit(fl, i) { // tiệm đóng lại: khách bên trong ra về
  const w = S.crowd[fl]; w.cats = w.cats.filter(c => c.room !== i && c.unit !== i); w.q[i] = []; w.rs[i] = [null, null, null, null]; w.serve[i] = 0;
  for (let k = 0; k < w.seats.length; k++) if (w.seats[k] && !w.cats.some(c => c.id === w.seats[k])) w.seats[k] = null;
  if (S.room?.unit === i && fl === S.s.floor) exitRoom();
}
function tickAsk(dt) {
  const s = S.s; if (s.ask || s.askIn > 1e8) return; // askIn rất lớn: đang tắt tình huống để đo
  if (s.goal && value() >= s.goal.need) { s.ask = 'rankup'; emit('ask', s.ask); return; }
  if (s.branch === 1 && s.day < 2 && shopCount() < 3) return; // người mới: mở xong tiệm thứ ba rồi mới có tình huống đầu tiên
  s.askIn -= dt; if (s.askIn > 0 || s.clock > D.DAY - 5) return;
  s.ask = nextCard(); if (s.ask) emit('ask', s.ask); else s.askIn = 20;
}

// ---------- hết một ngày ----------
/** Trả hoá đơn. Thiếu tiền thì hỏi người chơi trước, chọn xong mới sang ngày mới. */
function settle(forced) {
  const s = S.s, b = bills();
  if (!forced && s.money < b.total) { s.short = b.total - s.money; s.ask = 'short'; emit('ask', 'short'); return; }
  s.money = Math.max(0, s.money - b.total); const div = Math.round(stocks() * K.DIVIDEND), net = Math.round(s.today.sold - b.goods - b.wages - b.land - b.taxNow + div); s.money += div;
  s.profit = b.taxNow || taxLeft() === 0 ? 0 : s.profit + s.today.sold - b.goods - b.wages - b.land; s.loans = s.loans.filter(l => l.due > s.day); s.short = 0;
  s.hist.push(net); if (s.hist.length > 7) s.hist.shift();
  // ba chỉ số tự trôi dần về mức mà cách làm hiện tại đáng được nhận
  const t = targets(), go = (k, v) => { s[k] = clamp(s[k] + (v - s[k]) * .15, 0, 100); }; go('happy', t.happy); go('mood', t.mood); s.q += (50 - s.q) * .04; s.base *= .96; s.skips = Math.max(0, (s.skips || 0) - .2); for (const x in s.pol) s.pol[x] += (1 - s.pol[x]) * .025; // chuyện cũ nhạt dần
  s.lostShare = lostShare(); s.temp.forEach(e => { e.left--; }); s.temp = s.temp.filter(e => e.left > 0);
  const quit = s.mood < 15 && leaver(); each(u => { u.last = u.today; u.today = 0; u.lost = 0; });
  const guest = visitor(); s.today = { sold: 0, goods: 0, count: 0, lost: 0 }; s.clock = 0;
  const done = s.mk.bets.filter(x => x.due <= s.day).map(x => { const win = Math.random() < x.win, got = Math.round(x.n * (win ? x.up : x.dn)); s.money += got; return { ...x, win, got }; }); s.mk.bets = s.mk.bets.filter(x => x.due > s.day);
  const had = s.mk.season; K.step(s.mk); s.day++; if (!s.mk.season && s.mk.wait === K.SEASON.warn) { s.later.push({ day: s.day, id: s.mk.dir > 0 ? 'boomsoon' : 'slumpsoon' }); s.askIn = Math.min(s.askIn, 5); }
  if (s.goal && s.day > s.goal.day && value() < s.goal.need) { s.later.push({ day: s.day, id: 'boardbad' }); s.askIn = Math.min(s.askIn, 3); setGoal(); }
  if (value() < 0 && !s.later.some(x => x.id === 'broke')) { s.later.unshift({ day: s.day, id: 'broke' }); s.askIn = Math.min(s.askIn, 2); }
  emit('day', { day: s.day - 1, net, tax: b.taxNow, loans: b.loans, quit, guest, done, season: s.mk.season && !had ? s.mk.season.dir : 0 }); save();
}
/** Bao nhiêu phần khách bỏ về vì tiệm quá đông. */
export const lostShare = () => { const { count, lost } = S.s.today; return count + lost > 6 ? lost / (count + lost) : 0; };
/** Mức mà khách vui và nhân viên sẽ trôi về nếu giữ nguyên cách làm. */
export function targets() {
  const s = S.s, n = Math.max(1, shopCount()), seats = sum(u => u.up.seats) / n;
  return { happy: clamp(52 + (s.q - 50) * .6 - (rate('p') - 1) * 150 + seats * 3 + s.base + dirBonus('fam', 8) + charm() - lostShare() * 45, 5, 98), mood: clamp(56 + (rate('g') - 1) * 130 - (rate('t') - 1) * 25, 5, 98) };
}
/** Nhân viên chán quá thì nghỉ, chỉ những người tuyển thêm. */
function leaver() { let who = null; each((u, fl) => { if (u.crew > 1 && !who) { u.crew--; who = { id: u.id, fl }; } }); if (who && S.room) makeCrew(); return who; }
/** Cuối ngày có thể có một khách quý ghé, nếu trung tâm có đúng tiệm họ thích. */
function visitor(rng = Math.random) {
  if (!has('cat')) return null;
  const s = S.s, ok1 = g => s.floors.some((f, fl) => guestSpot(fl, g) >= 0), fresh = D.GUESTS.filter(g => !s.book[g.id] && ok1(g)), old = D.GUESTS.filter(g => s.book[g.id] && s.book[g.id] < D.GUEST_HEARTS && ok1(g));
  const g = fresh.length && rng() < .3 + s.happy / 250 ? fresh[Math.floor(rng() * fresh.length)] : old.length && rng() < .15 ? old[Math.floor(rng() * old.length)] : null; if (!g) return null;
  const isNew = !s.book[g.id]; s.book[g.id] = (s.book[g.id] || 0) + 1; return { def: g, isNew };
}

/** Đủ tầng và tiệm thì mở chi nhánh ở một thành phố tự chọn: xây lại từ đầu, giá bán cao hơn, Sổ mèo giữ nguyên. */
export function newBranch(cityId = (S.s.cityId + 1) % D.CITY.length) {
  const old = S.s; if (!branchReady()) return fail('Lên hạng 1 rồi mới mở được chi nhánh');
  if (!D.CITY[cityId] || cityId === old.cityId) return fail('Chọn thành phố khác');
  const s = newGame(old.mgr, old.name); Object.assign(s, { branch: old.branch + 1, cityId, book: old.book, gift: old.gift, menu: old.menu, jobs: old.jobs, did: old.did, known: old.known, seen: old.seen, sound: old.sound, calm: old.calm, text: old.text }); setGoal();
  S.room = null; save(); return { ok: true };
}

// ---------- mèo vàng và món mới ----------
/** Tiệm loại này đã có món thứ k chưa. Món đi theo tên tiệm: mở tiệm đó ở tầng nào cũng có, sang chi nhánh vẫn còn. */
export const knows = (id, k) => !!S.s.menu[id]?.includes(k);
export const dishCount = () => Object.values(S.s.menu).reduce((n, l) => n + l.length, 0);
const charm = () => Math.min(HAPPY_MAX, Object.values(S.s.menu).filter(l => l.includes(2)).length * KIND[2].h) + S.s.floors.reduce((n, f) => n + (f.fit.tree ? FIT.tree.h : 0), 0);
/** Mỗi lượt mua là một đồng xu cho mèo vàng. Đủ xu thì mèo đợi, không gom thêm cho tới khi bạn chọn món. */
function feed() { const l = S.s.luck; if (l.pick || !has('cat')) return; if (++l.n >= l.need) l.pick = offer(); if (!l.pick?.length) delete l.pick; }
/** Ba món gợi ý: ba kiểu khác nhau, ưu tiên ba tiệm khác nhau trong số tiệm đang mở. */
function offer() {
  const ids = [...new Set(S.s.floors.flatMap(f => f.units.filter(Boolean).map(u => u.id)))], out = [];
  for (const k of [0, 1, 2]) { const l = ids.filter(id => !knows(id, k)), fresh = l.filter(id => !out.some(o => o[0] === id)); if (l.length) out.push([pick(fresh.length ? fresh : l), k]); } return out;
}
export const luckReady = () => !!S.s.luck.pick;
/** Lãi mỗi ngày thêm khoảng bao nhiêu nếu có món này. */
export function dishGain(id, k) { const a = estNet(), m = S.s.menu, h = S.s.happy; S.s.menu = { ...m, [id]: [...(m[id] || []), k] }; if (k === 2) S.s.happy += KIND[2].h; const b = estNet(); S.s.menu = m; S.s.happy = h; return b - a; }
export function takeDish(i) {
  const l = S.s.luck, d = l.pick?.[i]; if (!d) return fail('Mèo vàng chưa gom đủ'); const [id, k] = d; (S.s.menu[id] ||= []).push(k);
  S.s.luck = { n: 0, need: Math.round(Math.max(12, shopCount() * 7) + dishCount() * .8) }; save(); return { ok: true, id, k, name: DISH[id][k] };
}

// ---------- đồ sảnh ----------
export const fitCost = (fl, k) => round100(FIT[k].cost * FIT_MULT[fl]);
export const hasProp = (fl, k) => { const id = setOf(k); return !id || !!S.s.floors[fl].fit[id]; };
/** Lãi mỗi ngày thêm khoảng bao nhiêu nếu sắm bộ này, để biết bao lâu thì hoàn vốn. */
export function fitGain(fl, k) { const f = S.s.floors[fl], a = estNet(), h = S.s.happy; f.fit = { ...f.fit, [k]: 1 }; if (FIT[k].h) S.s.happy += FIT[k].h; const b = estNet(); f.fit = { ...f.fit }; delete f.fit[k]; S.s.happy = h; return b - a; }
export function buyFit(fl, k) {
  const f = S.s.floors[fl]; if (f?.state !== 'open' || !FIT[k]) return fail('Tầng này chưa sửa sang được'); if (f.fit[k]) return fail('Sảnh này có rồi');
  const c = fitCost(fl, k); if (!pay(c)) return poor(c); f.fit[k] = 1; S.fresh = { fl, k, t: 0 }; return ok();
}

// ---------- việc nên làm ----------
const tally = () => { const s = S.s, open = s.floors.filter(f => f.state === 'open'); return { shops: shopCount(), fits: s.floors.reduce((n, f) => n + Object.keys(f.fit).length, 0), full: open.filter(f => FITS.every(k => f.fit[k])).length, dishes: dishCount(), extra: crewCount() - shopCount(), pairs: open.reduce((n, f) => n + pairsOn(s.floors.indexOf(f)).length, 0), stock: s.did.stock || 0, ups: sum(u => u.up.machine + u.up.seats + u.up.decor), floors: open.length, book: bookCount() }; };
const jobDone = j => j.v(tally()) >= j.n;
/** Ba việc kế tiếp; việc xong mà chưa nhận thưởng đứng đầu. */
export function todo(n = 3) { const c = tally(), l = JOBS.filter(j => !S.s.jobs[j.id] && j.ch <= S.s.beat).map(j => ({ ...j, have: Math.min(j.n, j.v(c)), done: j.v(c) >= j.n, coins: worth(j.pay * D.JOB_PAY) })); return [...l.filter(j => j.done), ...l.filter(j => !j.done)].slice(0, n); }
export function claimJob(id) { const j = todo(99).find(x => x.id === id); if (!j?.done) return fail('Việc này chưa xong'); S.s.jobs[id] = 1; S.s.money += j.coins; save(); return { ok: true, coins: j.coins }; }

/** Khoản đầu tư hoàn vốn nhanh nhất lúc này: mở tiệm, xây tầng, sắm đồ sảnh hay nâng cấp. */
let bestAt = 0, bestOf = 0, best = null;
function bestBuy() {
  const s = S.s, own = value() - s.money; if (Date.now() - bestAt < 1500 && own === bestOf && best) return best; bestAt = Date.now(); bestOf = own; best = null; // vừa mua gì thì tính lại ngay
  const add = (cost, net, x) => { const pay = cost / net; if (net > 0 && (!best || pay < best.pay)) best = { cost, pay, ...x }; };
  s.floors.forEach((f, fl) => {
    if (f.state === 'none' && !floorLock(fl) && s.floors.every(g => g.state === 'none' || (g.state === 'open' && !g.units.includes(null)))) best = { cost: D.FLOORS[fl].cost, pay: 0, t: `Xây tầng ${fl + 1}`, go: 'build' };
    if (f.state !== 'open' || best?.pay === 0) return; const i = f.units.indexOf(null);
    if (i >= 0) for (const id in D.SHOP) if (!f.units.some(u => u?.id === id)) add(shopCost(fl, id), planNet(fl, id), { t: `Mở ${D.SHOP[id].name} ở tầng ${fl + 1}`, go: 'open', fl, i, id });
    if (has('fit')) for (const k of FITS) if (!f.fit[k]) add(fitCost(fl, k), fitGain(fl, k), { t: `Sắm ${FIT[k].name.toLowerCase()} cho tầng ${fl + 1}`, go: 'fit', fl });
    f.units.forEach((u, n) => { if (u) for (const g of D.UPGRADES) if (u.up[g.id] < D.UP_MAX) { const a = shopNet(u, fl); u.up[g.id]++; const b = shopNet(u, fl); u.up[g.id]--; add(upCost(u, g.id, fl), b - a, { t: `Nâng cấp ${D.SHOP[u.id].name}`, go: 'up', fl, i: n }); } });
  }); return best;
}
/**
 * Một việc duy nhất nên làm ngay bây giờ: thưởng chờ nhận, rồi việc của chặng này làm được ngay, rồi khoản đầu tư tốt nhất.
 * miss: còn thiếu bao nhiêu xu, đã chừa tiền trả hoá đơn tối nay, để làm theo gợi ý không bao giờ bị thiếu tiền.
 */
export function nextStep() {
  const s = S.s, jobs = todo(99); if (jobs[0]?.done) return { ...jobs[0], miss: 0 }; if (branchReady()) return { t: 'Mở chi nhánh ở thành phố mới', go: 'branch', miss: 0 };
  const F = forecast(), free = Math.min(s.money, F.end - Math.max(100, F.total * .15) - (taxLeft() && taxLeft() < 3 ? F.tax : 0) - s.loans.reduce((n, l) => n + (l.due > s.day && l.due < s.day + 3 ? l.n * .6 : 0), 0)), miss = c => c ? Math.max(0, Math.ceil((c - free) / 10) * 10) : 0, cheap = l => l.length ? Math.min(...l) : 0, open = s.floors.map((f, i) => i).filter(i => s.floors[i].state === 'open');
  const shopsAt = fl => s.floors[fl].units.includes(null) ? Object.keys(D.SHOP).filter(id => !s.floors[fl].units.some(u => u?.id === id)).map(id => shopCost(fl, id)) : [];
  const l = jobs.map(j => {
    if (j.go === 'cat') return luckReady() ? { ...j, miss: 0 } : null; if (j.go === 'book') return null; // hai việc này tự tới, không cần bấm
    if (j.go === 'shop') { const c = open.flatMap(shopsAt); return c.length ? { ...j, miss: miss(cheap(c)) } : null; }
    if (j.go === 'build') { const i = s.floors.findIndex(f => f.state === 'none'); return i < 0 || s.floors.some(f => f.state === 'build') ? null : floorLock(i) ? { ...j, t: `Mở đủ ${D.SHOPS_NEXT} tiệm ở tầng ${i} để xây tầng ${i + 1}`, go: 'shop', fl: i - 1, miss: miss(cheap(shopsAt(i - 1))) } : { ...j, miss: miss(D.FLOORS[i].cost) }; }
    if (j.go === 'fit') return { ...j, miss: miss(cheap(open.flatMap(fl => FITS.filter(k => !s.floors[fl].fit[k]).map(k => fitCost(fl, k))))) };
    if (j.id === 'crew') return { ...j, miss: miss(cheap(open.flatMap(fl => s.floors[fl].units.filter(u => u && u.crew < 3).map(u => crewCost(u, fl))))) };
    if (j.id.startsWith('up')) return { ...j, miss: miss(cheap(open.flatMap(fl => s.floors[fl].units.flatMap(u => u ? D.UPGRADES.filter(g => u.up[g.id] < D.UP_MAX).map(g => upCost(u, g.id, fl)) : [])))) };
    if (j.go === 'pair') { // nói thẳng tên hai tiệm nên đặt cạnh nhau
      for (const fl of open) { const us = s.floors[fl].units; for (let i = 0; i < us.length; i++) if (us[i] && !partners(fl, i).length) { const k = us.findIndex((u, n) => u && n !== i && !partners(fl, n).length && D.likes(us[i].id).includes(u.id)); if (k >= 0) return { ...j, t: `Đặt ${D.SHOP[us[i].id].name} cạnh ${D.SHOP[us[k].id].name}`, fl, i, miss: 0 }; } } return null;
    }
    return { ...j, miss: 0 };
  }).filter(Boolean), now = l.find(j => !j.miss); if (now) return now;
  const b = bestBuy(), all = [...l, ...(b ? [{ ...b, buy: 1, miss: miss(b.cost) }] : [])]; return all.sort((a, c) => a.miss - c.miss)[0] || null;
}

/** Khách này đang nghĩ gì: lời nói lấy từ tình hình thật nên cũng là gợi ý. */
export function thought(c) {
  const s = S.s, f = s.floors[s.floor], n = s.mk.news, out = []; if (c.lost) return 'Đông quá, để lần sau vậy!';
  if (has('fit') && !f.fit.seat) out.push('Mỏi chân quá, có ghế ngồi thì hay.'); if (has('fit') && !f.fit.tree) out.push('Sảnh hơi trống, thêm cây sẽ đẹp.');
  if (rate('p') > 1.15) out.push('Dạo này giá hơi cao nha.'); if (s.q < 40) out.push('Hàng dạo này không bền lắm.'); if (s.q > 65) out.push('Hàng ở đây tốt thật.');
  if (n && has('invest')) out.push(`Nghe nói ${K.CO[n.k].of} sắp ${n.dir > 0 ? 'đông khách' : 'vắng khách'} đó.`); if (s.mk.season) out.push(s.mk.season.dir > 0 ? 'Mùa lễ vui ghê!' : 'Mùa này mình tiêu ít thôi.');
  const w = f.units.filter(Boolean).flatMap(u => D.likes(u.id)).filter(id => !f.units.some(u => u?.id === id)); if (w.length) out.push(`Giá mà ở đây có ${D.SHOP[pick(w)].name}.`);
  if (c.item) out.push('Mua được món ưng quá!'); if (s.happy > 66) out.push('Mai mình rủ bạn tới nữa.'); if (!out.length) out.push('Đi dạo chút cho vui.'); return pick(out);
}

// ---------- quà mỗi ngày ----------
export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const dayNo = t => Math.round(Date.parse(t) / 864e5);
export const giftReady = (day = today()) => S.s.gift.day !== day;
/** Ngày thứ mấy trong chuỗi 7 ngày nếu nhận hôm nay; bỏ một ngày thì tính lại từ đầu. */
export const giftDay = (day = today()) => dayNo(day) - dayNo(S.s.gift.day) === 1 ? S.s.gift.streak % 7 + 1 : 1;
export const giftCoins = n => Math.max(1500 * n, round100(netDay() * .4 * n));
export function claimGift(day = today()) {
  if (!giftReady(day)) return fail('Hôm nay nhận rồi');
  const n = giftDay(day), coins = giftCoins(n), fresh = n === 7 ? D.GUESTS.filter(g => g.city === undefined && !S.s.book[g.id]) : [], guest = fresh.length ? pick(fresh) : null;
  S.s.gift = { day, streak: n }; S.s.money += coins; if (guest) S.s.book[guest.id] = 1;
  save(); return { ok: true, n, coins, guest };
}

// ---------- khách quý ----------
export const guestDef = id => D.GUESTS.find(g => g.id === id);
/** Tầng này đón được khách quý đó không: đủ tiệm, đúng thành phố, cặp thì phải sát nhau. Trả về ô tiệm khách muốn vào, hoặc -1. */
export function guestSpot(fl, g) {
  if (S.s.floors[fl].state !== 'open' || (g.city !== undefined && g.city !== S.s.cityId)) return -1;
  const units = S.s.floors[fl].units, [a, b] = g.need;
  return units.findIndex((u, i) => u?.id === a && (!b || partners(fl, i).some(k => units[k].id === b)));
}
// ---------- khách đi lại ----------
export const depth = y => .92 + .2 * clamp((y - D.MALL.yb) / D.MALL.front, 0, 1); // càng gần người xem càng to
export const roomDepth = y => .9 + .22 * clamp((y - 480) / 700, 0, 1);
export const HALL = .47, INSIDE = .7; // cỡ mèo ngoài sảnh và trong tiệm
const DOOR = [450, 1190], AISLE = 450;

// Hành lang là một vòng khép kín. Mỗi điểm trên vòng có một số đo dọc chu vi.
const L = D.LOOP, LEN = L.map(([x, y], i) => { const [a, b] = L[(i + 1) % L.length]; return Math.hypot(a - x, b - y); }), AT = LEN.map((_, i) => LEN.slice(0, i).reduce((a, b) => a + b, 0)), PERI = LEN.reduce((a, b) => a + b, 0);
function onLoop(x, y) {
  let best = [1e9]; L.forEach(([ax, ay], i) => {
    const [bx, by] = L[(i + 1) % L.length], k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / LEN[i] ** 2, 0, 1), px = ax + (bx - ax) * k, py = ay + (by - ay) * k, d = Math.hypot(px - x, py - y);
    if (d < best[0]) best = [d, AT[i] + LEN[i] * k, px, py];
  }); return best.slice(1);
}
/** Tìm đường: ra hành lang, đi vòng theo chiều ngắn hơn, rồi rẽ vào chỗ cần tới. */
export function go(c, x, y) {
  const w = 1 + (c.lane ??= rnd(-48, 48)) / 900, [mx, my] = D.MID, out = (px, py) => [mx + (px - mx) * w, my + (py - my) * w];
  const [t0, ax, ay] = onLoop(c.x, c.y), [t1, bx, by] = onLoop(x, y), fwd = (t1 - t0 + PERI) % PERI, cw = fwd <= PERI / 2, span = cw ? fwd : PERI - fwd;
  const mids = L.map(([px, py], i) => [cw ? (AT[i] - t0 + PERI) % PERI : (t0 - AT[i] + PERI) % PERI, px, py]).filter(q => q[0] > 1 && q[0] < span - 1).sort((p, q) => p[0] - q[0]);
  c.path = [out(ax, ay), ...mids.map(q => out(q[1], q[2])), out(bx, by), [x, y]];
}
const walkIn = (c, x, y) => { const a = AISLE + (c.lane || 0) * .4; c.path = Math.abs(c.y - y) < 40 && Math.abs(c.x - x) < 200 ? [[x, y]] : [[a, c.y], [a, y], [x, y]]; };

function spawn(fl) {
  const w = S.crowd[fl]; if (w.cats.length > 64) return;
  const e = pick(D.entryOn()), c = { id: w.next++, k: Math.floor(Math.random() * 8), x: e.x, y: e.y, path: [], st: 'walk', unit: -1, room: -1, sp: rnd(76, 100), dir: 1, ph: Math.random() * 6, buys: 0, t: 0 };
  w.cats.push(c); choose(fl, c);
}
/** Mở game là sảnh đã có sẵn khách, khỏi chờ bạn đầu tiên đi từ cửa vào. */
export function warm() {
  S.s.floors.forEach((f, fl) => { if (f.state !== 'open') return; const n = Math.min(16, Math.ceil(f.units.filter(Boolean).length * 1.6)); for (let i = 0; i < n; i++) { spawn(fl); const c = S.crowd[fl].cats.at(-1), o = pick(D.SLOTS).out; if (c.unit < 0) continue; if (i % 2 === 0) { const q = S.crowd[fl].q[c.unit]; if (q.length > 1) continue; [c.x, c.y] = D.room(f.units[c.unit].id).queue(q.length); c.room = c.unit; c.path = []; c.st = 'queue'; q.push(c); } else { [c.x, c.y] = o; c.last = -1; choose(fl, c); } } });
}
export const inside = (fl, i) => S.crowd[fl].cats.reduce((n, c) => n + (c.room === i ? 1 : 0), 0);
// quãng đường đi theo hành lang; khách thường ghé chỗ gần, thỉnh thoảng mới đi xa
const walk = (c, x, y) => { const d = Math.abs(onLoop(c.x, c.y)[0] - onLoop(x, y)[0]); return Math.min(d, PERI - d); };
const near = (c, list) => [pick(list), pick(list), pick(list)].sort((a, b) => walk(c, ...D.SLOTS[a].out) - walk(c, ...D.SLOTS[b].out))[0];
function choose(fl, c) {
  const f = S.s.floors[fl], w = S.crowd[fl];
  const list = f.units.map((u, i) => i).filter(i => f.units[i] && i !== c.last);
  if (!list.length) return leave(c, fl);
  c.unit = near(c, list);
  if (w.q[c.unit].length >= queueMax) c.unit = near(c, list); // nhìn thấy đông thì thử tiệm khác
  c.st = 'go'; const q = D.SLOTS[c.unit]; go(c, ...q.out); c.path.push(q.door);
}
function leave(c, fl) { const E = D.entryOn(), e = [pick(E), pick(E)].sort((a, b) => walk(c, a.x, a.y) - walk(c, b.x, b.y))[0]; c.st = 'leave'; c.unit = -1; go(c, e.x, e.y); }
function step(c, dt) {
  c.joy = Math.max(0, (c.joy || 0) - dt); if (!c.path.length) return true;
  const inn = c.room >= 0; let left = c.sp * dt * (inn ? 1.2 : 1);
  while (left > 0 && c.path.length) {
    const [x, y] = c.path[0], dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy);
    if (Math.abs(dx) > 3) c.dir = dx > 0 ? 1 : -1;
    c.back = dy < 0 && -dy > Math.abs(dx); // đi vào phía trong thì thấy lưng
    c.ph += Math.min(d, left) * D.STEP / (inn ? INSIDE * roomDepth(c.y) : HALL * depth(c.y)); // bước chân theo đúng quãng đường
    if (d <= left) { c.x = x; c.y = y; left -= d; c.path.shift(); } else { c.x += dx / d * left; c.y += dy / d * left; left = 0; }
  }
  return !c.path.length;
}
function tickFloor(fl, dt) {
  const s = S.s, f = s.floors[fl], w = S.crowd[fl]; if (f.state !== 'open') return;
  const come = f.units.filter(Boolean).length / 18 * (f.theme === 'food' ? 1.1 : 1) * traffic() * pull(fl);
  if (Math.random() < come * dt) spawn(fl);

  f.units.forEach((u, i) => {
    if (!u) return; const q = w.q[i], head = q[0], R = D.room(u.id);
    if (head && !head.path.length) {
      w.serve[i] += dt;
      if (w.serve[i] >= serveTime(u)) {
        w.serve[i] = 0; q.shift(); q.forEach((c, j) => { c.path = [R.queue(j)]; });
        const add = price(u, fl); s.money += add; s.stats.earned += add; u.today += add; u.served++; feed(); s.stats.served++;
        s.today.sold += add; s.today.count++; s.today.goods += goods(u, fl);
        head.buys++; head.last = i; head.item = D.GOOD[u.id] || 'bag'; head.joy = .9;
        const free = R.seats.map((v, k) => w.rs[i][k] ? -1 : k).filter(k => k >= 0);
        if (free.length && Math.random() < .6) { const k = pick(free); w.rs[i][k] = head.id; head.seat = k; head.st = 'toChair'; walkIn(head, ...R.seats[k].stand); }
        else { head.st = 'exit'; walkIn(head, ...DOOR); }
      }
    } else w.serve[i] = 0;
  });

  for (let n = w.cats.length - 1; n >= 0; n--) {
    const c = w.cats[n], there = c.st === 'sit' || c.st === 'chair' ? true : step(c, dt); if (!there) continue;
    const u = f.units[c.unit], q = w.q[c.unit], R = c.room >= 0 && u ? D.room(u.id) : null;
    if (c.st === 'go') { // bước qua cửa, từ đây toạ độ là của phòng
      if (!u) { leave(c, fl); continue; }
      c.room = c.unit; [c.x, c.y] = DOOR; c.todo = Math.random() < .55 ? 1 : 0; c.st = 'browse'; c.t = 0; nextStop(c, u, q, D.room(u.id), s, fl);
    } else if (c.st === 'browse') { c.t -= dt; c.back = false; if (c.spot) c.dir = c.spot; if (c.t <= 0) nextStop(c, u, q, R, s, fl); }
    else if (c.st === 'queue') { c.dir = 1; c.back = true; c.joy = 0; }
    else if (c.st === 'toChair') { const p = R.seats[c.seat]; c.st = 'chair'; c.t = rnd(8, 14); c.dir = p.dir; c.back = false; c.x = p.x; c.y = p.y; }
    else if (c.st === 'chair') { c.t -= dt; if (c.t <= 0) { w.rs[c.room][c.seat] = null; [c.x, c.y] = R.seats[c.seat].stand; c.seat = undefined; if (D.EAT.has(c.item)) c.item = null; c.st = 'exit'; c.fed = true; walkIn(c, ...DOOR); } }
    else if (c.st === 'exit') { // trở ra sảnh
      const p = D.SLOTS[c.room]; c.room = -1; [c.x, c.y] = p.door;
      const r = Math.random(), free = f.fit.seat ? w.seats.map((v, k) => v ? -1 : k).filter(k => k >= 0) : [];
      if (c.lost) leave(c, fl);
      else if (!c.fed && r < .35 && free.length) { const k = pick(free); w.seats[k] = c.id; c.seat = k; c.st = 'toSeat'; go(c, ...D.SEATS[k].stand); }
      else if (r < (f.theme === 'fun' ? .85 : .65) && c.buys < 3) choose(fl, c); else leave(c, fl);
      c.path.unshift(p.out);
    }
    else if (c.st === 'toSeat') { const q = D.SEATS[c.seat]; c.st = 'sit'; c.t = rnd(9, 16); c.dir = q.dir; c.back = false; c.x = q.x; c.y = q.y; }
    else if (c.st === 'sit') { c.t -= dt; if (c.t <= 0) { w.seats[c.seat] = null; [c.x, c.y] = D.SEATS[c.seat].stand; c.seat = undefined; if (D.EAT.has(c.item)) c.item = null; leave(c, fl); } }
    else if (c.st === 'leave') w.cats.splice(n, 1);
  }
}
/** Trong tiệm: xem đồ một hai chỗ rồi xếp hàng; hàng dài quá thì bỏ về. */
function nextStop(c, u, q, R, s, fl) {
  if (c.todo > 0) { c.todo--; const [x, y, d] = pick(R.browse); c.spot = d; c.t = rnd(1.5, 3); return walkIn(c, x, y); }
  c.spot = 0;
  if (q.length < queueMax) { c.st = 'queue'; q.push(c); return walkIn(c, ...R.queue(q.length - 1)); }
  s.today.lost++; u.lost = (u.lost || 0) + 1; c.last = c.unit; c.lost = true; c.st = 'exit'; walkIn(c, ...DOOR);
}

// ---------- vào trong một tiệm ----------
export function enter(unit) { if (!S.s.floors[S.s.floor].units[unit]) return false; S.room = { unit, crew: [] }; S.fx = []; makeCrew(); return true; }
export function exitRoom() { S.room = null; S.fx = []; }
function makeCrew() {
  const u = S.s.floors[S.s.floor].units[S.room.unit]; if (!u) { S.room = null; return; }
  const R = D.room(u.id), old = S.room.crew;
  S.room.crew = D.ROOMS[u.id].crew.slice(0, u.crew).map((d, i) => old[i] || { i, ...d, room: 0, x: i ? DOOR[0] : R.posts[0][0][0], y: i ? DOOR[1] : R.posts[0][0][1], dir: 1, ph: 0, sp: 78, lane: 60, path: [], at: 0, t: 0, act_: !i });
}
/** Nhân viên của tiệm: chủ tiệm đứng quầy, hai người kia đi qua lại giữa hai chỗ làm. */
function tickRoom(dt) {
  if (!S.room) return; const fl = S.s.floor, u = S.s.floors[fl].units[S.room.unit]; if (!u) { S.room = null; return; }
  const R = D.room(u.id), q = S.crowd[fl].q[S.room.unit];
  for (const a of S.room.crew) {
    if (!a.i) { a.dir = R.posts[0][0][2]; a.busy = q.length > 0 && !q[0].path.length; continue; }
    if (!step(a, dt)) continue;
    const p = R.posts[a.i];
    if (!a.act_) { if (a.x !== p[a.at][0] || a.y !== p[a.at][1]) { walkIn(a, p[a.at][0], p[a.at][1]); continue; } a.act_ = true; a.back = false; a.dir = p[a.at][2]; a.t = rnd(6, 11); continue; }
    a.t -= dt; if (a.t <= 0) { a.act_ = false; a.at = 1 - a.at; walkIn(a, p[a.at][0], p[a.at][1]); }
  }
}

let acc = 0;
/** Tiến thời gian dt giây. hold: đang đọc bảng hoặc đang chờ quyết định, chỉ việc xây tầng chạy tiếp. Tua nhanh thì chia nhỏ để mèo vẫn đi đúng đường. */
export function tick(dt, hold) {
  const s = S.s; if (!s) return;
  for (const e of S.fx) e.t += dt; S.fx = S.fx.filter(e => e.t < 1.3); if (S.say && (S.say.t += dt) > 5) S.say = null;
  if (hold || s.ask) return advanceBuild(dt);
  for (let k = 0; k < s.speed && !s.ask; k++) step1(dt);
  acc += dt; if (acc > 5) { acc = 0; save(); }
}
function step1(dt) {
  const s = S.s; advanceBuild(dt); for (let i = 0; i < s.floors.length; i++) tickFloor(i, dt); tickRoom(dt);
  s.clock += dt; if (s.clock >= D.DAY) return settle(); tickAsk(dt);
}
