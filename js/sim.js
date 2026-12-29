// Mô phỏng trung tâm thương mại. Không đụng tới giao diện, nên chạy được cả trong Node để kiểm thử.
import * as D from './data.js';

export const KEY = 'meo-mall-save-1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// room: tiệm đang xem bên trong ({ unit, crew }), không lưu lại
export const S = { s: null, crowd: [], fx: [], guest: null, room: null, cam: null, listeners: [] };
export const on = fn => S.listeners.push(fn);
const emit = (type, data) => S.listeners.forEach(f => f(type, data));

const newFloor = () => ({ state: 'none', theme: null, units: Array(D.UNITS).fill(null), left: 0, total: 0 });
const newShop = id => ({ id, up: { machine: 0, seats: 0, till: 0, decor: 0 }, crew: 1, cash: 0, today: 0, served: 0 });

export function newGame(mgr = 0, name = 'AOEN Mall') {
  const floors = D.FLOORS.map(newFloor);
  floors[0].state = 'open'; floors[0].theme = 'market';
  floors[0].units[0] = newShop('apple'); floors[0].units[1] = newShop('donut');
  S.s = {
    v: 1, rules: 2, mgr, name, branch: 1, cityId: 0, book: {}, gift: { day: today(), streak: 0 }, guestIn: 20, money: D.START_MONEY, floor: 0,
    floors, staff: [], nextId: 1, ad: 0, adCd: 0, event: null, eventIn: 60,
    stats: { shops: 2, served: 0, earned: 0 }, rate: 0, sound: true, coach: 0, saved: Date.now(),
  };
  resetCrowd();
  return S.s;
}
/** Bản lưu của lối chơi cũ (cấp độ, lương, phân ca): giữ tiền, tầng và tiệm; người không còn việc thì hoàn lại tiền. */
function migrate(d) {
  if (d.rules === 2) return d;
  const seen = new Set(), keep = [];
  for (const p of d.staff || []) { const k = p.floor + p.role; if (D.ROLES[p.role] && !seen.has(k)) { seen.add(k); keep.push({ id: p.id, role: p.role, floor: p.floor, name: p.name, face: p.face, cat: p.cat }); } else d.money += 3000; }
  for (const k of ['lv', 'xp', 'gems', 'day', 'hour', 'mood', 'cands', 'candLeft', 'step', 'chest', 'chestDay', 'day_', 'waiting']) delete d[k];
  return Object.assign(d, { rules: 2, branch: 1, staff: keep, event: null, eventIn: 60, stats: { shops: d.stats?.shops || 0, served: d.stats?.served || 0, earned: 0 } });
}
export function resetCrowd() { S.crowd = D.FLOORS.map(() => ({ cats: [], crew: [], next: 1, q: Array(D.UNITS).fill(0).map(() => []), rs: Array(D.UNITS).fill(0).map(() => [null, null, null, null]), serve: Array(D.UNITS).fill(0), seats: Array(D.SEATS.length).fill(null) })); S.fx = []; S.guest = null; if (S.room) makeCrew(); }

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
    S.s = migrate(d); S.s.book ||= {}; S.s.gift ||= { day: '', streak: 0 }; S.s.cityId ??= (S.s.branch - 1) % D.CITY.length; S.s.guestIn ??= 15; resetCrowd(); return true;
  } catch { return false; }
}
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } S.s = null; };

/** Tiền kiếm được lúc không mở game: 20% tốc độ gần nhất, tối đa 4 giờ. */
export function offline(now = Date.now()) {
  const s = S.s, sec = clamp((now - s.saved) / 1000, 0, 4 * 3600);
  advanceBuild(sec);
  if (sec < 60) return 0;
  const got = Math.round(s.rate * sec * 0.2 / 10) * 10;
  s.money += got; return got;
}

// ---------- chỉ số ----------
export const staffOn = (fl, role) => S.s.staff.find(p => p.floor === fl && p.role === role);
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
export const shopLevel = u => 1 + Math.floor(Object.values(u.up).reduce((a, b) => a + b, 0) / 4);
export const price = (u, fl) => Math.round(D.SHOP[u.id].rate / 2.65 * (1 + .08 * u.up.decor) * (1 + .1 * (shopLevel(u) - 1)) * (staffOn(fl, 'baker') ? 1.12 : 1) * (u.crew > 2 ? 1.12 : 1) * (S.s.floors[fl].theme === D.SHOP[u.id].theme ? D.MATCH : 1)
  * (1 + pairBonus() * partners(fl, S.s.floors[fl].units.indexOf(u)).length) * (D.CITY[S.s.cityId].hot?.includes(u.id) ? 1.5 : 1) * bookBonus() * branchBonus());
export const serveTime = (u, fl) => 3.2 / (1 + .2 * u.up.machine) / (staffOn(fl, 'barista') ? 1.3 : 1) / (u.crew > 1 ? 1.25 : 1);
export const queueMax = u => 3 + u.up.seats;
export const tillMax = u => Math.round(D.SHOP[u.id].rate * 6 * (1 + .6 * u.up.till) * branchBonus() * bookBonus());
const round100 = n => Math.round(n / 100) * 100;
export const shopCost = (fl, id) => round100(D.SHOP[id].cost * D.FLOOR_MULT[fl]);
export const upCost = (u, id, fl) => { const b = D.UPGRADES.find(x => x.id === id).cost; return round100(b * (D.SHOP[u.id].cost / 8500 * .5 + .5) * Math.pow(1.6, u.up[id]) * D.FLOOR_MULT[fl]); };
export const crewCost = (u, fl) => round100(D.SHOP[u.id].cost * (u.crew > 1 ? .4 : .2) * D.FLOOR_MULT[fl]);
export const roleCost = (fl, role) => round100(D.ROLES[role].cost * D.FLOOR_MULT[fl]);

// ---------- sao ----------
/** Ba mục tiêu của một tầng và tiến độ hiện tại. */
export function goals(fl) {
  const u = S.s.floors[fl].units.filter(Boolean), up = u.filter(x => Object.values(x.up).some(n => n > 0)).length;
  return [
    { text: `Mở ${D.STAR_SHOPS} tiệm`, v: Math.min(u.length, D.STAR_SHOPS), goal: D.STAR_SHOPS },
    { text: `Mở đủ ${D.UNITS} tiệm`, v: u.length, goal: D.UNITS },
    { text: `Nâng cấp cả ${D.UNITS} tiệm`, v: up, goal: D.UNITS },
  ];
}
export const floorStars = fl => { if (S.s.floors[fl].state !== 'open') return 0; const g = goals(fl), done = g.map(x => x.v >= x.goal); return done[0] + done[1] + (done[1] && done[2]); };
export const totalStars = () => S.s.floors.reduce((n, f, i) => n + floorStars(i), 0);
export const MAX_STARS = D.FLOORS.length * 3;
/** Vì sao chưa xây được tầng i; chuỗi rỗng nghĩa là xây được. */
export function floorLock(i) {
  if (!i) return ''; if (S.s.floors[i - 1].state !== 'open') return `Cần xây xong tầng ${i} trước`;
  return floorStars(i - 1) < D.STARS_NEXT ? `Tầng ${i} cần đủ ${D.STARS_NEXT} sao: mới mở ${goals(i - 1)[1].v}/${D.UNITS} tiệm` : '';
}
/** Làm một việc rồi báo nếu tầng vừa được thêm sao. */
function starred(fl, act) { const a = floorStars(fl); act(); const b = floorStars(fl); if (b > a) emit('star', { floor: fl, n: b }); }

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
  starred(fl, () => { f.units[unit] = newShop(id); s.stats.shops++; }); return ok();
}
export function upgrade(fl, unit, id) {
  const u = S.s.floors[fl].units[unit]; if (!u || !(id in u.up)) return fail('Không nâng được');
  if (u.up[id] >= D.UP_MAX) return fail('Đã tối đa');
  if (!pay(upCost(u, id, fl))) return poor(upCost(u, id, fl));
  starred(fl, () => u.up[id]++); return ok();
}
/** Tuyển người tiếp theo cho riêng một tiệm (tối đa 3 người). */
export function hireCrew(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u) return fail('Chưa có tiệm'); if (u.crew >= 3) return fail('Tiệm đã đủ người');
  if (!pay(crewCost(u, fl))) return poor(crewCost(u, fl)); u.crew++; if (S.room?.unit === unit && fl === S.s.floor) makeCrew(); return ok();
}
export function collect(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u || u.cash <= 0) return 0;
  const n = u.cash; u.cash = 0; S.s.money += n; return n;
}
/** Thu tiền mọi tiệm trên một tầng. */
export const cashOn = fl => S.s.floors[fl].units.reduce((n, u) => n + (u ? u.cash : 0), 0);
export const collectAll = fl => S.s.floors[fl].units.reduce((n, u, i) => n + collect(fl, i), 0);
/** Đổi chỗ hai ô trên cùng tầng (ô trống cũng được), để ghép các tiệm hợp nhau. Đổi không mất tiền. */
export function swap(fl, a, b) {
  const units = S.s.floors[fl].units; if (a === b || !(a in units) || !(b in units) || (!units[a] && !units[b])) return fail('Không đổi được');
  [units[a], units[b]] = [units[b], units[a]];
  const w = S.crowd[fl]; w.cats = []; w.q = w.q.map(() => []); w.rs = w.rs.map(() => [null, null, null, null]); w.serve.fill(0); w.seats.fill(null); // khách trong sảnh đi lại từ đầu
  if (S.guest?.fl === fl) S.guest = null;
  return ok();
}
/** Thuê một mèo làm cho cả tầng. */
export function hire(fl, role) {
  const s = S.s, r = D.ROLES[role]; if (!r || s.floors[fl].state !== 'open') return fail('Chưa thuê được');
  if (staffOn(fl, role)) return fail(`Tầng này đã có ${r.name.toLowerCase()}`);
  if (!pay(roleCost(fl, role))) return poor(roleCost(fl, role));
  const used = new Set(s.staff.map(p => p.name));
  s.staff.push({ id: s.nextId++, role, floor: fl, face: r.face, cat: r.cat, name: pick(D.NAMES.filter(n => !used.has(n))) }); return ok();
}
export const staffBy = id => S.s.staff.find(p => p.id === id);
export function advert() {
  const s = S.s; if (s.ad > 0) return fail('Quảng cáo đang chạy');
  if (s.adCd > 0) return fail(`Chờ ${Math.ceil(s.adCd)} giây nữa`);
  if (!pay(600)) return poor(600);
  s.ad = 45; s.adCd = 90; return ok();
}
/** Giải quyết chuyện bất ngờ: được thưởng xu. */
export function solve() {
  const s = S.s; if (!s.event) return fail('Đã xử lý xong');
  const n = Math.max(500, Math.round(s.rate * 15 / 100) * 100), done = D.EVENTS.find(x => x.id === s.event.id).done;
  s.money += n; s.event = null; s.eventIn = rnd(90, 160); save(); return { ok: true, msg: `${done}! Được thưởng ${fmt(n)} xu`, n };
}
/** Đủ 15 sao thì mở chi nhánh ở một thành phố tự chọn: xây lại từ đầu, giá bán cao hơn, Sổ mèo giữ nguyên. */
export function newBranch(cityId = (S.s.cityId + 1) % D.CITY.length) {
  const old = S.s; if (totalStars() < MAX_STARS) return fail(`Cần đủ ${MAX_STARS} sao`);
  if (!D.CITY[cityId] || cityId === old.cityId) return fail('Chọn thành phố khác');
  const s = newGame(old.mgr, old.name); Object.assign(s, { branch: old.branch + 1, cityId, book: old.book, gift: old.gift, sound: old.sound, calm: old.calm, text: old.text, coach: 99 });
  S.room = null; save(); return { ok: true };
}

// ---------- quà mỗi ngày ----------
export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const dayNo = t => Math.round(Date.parse(t) / 864e5);
export const giftReady = (day = today()) => S.s.gift.day !== day;
/** Ngày thứ mấy trong chuỗi 7 ngày nếu nhận hôm nay; bỏ một ngày thì tính lại từ đầu. */
export const giftDay = (day = today()) => dayNo(day) - dayNo(S.s.gift.day) === 1 ? S.s.gift.streak % 7 + 1 : 1;
export const giftCoins = n => Math.max(1500 * n, round100(S.s.rate * 60 * n));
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
function callGuest(fl) {
  const list = D.GUESTS.filter(g => guestSpot(fl, g) >= 0); if (!list.length) return false;
  // ưu tiên mèo chưa có trong sổ, rồi mèo chưa đủ tim
  const weight = g => !S.s.book[g.id] ? (g.need.length > 1 || g.city !== undefined ? 6 : 4) : S.s.book[g.id] < D.GUEST_HEARTS ? 1 : .3;
  let r = Math.random() * list.reduce((n, g) => n + weight(g), 0); const g = list.find(x => (r -= weight(x)) < 0) || list[0];
  const c = { def: g, fl, x: D.ENTRY[0].x, y: D.ENTRY[0].y, path: [], dir: 1, ph: 0, sp: 62, st: 'stroll', t: 0, room: -1 };
  go(c, ...D.SLOTS[guestSpot(fl, g)].out); S.guest = c; return true;
}
/** Chỉ ghé tầng đang xem. Không ai đón thì một lúc sau tự về. */
function tickGuest(dt) {
  const s = S.s, c = S.guest;
  if (!c) { if (S.room) return; s.guestIn -= dt; if (s.guestIn <= 0) s.guestIn = callGuest(s.floor) ? rnd(30, 50) : 5; return; }
  if (c.fl !== s.floor) { S.guest = null; return; }
  c.t += dt; if (!step(c, dt)) return;
  if (c.st !== 'stroll') S.guest = null;
  else if (c.t > D.GUEST_STAY) { c.st = 'leave'; go(c, D.ENTRY[0].x, D.ENTRY[0].y); }
  else go(c, ...spot());
}
/** Chạm vào khách quý: khách đi vào tiệm, trả tiền hậu và vào Sổ mèo. */
export function welcome() {
  const c = S.guest; if (!c || c.st !== 'stroll') return fail('Khách đã đi mất');
  const i = guestSpot(c.fl, c.def); if (i < 0) return fail('Tiệm khách muốn không còn ở đó');
  const s = S.s, g = c.def, had = s.book[g.id] || 0, rare = g.city !== undefined ? 3 : g.need.length;
  const n = round100(Math.max(400, s.rate * 8) * rare);
  s.money += n; s.book[g.id] = Math.min(D.GUEST_HEARTS, had + 1);
  c.st = 'visit'; c.sp = 130; c.joy = 2; go(c, ...D.SLOTS[i].out); c.path.push(D.SLOTS[i].door);
  save(); return { ok: true, def: g, n, isNew: !had, hearts: s.book[g.id], unit: i };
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
const spot = () => { const t = rnd(0, PERI), i = AT.findLastIndex(a => a <= t), k = (t - AT[i]) / LEN[i], [a, b] = L[i], [c, d] = L[(i + 1) % L.length]; return [a + (c - a) * k, b + (d - b) * k]; };
/** Tìm đường: ra hành lang, đi vòng theo chiều ngắn hơn, rồi rẽ vào chỗ cần tới. */
export function go(c, x, y) {
  const w = 1 + (c.lane ??= rnd(-48, 48)) / 900, [mx, my] = D.MID, out = (px, py) => [mx + (px - mx) * w, my + (py - my) * w];
  const [t0, ax, ay] = onLoop(c.x, c.y), [t1, bx, by] = onLoop(x, y), fwd = (t1 - t0 + PERI) % PERI, cw = fwd <= PERI / 2, span = cw ? fwd : PERI - fwd;
  const mids = L.map(([px, py], i) => [cw ? (AT[i] - t0 + PERI) % PERI : (t0 - AT[i] + PERI) % PERI, px, py]).filter(q => q[0] > 1 && q[0] < span - 1).sort((p, q) => p[0] - q[0]);
  c.path = [out(ax, ay), ...mids.map(q => out(q[1], q[2])), out(bx, by), [x, y]];
}
const walkIn = (c, x, y) => { const a = AISLE + (c.lane || 0) * .4; c.path = Math.abs(c.y - y) < 40 && Math.abs(c.x - x) < 200 ? [[x, y]] : [[a, c.y], [a, y], [x, y]]; };

function spawn(fl) {
  const w = S.crowd[fl]; if (w.cats.length > 44) return;
  const e = pick(D.entryOn()), c = { id: w.next++, k: Math.floor(Math.random() * 8), x: e.x, y: e.y, path: [], st: 'walk', unit: -1, room: -1, sp: rnd(76, 100), dir: 1, ph: Math.random() * 6, buys: 0, t: 0 };
  w.cats.push(c); choose(fl, c);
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
  if (w.q[c.unit].length >= queueMax(f.units[c.unit])) c.unit = near(c, list); // nhìn thấy đông thì thử tiệm khác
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
// chữ bay lên: at là toạ độ trên sảnh, rat là toạ độ trong phòng; chỉ hiện ở nơi đang xem
function fx(fl, unit, text, kind, at, rat) {
  if (fl !== S.s.floor) return; const p = S.room ? (S.room.unit === unit ? rat : null) : at; if (p) S.fx.push({ x: p[0], y: p[1], text, kind, t: 0 });
}
const roof = i => [D.SLOTS[i].x, D.SLOTS[i].y - D.MALL.h];

function tickFloor(fl, dt) {
  const s = S.s, f = s.floors[fl], w = S.crowd[fl]; if (f.state !== 'open') return;
  const shops = f.units.filter(Boolean).length;
  const rate = shops / 4.3 * (s.ad > 0 ? 2 : 1) * (f.theme === 'food' ? 1.1 : 1);
  if (Math.random() < rate * dt) spawn(fl);

  f.units.forEach((u, i) => {
    if (!u) return; const q = w.q[i], head = q[0], R = D.room(u.id);
    if (head && !head.path.length) {
      w.serve[i] += dt;
      if (w.serve[i] >= serveTime(u, fl)) {
        w.serve[i] = 0; q.shift(); q.forEach((c, j) => { c.path = [R.queue(j)]; });
        const p = price(u, fl), add = Math.min(p, Math.max(0, tillMax(u) - u.cash));
        u.cash += add; u.today += add; u.served++; s.stats.earned += add; s.stats.served++;
        fx(fl, i, add > 0 ? '+' + add : 'Két đầy!', add > 0 ? 'coin' : 'full', roof(i), R.till);
        head.buys++; head.last = i; head.item = D.GOOD[u.id] || 'bag'; head.joy = .9;
        const free = R.seats.map((v, k) => w.rs[i][k] ? -1 : k).filter(k => k >= 0);
        if (free.length && Math.random() < .6) { const k = pick(free); w.rs[i][k] = head.id; head.seat = k; head.st = 'toChair'; walkIn(head, ...R.seats[k].stand); }
        else { head.st = 'exit'; walkIn(head, ...DOOR); }
      }
    } else w.serve[i] = 0;
    if (u.cash > 0 && staffOn(fl, 'cashier')) { u.auto = (u.auto || 0) + dt; if (u.auto > 5) { u.auto = 0; const n = collect(fl, i); fx(fl, i, '+' + n, 'coin', roof(i), R.till); } }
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
      const r = Math.random(), free = w.seats.map((v, k) => v ? -1 : k).filter(k => k >= 0);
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
  if (q.length < queueMax(u)) { c.st = 'queue'; q.push(c); return walkIn(c, ...R.queue(q.length - 1)); }
  fx(fl, c.room, 'Đông quá!', 'sad', D.SLOTS[c.room].door, [c.x, c.y - 190]); c.last = c.unit; c.lost = true; c.st = 'exit'; walkIn(c, ...DOOR);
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

/** Nhân viên của tầng đi lại trên sảnh và làm việc của mình. Chỉ để nhìn, không đổi chỉ số. */
function tickCrew(fl, dt) {
  const f = S.s.floors[fl], w = S.crowd[fl]; if (f.state !== 'open') return;
  const duty = S.s.staff.filter(p => p.floor === fl);
  w.crew = w.crew.filter(a => duty.some(p => p.id === a.id));
  for (const p of duty) if (!w.crew.some(a => a.id === p.id)) w.crew.push({ id: p.id, x: D.ENTRY[0].x, y: D.ENTRY[0].y, room: -1, path: [], dir: 1, ph: 0, sp: 80, act: false, t: 0 });
  for (const a of w.crew) {
    if (!step(a, dt)) continue;
    if (!a.act) { a.act = true; a.t = rnd(4, 7); a.back = false; continue; }
    a.t -= dt; if (a.t > 0) continue;
    a.act = false; const p = duty.find(p => p.id === a.id), shops = f.units.map((u, i) => i).filter(i => f.units[i]);
    if (!shops.length || Math.random() < .25) go(a, ...spot());
    else { const free = shops.filter(i => !w.crew.some(b => b !== a && b.unit === i)), i = a.unit = pick(free.length ? free : shops); const [x, y] = D.SLOTS[i].out; go(a, x + 74 * D.SLOTS[i].side, y + 18); }
  }
}

let acc = 0;
/** Tiến thời gian dt giây. hold: đang tạm dừng hoặc đang mở bảng, chỉ việc xây tầng chạy tiếp. */
export function tick(dt, hold) {
  const s = S.s; if (!s) return;
  advanceBuild(dt);
  for (const e of S.fx) e.t += dt; S.fx = S.fx.filter(e => e.t < 1.3);
  if (hold) return;
  s.ad = Math.max(0, s.ad - dt); s.adCd = Math.max(0, s.adCd - dt);
  const e0 = s.stats.earned;
  for (let i = 0; i < s.floors.length; i++) { tickFloor(i, dt); tickCrew(i, dt); }
  tickRoom(dt); tickGuest(dt);
  s.rate += ((s.stats.earned - e0) / dt - s.rate) * Math.min(1, dt / 60);
  if (s.event) { s.event.t = (s.event.t || 0) + dt; if (s.event.t > D.EVENT_STAY) { s.event = null; s.eventIn = rnd(90, 160); } }
  else { s.eventIn -= dt; if (s.eventIn <= 0) { s.event = { id: pick(D.EVENTS).id, t: 0 }; emit('event', s.event); } }
  acc += dt; if (acc > 5) { acc = 0; save(); }
}
