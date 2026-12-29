// Mô phỏng trung tâm thương mại. Không đụng tới giao diện, nên chạy được cả trong Node để kiểm thử.
import * as D from './data.js';

export const KEY = 'meo-mall-save-1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// room: tiệm đang xem bên trong ({ unit, crew }), không lưu lại
export const S = { s: null, crowd: [], fx: [], room: null, cam: null, listeners: [] };
export const on = fn => S.listeners.push(fn);
const emit = (type, data) => S.listeners.forEach(f => f(type, data));

const newFloor = () => ({ state: 'none', theme: null, units: Array(D.UNITS).fill(null), left: 0, total: 0 });
const newShop = id => ({ id, up: { machine: 0, seats: 0, till: 0, decor: 0 }, crew: 1, cash: 0, today: 0, served: 0 });

export function newGame(mgr = 0, name = 'AOEN Mall') {
  const floors = D.FLOORS.map(newFloor);
  floors[0].state = 'open'; floors[0].theme = 'market';
  floors[0].units[0] = newShop('apple'); floors[0].units[1] = newShop('donut');
  S.s = {
    v: 1, mgr, name, money: 50000, gems: 30, lv: 1, xp: 0, day: 1, hour: D.OPEN_H, mood: 82, floor: 0,
    floors, staff: [], nextId: 1, cands: [], candLeft: 0, ad: 0, adCd: 0,
    event: null, eventIn: 70, step: {}, chest: 0, chestDay: 0,
    stats: { shops: 2, served: 0, hired: 0, upgrades: 0 },
    day_: freshDay(), rate: 0, sound: true, coach: 0, saved: Date.now(), waiting: false,
  };
  refreshCands(); resetCrowd();
  return S.s;
}
const freshDay = () => ({ rev: [0, 0, 0, 0, 0], served: 0, lost: 0, events: 0, spent: 0 });
export function resetCrowd() { S.crowd = D.FLOORS.map(() => ({ cats: [], crew: [], next: 1, q: Array(D.UNITS).fill(0).map(() => []), rs: Array(D.UNITS).fill(0).map(() => [null, null, null, null]), serve: Array(D.UNITS).fill(0), seats: Array(D.SEATS.length).fill(null) })); S.fx = []; if (S.room) makeCrew(); }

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
    S.s = d; resetCrowd(); return true;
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
export const xpNeed = lv => Math.round(70 * Math.pow(lv, 1.45));
export function addXp(n) {
  const s = S.s; s.xp += n;
  while (s.xp >= xpNeed(s.lv)) { s.xp -= xpNeed(s.lv); s.lv++; s.gems += 10; emit('level', s.lv); }
}
export const shiftNow = () => { const h = S.s.hour; return h < 13 ? 0 : h < 18 ? 1 : 2; };
export const working = (p, sh = shiftNow()) => p.shifts[sh] && p.energy > 5;
export const onDuty = (fl, role) => S.s.staff.filter(p => p.floor === fl && p.role === role && working(p));
const skill = p => (p.speed + p.kind + p.hard) / 300;
const boost = (fl, role, max) => { const l = onDuty(fl, role); return l.length ? Math.max(...l.map(skill)) * max : 0; };
export const shopLevel = u => 1 + Math.floor(Object.values(u.up).reduce((a, b) => a + b, 0) / 4);
export const price = (u, fl) => Math.round(D.SHOP[u.id].rate / 2.65 * (1 + .08 * u.up.decor) * (1 + .1 * (shopLevel(u) - 1)) * (1 + boost(fl, 'baker', .25)) * (u.crew > 2 ? 1.12 : 1) * (S.s.floors[fl].theme === D.SHOP[u.id].theme ? D.MATCH : 1));
export const serveTime = (u, fl) => 3.2 / (1 + .2 * u.up.machine) / (1 + boost(fl, 'barista', .6)) / (u.crew > 1 ? 1.25 : 1);
export const queueMax = u => 3 + u.up.seats;
export const tillMax = u => Math.round(D.SHOP[u.id].rate * 6 * (1 + .6 * u.up.till));
export const upCost = (u, id) => { const b = D.UPGRADES.find(x => x.id === id).cost; return Math.round(b * (D.SHOP[u.id].cost / 8500 * .5 + .5) * Math.pow(1.6, u.up[id]) / 100) * 100; };
export const staffMax = () => 4 + 2 * S.s.floors.filter(f => f.state === 'open').length;
export const crewCost = u => Math.round(D.SHOP[u.id].cost * (u.crew > 1 ? .4 : .2) / 100) * 100;
export const crewWage = u => (u.crew - 1) * Math.round(D.SHOP[u.id].rate * .5 / 10) * 10;
export const wages = () => S.s.staff.reduce((a, p) => a + p.wage, 0) + S.s.floors.reduce((a, f) => a + f.units.reduce((b, u) => b + (u ? crewWage(u) : 0), 0), 0);
export const stars = () => clamp(1 + S.s.mood / 25, 1, 5);

// ---------- hành động của người chơi ----------
const fail = msg => ({ ok: false, msg });
const ok = (msg) => { save(); return { ok: true, msg }; };
const poor = n => fail(`Thiếu ${fmt(n - S.s.money)} xu`);
const pay = n => { if (S.s.money < n) return false; S.s.money -= n; return true; };

export function buildFloor(i, theme) {
  const s = S.s, f = s.floors[i], d = D.FLOORS[i];
  if (!f || f.state !== 'none' || !D.THEMES[theme]) return fail('Tầng này không xây được');
  if (i > 0 && s.floors[i - 1].state !== 'open') return fail(`Cần xây xong tầng ${i} trước`);
  if (s.lv < d.lv) return fail(`Cần đạt cấp ${d.lv}`);
  if (!pay(d.cost)) return poor(d.cost);
  const quick = s.staff.some(p => p.role === 'tech' && working(p)) ? .8 : 1;
  Object.assign(f, { state: 'build', theme, left: d.time * quick, total: d.time * quick });
  addXp(30); return ok();
}
export const rushCost = i => Math.max(1, Math.ceil(S.s.floors[i].left / 12));
export function rush(i) {
  const s = S.s, f = s.floors[i]; if (f.state !== 'build') return fail('Tầng đã xong');
  const c = rushCost(i); if (s.gems < c) return fail(`Thiếu ${c - s.gems} kim cương`);
  s.gems -= c; f.left = 0; advanceBuild(0); return ok();
}
function advanceBuild(dt) {
  S.s.floors.forEach((f, i) => {
    if (f.state !== 'build') return;
    f.left = Math.max(0, f.left - dt);
    if (f.left <= 0) { f.state = 'open'; addXp(60); emit('floor', i); }
  });
}
export function openShop(fl, unit, id) {
  const s = S.s, f = s.floors[fl], d = D.SHOP[id];
  if (f.state !== 'open' || f.units[unit] || !d) return fail('Ô này không mở được');
  if (f.units.some(u => u && u.id === id)) return fail('Tầng này đã có tiệm đó');
  if (s.lv < d.lv) return fail(`Cần đạt cấp ${d.lv}`);
  if (!pay(d.cost)) return poor(d.cost);
  f.units[unit] = newShop(id); s.stats.shops++; addXp(25); return ok();
}
export function upgrade(fl, unit, id) {
  const u = S.s.floors[fl].units[unit]; if (!u || !(id in u.up)) return fail('Không nâng được');
  if (u.up[id] >= D.UP_MAX) return fail('Đã tối đa');
  if (!pay(upCost(u, id))) return poor(upCost(u, id));
  u.up[id]++; S.s.stats.upgrades++; addXp(12); return ok();
}
/** Tuyển người tiếp theo cho riêng một tiệm (tối đa 3 người). */
export function hireCrew(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u) return fail('Chưa có tiệm'); if (u.crew >= 3) return fail('Tiệm đã đủ người');
  if (!pay(crewCost(u))) return poor(crewCost(u)); u.crew++; if (S.room?.unit === unit && fl === S.s.floor) makeCrew(); addXp(15); return ok();
}
export function collect(fl, unit) {
  const u = S.s.floors[fl].units[unit]; if (!u || u.cash <= 0) return 0;
  const n = u.cash; u.cash = 0; S.s.money += n; return n;
}
/** Thu tiền mọi tiệm trên một tầng. */
export const cashOn = fl => S.s.floors[fl].units.reduce((n, u) => n + (u ? u.cash : 0), 0);
export const collectAll = fl => S.s.floors[fl].units.reduce((n, u, i) => n + collect(fl, i), 0);
export function refreshCands() {
  const s = S.s, faces = [...D.FACES].sort(() => Math.random() - .5).slice(0, 3);
  s.cands = faces.map(f => {
    const v = () => Math.round(rnd(45, 96)), a = [v(), v(), v()], q = (a[0] + a[1] + a[2]) / 3;
    const used = new Set(s.staff.map(p => p.name)), free = D.NAMES.filter(n => !used.has(n));
    return { ...f, name: pick(free.length ? free : D.NAMES), quote: pick(D.QUOTES), speed: a[0], kind: a[1], hard: a[2], wage: Math.round(q * 9 / 50) * 50, cost: Math.round(q * 32 / 100) * 100 };
  });
  s.candLeft = 180;
}
export function hire(i) {
  const s = S.s, c = s.cands[i]; if (!c) return fail('Ứng viên đã đi mất');
  if (s.staff.length >= staffMax()) return fail('Hết chỗ, xây thêm tầng để tuyển tiếp');
  if (!pay(c.cost)) return poor(c.cost);
  const { cost, quote, ...p } = c;
  s.staff.push({ ...p, id: s.nextId++, energy: 100, floor: s.floors[s.floor].state === 'open' ? s.floor : 0, shifts: [true, true, false] });
  s.cands.splice(i, 1); s.stats.hired++; addXp(15); return ok();
}
export const skipCand = i => { S.s.cands.splice(i, 1); };
export const staffBy = id => S.s.staff.find(p => p.id === id);
export function fire(id) { S.s.staff = S.s.staff.filter(p => p.id !== id); save(); }
export function advert() {
  const s = S.s; if (s.ad > 0) return fail('Quảng cáo đang chạy');
  if (s.adCd > 0) return fail(`Chờ ${Math.ceil(s.adCd)} giây nữa`);
  if (!pay(600)) return poor(600);
  s.ad = 45; s.adCd = 90; return ok();
}
export function solve(how) {
  const s = S.s, e = s.event; if (!e) return fail('Đã xử lý xong');
  const d = D.EVENTS.find(x => x.id === e.id);
  if (how === 'tech') {
    const t = s.staff.find(p => p.role === 'tech' && working(p)); if (!t) return fail('Không có mèo kỹ thuật đang trực');
    if (!pay(800)) return poor(800); t.energy = Math.max(0, t.energy - 20);
  } else if (!pay(d.cost)) return poor(d.cost);
  s.event = null; s.eventIn = rnd(130, 220); s.mood = clamp(s.mood + 4, 0, 100); addXp(15); return ok();
}
// nhiệm vụ
export const mission = m => { const k = S.s.step[m.id] || 0; if (k >= m.steps.length) return null; const goal = m.steps[k], v = Math.min(goal, m.value(S.s)); return { m, goal, v, done: v >= goal, coin: m.coin * (k + 1) }; };
export const missions = () => D.MISSIONS.map(mission).filter(Boolean);
export function claim(id) {
  const x = mission(D.MISSIONS.find(m => m.id === id)); if (!x || !x.done) return fail('Chưa xong');
  S.s.step[id] = (S.s.step[id] || 0) + 1; S.s.money += x.coin; S.s.chest = Math.min(4, S.s.chest + 1); addXp(20); return ok();
}
export function openChest() { if (S.s.chest < 4) return fail('Cần nhận 4 nhiệm vụ'); S.s.chest = 0; S.s.gems += 20; return ok(); }

// ---------- cuối ngày ----------
export function report() {
  const s = S.s, rev = s.day_.rev.reduce((a, b) => a + b, 0), power = s.floors.filter(f => f.state === 'open').length * 250 + s.floors.reduce((a, f) => a + f.units.filter(Boolean).length, 0) * 60;
  return { rev, power, wages: wages(), net: rev - power - wages() };
}
export function nextDay() {
  const s = S.s, r = report();
  s.money = Math.max(0, s.money - r.power - r.wages);
  s.day++; s.hour = D.OPEN_H; s.waiting = false; s.day_ = freshDay();
  for (const p of s.staff) p.energy = clamp(p.energy + 30, 0, 100);
  for (const f of s.floors) for (const u of f.units) if (u) { u.today = 0; u.served = 0; }
  addXp(20); save();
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
  const e = pick(D.entryOn(fl)), c = { id: w.next++, k: Math.floor(Math.random() * 8), x: e.x, y: e.y, path: [], st: 'walk', unit: -1, room: -1, sp: rnd(76, 100), dir: 1, ph: Math.random() * 6, buys: 0, t: 0 };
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
function leave(c, fl) { const E = D.entryOn(fl), e = [pick(E), pick(E)].sort((a, b) => walk(c, a.x, a.y) - walk(c, b.x, b.y))[0]; c.st = 'leave'; c.unit = -1; go(c, e.x, e.y); }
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
  const evening = f.theme === 'food' && s.hour >= 18 ? 1.15 : 1;
  const rate = shops / 4.3 * (0.5 + s.mood / 160) * (s.ad > 0 ? 2 : 1) * evening;
  if (!s.waiting && s.hour < D.CLOSE_H - .7 && Math.random() < rate * dt) spawn(fl);

  f.units.forEach((u, i) => {
    if (!u) return; const q = w.q[i], head = q[0], R = D.room(u.id);
    if (head && !head.path.length) {
      w.serve[i] += dt;
      if (w.serve[i] >= serveTime(u, fl)) {
        w.serve[i] = 0; q.shift(); q.forEach((c, j) => { c.path = [R.queue(j)]; });
        const p = price(u, fl), add = Math.min(p, Math.max(0, tillMax(u) - u.cash));
        u.cash += add; u.today += add; u.served++; s.day_.rev[fl] += add; s.day_.served++; s.stats.served++; addXp(1);
        fx(fl, i, add > 0 ? '+' + add : 'Két đầy!', add > 0 ? 'coin' : 'full', roof(i), R.till);
        head.buys++; head.last = i; head.item = D.GOOD[u.id] || 'bag'; head.joy = .9;
        const free = R.seats.map((v, k) => w.rs[i][k] ? -1 : k).filter(k => k >= 0);
        if (free.length && Math.random() < .6) { const k = pick(free); w.rs[i][k] = head.id; head.seat = k; head.st = 'toChair'; walkIn(head, ...R.seats[k].stand); }
        else { head.st = 'exit'; walkIn(head, ...DOOR); }
      }
    } else w.serve[i] = 0;
    if (u.cash > 0 && onDuty(fl, 'cashier').length) { u.auto = (u.auto || 0) + dt; if (u.auto > 5) { u.auto = 0; const n = collect(fl, i); fx(fl, i, '+' + n, 'coin', roof(i), R.till); } }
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
  s.day_.lost++; s.mood = clamp(s.mood - .25, 0, 100); fx(fl, c.room, 'Đông quá!', 'sad', D.SLOTS[c.room].door, [c.x, c.y - 190]); c.last = c.unit; c.lost = true; c.st = 'exit'; walkIn(c, ...DOOR);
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

/** Nhân viên đang trực đi lại trên sảnh và làm việc của mình. Chỉ để nhìn, không đổi chỉ số. */
function tickCrew(fl, dt) {
  const f = S.s.floors[fl], w = S.crowd[fl]; if (f.state !== 'open') return;
  const duty = S.s.staff.filter(p => p.floor === fl && working(p));
  w.crew = w.crew.filter(a => duty.some(p => p.id === a.id));
  for (const p of duty) if (!w.crew.some(a => a.id === p.id)) w.crew.push({ id: p.id, x: D.ENTRY[0].x, y: D.ENTRY[0].y, room: -1, path: [], dir: 1, ph: 0, sp: 80, act: false, t: 0 });
  for (const a of w.crew) {
    if (!step(a, dt)) continue;
    if (!a.act) { a.act = true; a.t = rnd(4, 7); a.back = false; continue; }
    a.t -= dt; if (a.t > 0) continue;
    a.act = false; const p = duty.find(p => p.id === a.id), shops = f.units.map((u, i) => i).filter(i => f.units[i]);
    if (p.role === 'guard' || p.role === 'cleaner' || !shops.length) go(a, ...spot());
    else { const free = shops.filter(i => !w.crew.some(b => b !== a && b.unit === i)), i = a.unit = pick(free.length ? free : shops); const [x, y] = D.SLOTS[i].out; go(a, x + 74 * D.SLOTS[i].side, y + 18); }
  }
}

let acc = 0;
/** Tiến thời gian dt giây. hold: đang tạm dừng hoặc đang mở bảng, chỉ việc xây tầng và danh sách ứng viên chạy tiếp. */
export function tick(dt, hold) {
  const s = S.s; if (!s) return;
  advanceBuild(dt);
  for (const e of S.fx) e.t += dt; S.fx = S.fx.filter(e => e.t < 1.3);
  if (hold && !s.waiting) { s.candLeft -= dt; if (s.candLeft <= 0) refreshCands(); }
  if (s.waiting || hold) return;
  const before = shiftNow();
  s.hour += dt / D.HOUR;
  s.ad = Math.max(0, s.ad - dt); s.adCd = Math.max(0, s.adCd - dt);
  s.candLeft -= dt; if (s.candLeft <= 0) refreshCands();
  const rev0 = s.day_.rev.reduce((a, b) => a + b, 0);
  for (let i = 0; i < s.floors.length; i++) { tickFloor(i, dt); tickCrew(i, dt); }
  tickRoom(dt);
  s.rate += ((s.day_.rev.reduce((a, b) => a + b, 0) - rev0) / dt - s.rate) * Math.min(1, dt / 60);

  for (const p of s.staff) p.energy = clamp(p.energy + (working(p) ? -10 * (1.4 - p.hard / 150) : 16) * dt / (5 * D.HOUR), 0, 100);
  // hài lòng tiến dần về mức mục tiêu
  let decor = 0, n = 0; for (const f of s.floors) for (const u of f.units) if (u) { decor += u.up.decor; n++; }
  const open = s.floors.filter(f => f.state === 'open').length;
  const clean = s.floors.reduce((a, f, i) => a + (f.state === 'open' && onDuty(i, 'cleaner').length ? 1 : 0), 0) / open;
  const target = clamp(76 + clean * 12 + (n ? decor / n : 0) * 3 - (s.event ? 25 : 0), 0, 100);
  s.mood += (target - s.mood) * dt / 70;

  if (!s.event) { const g = s.floors.some((f, i) => onDuty(i, 'guard').length) ? .5 : 1; s.eventIn -= dt * g; if (s.eventIn <= 0 && s.hour < 20.5) { s.event = { id: pick(D.EVENTS).id }; s.day_.events++; emit('event', s.event); } }
  if (s.hour >= D.CLOSE_H) { s.hour = D.CLOSE_H; s.waiting = true; for (let i = 0; i < 5; i++) for (let k = 0; k < D.UNITS; k++) collect(i, k); resetCrowd(); emit('dayend'); }
  else if (shiftNow() !== before) emit('shift', shiftNow());
  acc += dt; if (acc > 5) { acc = 0; save(); }
}
