// Mô phỏng trung tâm thương mại. Không đụng tới giao diện, nên chạy được cả trong Node để kiểm thử.
import * as D from './data.js';
import * as H from './shift.js';

export const KEY = 'meo-mall-save-1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// room: tiệm đang xem bên trong ({ unit, crew }); shift: ca đang đứng quầy. Cả hai không lưu lại.
export const S = { s: null, crowd: [], fx: [], shift: null, room: null, cam: null, listeners: [] };
export const on = fn => S.listeners.push(fn);
const emit = (type, data) => S.listeners.forEach(f => f(type, data));

const newFloor = () => ({ state: 'none', theme: null, units: Array(D.UNITS).fill(null), left: 0, total: 0 });
const newShop = id => ({ id, up: { machine: 0, seats: 0, decor: 0 }, crew: 1, stars: 0, best: 0, today: 0, served: 0 });

export function newGame(mgr = 0, name = 'AOEN Mall') {
  const floors = D.FLOORS.map(newFloor);
  floors[0].state = 'open'; floors[0].theme = 'market';
  floors[0].units[0] = newShop('apple'); floors[0].units[1] = newShop('donut');
  S.s = {
    v: 1, rules: 3, mgr, name, branch: 1, cityId: 0, book: {}, gift: { day: today(), streak: 0 }, money: D.START_MONEY, floor: 0,
    floors, rush: null, rushIn: 0, stats: { shifts: 0, served: 0, earned: 0 }, rate: 0, sound: true, coach: 0, saved: Date.now(),
  };
  S.shift = null; resetCrowd();
  return S.s;
}
/** Bản lưu của lối chơi cũ: giữ tiền, tầng, tiệm và Sổ mèo; những thứ đã bỏ (nhân viên cả tầng, nâng két, tiền trong két) thì hoàn lại xu. */
function migrate(d) {
  if (d.rules === 3) return d;
  d.money += (d.staff || []).reduce((n, p) => n + 6000 * ((p.floor || 0) + 1), 0);
  for (const f of d.floors) for (const u of f.units) if (u) { d.money += (u.cash || 0) + 2500 * (u.up.till || 0); u.up = { machine: u.up.machine || 0, seats: u.up.seats || 0, decor: u.up.decor || 0 }; u.stars = 0; u.best = 0; delete u.cash; delete u.auto; }
  const keep = { v: 1, rules: 3, rush: null, rushIn: 0, coach: 0, rate: 0, stats: { shifts: 0, served: d.stats?.served || 0, earned: 0 }, branch: d.branch || 1 };
  for (const k of ['mgr', 'name', 'cityId', 'book', 'gift', 'money', 'floor', 'floors', 'sound', 'calm', 'text', 'saved']) if (d[k] !== undefined) keep[k] = d[k];
  return keep;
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
    S.s = migrate(d); S.s.book ||= {}; S.s.gift ||= { day: '', streak: 0 }; S.s.cityId ??= (S.s.branch - 1) % D.CITY.length; resetCrowd(); return true;
  } catch { return false; }
}
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } S.s = null; };

/** Tiền các tiệm tự bán được lúc không mở game: một nửa tốc độ gần nhất, tối đa 4 giờ. */
export function offline(now = Date.now()) {
  const s = S.s, sec = clamp((now - s.saved) / 1000, 0, 4 * 3600);
  advanceBuild(sec);
  if (sec < 60) return 0;
  const got = Math.round(s.rate * sec * 0.5 / 10) * 10;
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
export const price = (u, fl) => Math.round(D.SHOP[u.id].rate / 2.65 * (1 + .1 * u.up.decor) * (S.s.floors[fl].theme === D.SHOP[u.id].theme ? D.MATCH : 1)
  * (1 + pairBonus() * partners(fl, S.s.floors[fl].units.indexOf(u)).length) * (D.CITY[S.s.cityId].hot?.includes(u.id) ? 1.5 : 1) * bookBonus() * branchBonus());
/** Phần tiệm tự bán khi bạn không đứng quầy: ít thôi, tiệm càng nhiều sao bán càng khá. */
export const idleShare = u => .04 + .05 * u.stars;
export const serveTime = 3.2, queueMax = 3;
const round100 = n => Math.round(n / 100) * 100;
export const shopCost = (fl, id) => round100(D.SHOP[id].cost * D.FLOOR_MULT[fl]);
export const upCost = (u, id, fl) => { const b = D.UPGRADES.find(x => x.id === id).cost; return round100(b * (D.SHOP[u.id].cost / 8500 * .5 + .5) * Math.pow(1.6, u.up[id]) * D.FLOOR_MULT[fl]); };
export const crewCost = (u, fl) => round100(D.SHOP[u.id].cost * (u.crew > 1 ? .4 : .2) * D.FLOOR_MULT[fl]);

// ---------- sao ----------
export const floorStars = fl => S.s.floors[fl].units.reduce((n, u) => n + (u ? u.stars : 0), 0);
export const totalStars = () => S.s.floors.reduce((n, f, i) => n + floorStars(i), 0);
export const branchReady = () => S.s.floors.every(f => f.state === 'open') && totalStars() >= D.STARS_BRANCH;
/** Vì sao chưa xây được tầng i; chuỗi rỗng nghĩa là xây được. */
export function floorLock(i) {
  if (!i) return ''; if (S.s.floors[i - 1].state !== 'open') return `Cần xây xong tầng ${i} trước`;
  return floorStars(i - 1) < D.STARS_NEXT ? `Tầng ${i} cần ${D.STARS_NEXT} sao, đang có ${floorStars(i - 1)}` : '';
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
const s_rush = (fl, i) => S.s.rush?.fl === fl && S.s.rush.unit === i;
/** Đổi chỗ hai ô trên cùng tầng (ô trống cũng được), để ghép các tiệm hợp nhau. Đổi không mất tiền. */
export function swap(fl, a, b) {
  const units = S.s.floors[fl].units; if (a === b || !(a in units) || !(b in units) || (!units[a] && !units[b])) return fail('Không đổi được');
  [units[a], units[b]] = [units[b], units[a]];
  const w = S.crowd[fl]; w.cats = []; w.q = w.q.map(() => []); w.rs = w.rs.map(() => [null, null, null, null]); w.serve.fill(0); w.seats.fill(null); // khách trong sảnh đi lại từ đầu
  if (s_rush(fl, a) || s_rush(fl, b)) S.s.rush = null;
  return ok();
}
// ---------- đứng ca ----------
/** Ca tiếp theo của một tiệm: ca 1 đến 3 để lấy sao, đủ 3 sao thì là ca đông khách. */
export const nextLevel = u => Math.min(u.stars, D.LEVELS.length - 1);
const easeOf = (u, goal) => Math.min(Math.floor(goal * .4), (u.fails || 0) * (goal > 14 ? 2 : 1)); // thua thì lần sau cần ít khách hơn, bớt nhiều nhất bốn phần mười
/** Đủ 3 sao thì ca đông khách khó dần: thắng thì lần sau thêm một khách và xu nhiều hơn 10%, thua thì lùi một bậc. */
const heat = u => u.stars < D.SHOP_STARS ? 0 : u.heat || 0;
export const shiftInfo = (u, fl) => { const n = nextLevel(u), L = D.LEVELS[n], theme = D.SHOP[u.id].theme, hot = heat(u), full = Math.round(L.goal[theme] * (1 + .07 * fl)); return { ...L, name: hot ? `${L.name} ${hot + 1}` : L.name, bonus: hot * 10, kind: D.KINDS[theme], goal: full - easeOf(u, full) + hot, time: L.time + 3 * u.up.machine, x2: s_rush(fl, S.s.floors[fl].units.indexOf(u)) }; };
export function startShift(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u) return fail('Chưa có tiệm');
  S.shift = H.newShift({ id: u.id, lvl: nextLevel(u), fl, unit, up: u.up, crew: u.crew, price: price(u, fl), mult: (s_rush(fl, unit) ? 2 : 1) * (1 + .1 * heat(u)), goal: shiftInfo(u, fl).goal, guest: guestFor(fl, unit), easy: !S.s.stats.shifts });
  return { ok: true, shift: S.shift };
}
/** Tính kết quả khi hết ca. Thua vẫn giữ xu đã bán được. */
export function endShift() {
  const sh = S.shift, s = S.s; if (!sh?.over) return null; S.shift = null;
  const u = s.floors[sh.fl].units[sh.unit], win = H.won(sh), star = win && u.stars < D.SHOP_STARS, before = floorStars(sh.fl);
  s.money += sh.coins; s.stats.shifts++; s.stats.served += sh.served; s.stats.earned += sh.coins; u.today += sh.coins; u.served += sh.served;
  const record = sh.coins > u.best && u.best > 0; u.best = Math.max(u.best, sh.coins); if (!star && u.stars >= D.SHOP_STARS) u.heat = clamp((u.heat || 0) + (win ? 1 : -1), 0, 12); if (star) u.stars++; u.fails = win || heat(u) ? 0 : (u.fails || 0) + 1;
  if (s_rush(sh.fl, sh.unit)) { s.rush = null; s.rushIn = 20; }
  let guest = null; if (sh.met) { const had = s.book[sh.met.id] || 0; s.book[sh.met.id] = Math.min(D.GUEST_HEARTS, had + 1); guest = { def: sh.met, isNew: !had, hearts: s.book[sh.met.id] }; }
  const after = floorStars(sh.fl), opened = before < D.STARS_NEXT && after >= D.STARS_NEXT && s.floors[sh.fl + 1]?.state === 'none' ? sh.fl + 1 : 0;
  save(); return { win, star, stars: u.stars, coins: sh.coins, served: sh.served, goal: sh.goal, best: sh.best, record, guest, opened, unit: sh.unit, id: sh.id };
}
/** Bỏ ngang ca đang chơi: không tính gì cả. */
export const quitShift = () => { S.shift = null; };
/** Đủ sao thì mở chi nhánh ở một thành phố tự chọn: xây lại từ đầu, giá bán cao hơn, Sổ mèo giữ nguyên. */
export function newBranch(cityId = (S.s.cityId + 1) % D.CITY.length) {
  const old = S.s; if (!branchReady()) return fail(`Cần đủ 5 tầng và ${D.STARS_BRANCH} sao`);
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
/** Khách quý nào sẽ ghé tiệm này trong ca tới: ưu tiên mèo chưa có trong sổ. Cặp tiệm thì ghé bên nào cũng được. */
export function guestFor(fl, unit, rng = Math.random) {
  const s = S.s, list = D.GUESTS.filter(g => { const i = guestSpot(fl, g); return i === unit || (i >= 0 && g.need.length > 1 && partners(fl, i).includes(unit) && s.floors[fl].units[unit].id === g.need[1]); });
  const fresh = list.filter(g => !s.book[g.id]), old = list.filter(g => s.book[g.id] && s.book[g.id] < D.GUEST_HEARTS);
  if (fresh.length && rng() < .6) return fresh[Math.floor(rng() * fresh.length)];
  return old.length && rng() < .35 ? old[Math.floor(rng() * old.length)] : null;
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
  const rate = f.units.filter(Boolean).length / 4.3 * (f.theme === 'food' ? 1.1 : 1);
  if (Math.random() < rate * dt) spawn(fl);

  f.units.forEach((u, i) => {
    if (!u) return; const q = w.q[i], head = q[0], R = D.room(u.id);
    if (head && !head.path.length) {
      w.serve[i] += dt;
      if (w.serve[i] >= serveTime) {
        w.serve[i] = 0; q.shift(); q.forEach((c, j) => { c.path = [R.queue(j)]; });
        const add = Math.max(1, Math.round(price(u, fl) * idleShare(u))); // tiệm tự bán lặt vặt, tiền vào ví luôn
        s.money += add; s.stats.earned += add; u.today += add; u.served++;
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
  if (q.length < queueMax) { c.st = 'queue'; q.push(c); return walkIn(c, ...R.queue(q.length - 1)); }
  c.last = c.unit; c.lost = true; c.st = 'exit'; walkIn(c, ...DOOR);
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

/** Giờ đông khách: một tiệm trên tầng đang xem được nhân đôi xu cho ca tới. Đứng ca xong thì đổi sang tiệm khác. */
function tickRush(dt) {
  const s = S.s, f = s.floors[s.floor]; if (s.rush && (s.rush.fl !== s.floor || !f.units[s.rush.unit])) { if (S.shift) return; s.rush = null; s.rushIn = 0; }
  if (s.rush || S.shift || !s.stats.shifts || f.state !== 'open') return; s.rushIn -= dt; if (s.rushIn > 0) return;
  const list = f.units.map((u, i) => i).filter(i => f.units[i] && i !== s.lastRush); if (f.units.filter(Boolean).length < 2) return; s.lastRush = pick(list); s.rush = { fl: s.floor, unit: s.lastRush };
}

let acc = 0;
/** Tiến thời gian dt giây. hold: đang tạm dừng hoặc đang mở bảng, chỉ việc xây tầng chạy tiếp. */
export function tick(dt, hold) {
  const s = S.s; if (!s) return;
  advanceBuild(dt);
  for (const e of S.fx) e.t += dt; S.fx = S.fx.filter(e => e.t < 1.3);
  if (hold) return;
  if (S.shift) H.tick(S.shift, dt);
  const e0 = s.stats.earned;
  for (let i = 0; i < s.floors.length; i++) tickFloor(i, dt);
  tickRoom(dt); tickRush(dt);
  s.rate += ((s.stats.earned - e0) / dt - s.rate) * Math.min(1, dt / 60);
  acc += dt; if (acc > 5) { acc = 0; save(); }
}
