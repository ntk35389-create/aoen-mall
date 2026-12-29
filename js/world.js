// Vẽ một tầng lên canvas và xử lý kéo, chụm hai ngón, lăn chuột.
import * as D from './data.js';
import * as M from './sim.js';
import { drawCat, setImages } from './rig.js';
const { S, clamp } = M;

const img = {}, wait = new Set();
const CORE = ['hall', 'empty', 'build', 'elevator', 'gate', 'escalator', 'atrium', 'fountain', 'sofa', 'cart', 'ride', 'map', 'vending', 'box', 'tree', 'bench', 'chair', 'round', 'goods', 'gear', 'kit', ...Array.from({ length: 8 }, (_, i) => 'rig' + i)];
const load = k => new Promise((res, rej) => { const i = new Image(); i.onload = () => { img[k] = i; res(i); }; i.onerror = () => rej(new Error('Không tải được hình ' + k)); i.src = `assets/img/${k}.webp`; });
/** Hình của tiệm chỉ tải khi cần; trong lúc chờ trả về null. */
function need(k) { if (img[k]) return img[k]; if (!wait.has(k)) { wait.add(k); load(k).catch(() => setTimeout(() => wait.delete(k), 3000)); } return null; }
export function loadImages(progress) { let n = 0; return Promise.all(CORE.map(k => load(k).then(() => progress(++n / CORE.length)))); }
const roomArt = id => ['r_', 'c_', 'd_'].map(p => p + id);
export const preRoom = id => Promise.all(roomArt(id).map(k => img[k] || load(k)));

let cv, cx, mini, mx, W = 1, H = 1, dpr = 1, onTap = () => {}, time = 0;
export const cam = { x: 300, y: 600, z: .7, vx: 0, vy: 0, to: null };
// cảnh đang xem: trong tiệm, tầng đã mở, hoặc tầng trống
const dim = () => S.room ? D.ROOM : S.s?.floors[S.s.floor].state === 'open' ? D.WORLD : D.RAW;
const minZ = () => S.room ? Math.min(W / D.ROOM.w, H * .74 / D.ROOM.h) : Math.max(H * .56 / dim().h, W / dim().w);
const baseZ = () => S.room ? Math.min(Math.max(W / D.ROOM.w, H * .7 / D.ROOM.h), H * .86 / D.ROOM.h) : dim() === D.RAW ? H * 1.05 / D.RAW.h : H / 1800;
const maxZ = () => baseZ() * 3;
const TOP = 150, BOT = 120; // chỗ cho thanh trên và menu dưới, tính theo px màn hình

export function init(canvas, minimap, tap) {
  setImages(img); cv = canvas; cx = cv.getContext('2d'); mini = minimap; mx = mini.getContext('2d'); onTap = tap;
  mini.width = 224; mini.height = 185; resize(); new ResizeObserver(resize).observe(cv); bind(); home();
  for (const f of S.s.floors) f.units.forEach((u, i) => u && need(D.SLOTS[i].side === 'r' ? 's_' + u.id : D.SLOTS[i].side + '_' + u.id));
}
function resize() {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  W = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); limit();
}
export function home() { cam.z = baseZ(); [cam.x, cam.y] = S.room ? [450, 640] : dim() === D.WORLD ? [905, 900] : [560, 640]; cam.vx = cam.vy = 0; cam.to = null; limit(); }
function limit() {
  const d = dim(); cam.z = clamp(cam.z, minZ(), maxZ()); const hw = W / 2 / cam.z;
  cam.x = hw * 2 >= d.w ? d.w / 2 : clamp(cam.x, hw, d.w - hw);
  const lo = (H / 2 - (S.room ? 92 : TOP * .62)) / cam.z, hi = d.h - (H / 2 - BOT) / cam.z;
  cam.y = lo > hi ? (lo + hi) / 2 : clamp(cam.y, lo, hi);
}
const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
export const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
function zoomAt(sx, sy, z) { const [x, y] = toWorld(sx, sy); cam.z = clamp(z, minZ(), maxZ()); cam.x = x - (sx - W / 2) / cam.z; cam.y = y - (sy - H / 2) / cam.z; limit(); }
export function zoomStep(f) { cam.vx = cam.vy = 0; cam.to = { z: clamp((cam.to?.z ?? cam.z) * f, minZ(), maxZ()), x: cam.x, y: cam.y }; }
export function focusUnit(i, z) { const q = D.SLOTS[i]; cam.vx = cam.vy = 0; cam.to = { x: q.x, y: q.y - 90, z: z ? baseZ() * z : cam.z }; }
export function place(i) { focusUnit(i); Object.assign(cam, cam.to); cam.to = null; limit(); }

function bind() {
  const pt = new Map(); let moved = 0, pinch = null, last = 0, lastTap = 0;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const mid = () => { const [a, b] = [...pt.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
  cv.addEventListener('pointerdown', e => {
    try { cv.setPointerCapture(e.pointerId); } catch { /* con trỏ giả lập */ }
    if (!pt.size) moved = 0; pt.set(e.pointerId, pos(e)); cam.vx = cam.vy = 0; cam.to = null; last = performance.now();
    if (pt.size === 2) { pinch = mid(); moved = 99; }
  });
  cv.addEventListener('pointermove', e => {
    const o = pt.get(e.pointerId); if (!o) return; const p = pos(e); pt.set(e.pointerId, p);
    if (pt.size === 2 && pinch) { const m = mid(); cam.x -= (m.x - pinch.x) / cam.z; cam.y -= (m.y - pinch.y) / cam.z; zoomAt(m.x, m.y, cam.z * m.d / pinch.d); pinch = m; return; }
    const dx = p[0] - o[0], dy = p[1] - o[1], now = performance.now(), dt = Math.max(8, now - last); last = now;
    moved += Math.hypot(dx, dy); if (moved < 7) return;
    cam.x -= dx / cam.z; cam.y -= dy / cam.z; cam.vx = cam.vx * .6 - dx / dt * 400 / cam.z; cam.vy = cam.vy * .6 - dy / dt * 400 / cam.z; limit();
  });
  const end = e => {
    if (!pt.has(e.pointerId)) return; const p = pt.get(e.pointerId); pt.delete(e.pointerId); if (pt.size < 2) pinch = null;
    if (performance.now() - last > 80) cam.vx = cam.vy = 0;
    if (!pt.size && moved < 7 && e.type === 'pointerup') {
      const used = tap(...toWorld(...p)), now = performance.now();
      if (!used && now - lastTap < 300) { cam.to = null; const z = cam.z < baseZ() * 1.3 ? baseZ() * 1.8 : baseZ(); const [x, y] = toWorld(...p); cam.to = { x, y, z }; }
      lastTap = used ? 0 : now;
    }
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.to = null; const [x, y] = pos(e); if (e.ctrlKey || !e.shiftKey) zoomAt(x, y, cam.z * Math.exp(-clamp(e.deltaY, -80, 80) * .004)); else { cam.x += e.deltaY / cam.z; limit(); } }, { passive: false });
  // bản đồ nhỏ: chạm hoặc kéo để nhảy tới chỗ đó
  const jump = e => { const r = mini.getBoundingClientRect(); cam.vx = cam.vy = 0; cam.to = null; cam.x = (e.clientX - r.left) / r.width * dim().w; cam.y = (e.clientY - r.top) / r.height * dim().h; limit(); };
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jump(e); }); mini.addEventListener('pointermove', e => { if (e.buttons) jump(e); });
}

const topOf = i => { const q = D.SLOTS[i], u = S.s.floors[S.s.floor].units[i], m = u && img[(q.side === 'r' ? 's' : q.side) + '_' + u.id]; return m ? q.w * m.height / m.width : 390; };
function tap(x, y) {
  const f = S.s.floors[S.s.floor]; if (f.state !== 'open') return false;
  if (S.room) {
    const u = f.units[S.room.unit], R = u && D.room(u.id); if (!u) return false;
    if (Math.abs(x - R.till[0]) < 130 && Math.abs(y - R.till[1] + 185) < 62 && u.cash > 0) { onTap('cash', S.room.unit); return true; }
    if (Math.abs(x - 450) < 130 && y > 1120) { onTap('out'); return true; }
    if (S.room.crew.some(a => Math.abs(x - a.x) < 60 && y < a.y && y > a.y - 210)) { onTap('crew'); return true; }
    return false;
  }
  const hit = [...D.SLOTS.keys()].sort((a, b) => D.SLOTS[b].sort - D.SLOTS[a].sort);
  for (const i of hit) { const q = D.SLOTS[i], u = f.units[i], t = q.y - topOf(i); if (u && u.cash > 0 && Math.abs(x - q.x) < 110 && y < t + 22 && y > t - 75) { onTap('cash', i); return true; } }
  for (const i of hit) { const q = D.SLOTS[i], u = f.units[i]; if (Math.abs(x - q.x) < q.w / 2 && y < q.y + 12 && y > q.y - (u ? topOf(i) : 230)) { onTap(u ? 'shop' : 'empty', i); return true; } }
  for (const k of ['elevator', 'escalator']) { const e = D.PROPS.find(p => p.k === k); if (Math.abs(x - e.x) < 130 && y < e.y && y > e.y - 330) { onTap('lift'); return true; } }
  return false;
}

// ---------- vẽ ----------
const shadow = (x, y, w, a = .2) => { cx.fillStyle = `rgba(88,72,150,${a})`; cx.beginPath(); cx.ellipse(x, y - 4, w / 2, w * .1, 0, 0, 7); cx.fill(); };
const sprite = (k, x, y, w) => { const i = img[k], h = w * i.height / i.width; cx.drawImage(i, x - w / 2, y - h, w, h); return h; };
function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
function pill(text, x, y, a, b, col, size = 26) {
  cx.font = `800 ${size}px "Baloo 2"`; const w = cx.measureText(text).width + size * 1.5, h = size * 1.75;
  const g = cx.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, a); g.addColorStop(1, b);
  cx.fillStyle = 'rgba(42,91,184,.28)'; rr(x - w / 2, y - h / 2 + 5, w, h, h / 2); cx.fill();
  cx.fillStyle = g; cx.strokeStyle = '#fff'; cx.lineWidth = 4; rr(x - w / 2, y - h / 2, w, h, h / 2); cx.fill(); cx.stroke();
  cx.fillStyle = col; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(text, x, y + size * .08);
}
function coin(x, y, r) {
  cx.fillStyle = '#F29A1F'; cx.beginPath(); cx.arc(x, y + r * .12, r, 0, 7); cx.fill(); cx.fillStyle = '#FFD95A'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.strokeStyle = '#E98A12'; cx.lineWidth = r * .12; cx.beginPath(); cx.arc(x, y, r * .72, 0, 7); cx.stroke();
  cx.fillStyle = '#E98A12'; cx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .2 : r * .46; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } cx.fill();
}
const SKY = '93,180,247';
/** Có nằm trong khung nhìn không; ngoài khung thì khỏi vẽ cho máy đỡ nóng. */
const seen = (x, y, w, h) => Math.abs(x - cam.x) < W / 2 / cam.z + w / 2 + 20 && y > cam.y - H / 2 / cam.z - 20 && y - h < cam.y + H / 2 / cam.z + 20;
function person(key, o) {
  if (!seen(o.x, o.y, 160, 240)) return;
  const inn = !!S.room, d = inn ? M.roomDepth(o.y) * M.INSIDE : M.depth(o.y) * M.HALL;
  o = { t: time, scale: d, ...o, y: o.y - (o.lift || 0) }; if (o.mode !== 'sit') shadow(o.x, o.y + 2, 178 * d, .22 * (o.alpha ?? 1)); drawCat(cx, key, o);
}
function chair(x, y, dir, d) { const i = img.chair, s = .52 * d; shadow(x, y + 2, 140 * d, .2); cx.save(); cx.translate(x - dir * 10 * d, y); cx.scale(dir * s, s); cx.drawImage(i, -i.width * .52, -i.height); cx.restore(); }

export function draw(dt) {
  time += dt; const s = S.s; if (!s || !cx) return;
  if (cam.to) { const k = 1 - Math.exp(-dt * 11); cam.x += (cam.to.x - cam.x) * k; cam.y += (cam.to.y - cam.y) * k; cam.z += (cam.to.z - cam.z) * k; limit(); if (Math.abs(cam.to.z - cam.z) < .002 && Math.hypot(cam.to.x - cam.x, cam.to.y - cam.y) < 2) cam.to = null; }
  else if (Math.abs(cam.vx) + Math.abs(cam.vy) > 4) { cam.x += cam.vx * dt; cam.y += cam.vy * dt; const f = Math.exp(-dt * 4.5); cam.vx *= f; cam.vy *= f; limit(); }
  const f = s.floors[s.floor], view = S.room ? 'room' : f.state === 'open' ? 'hall' : f.state === 'build' ? 'build' : 'empty', d = dim();
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingQuality = 'high';
  const view2 = () => cx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (W / 2 - cam.x * cam.z), dpr * (H / 2 - cam.y * cam.z));
  if (view === 'room') { drawRoom(s, f, view2); mini.style.visibility = 'hidden'; return; }
  mini.style.visibility = '';
  const [, y0] = toScreen(0, 0), [, y1] = toScreen(0, d.h);
  cx.fillStyle = view === 'hall' ? '#cfc6ea' : '#a9afb9'; cx.fillRect(0, 0, W, H);
  cx.fillStyle = view === 'empty' ? '#c3cad4' : '#5db4f7'; cx.fillRect(0, 0, W, Math.max(0, y0) + 2);
  cx.fillStyle = view === 'hall' ? '#cfc6ea' : view === 'build' ? '#d3d4de' : '#a9afb9'; cx.fillRect(0, y1 - 2, W, H);
  view2();
  if (view === 'hall') cx.drawImage(floorArt(f.theme, s.floor), 0, 0, d.w, d.h); else cx.drawImage(img[view], 0, 0, d.w, d.h);
  const g = cx.createLinearGradient(0, -2, 0, 90), top = view === 'empty' ? '195,202,212' : SKY; g.addColorStop(0, `rgba(${top},1)`); g.addColorStop(1, `rgba(${top},0)`); cx.fillStyle = g; cx.fillRect(0, -2, d.w, 92);
  if (view === 'hall') drawFloor(s, f);
  drawMini(view, f, d);
}

// Nền tầng vẽ sẵn một lần: tường kính, gạch, viền hành lang, thảm trước cửa tiệm.
const ACC = { market: ['#FFF6E4', '#F6E8CF', '#7CCB8E'], food: ['#FFF2E2', '#FBE2C8', '#F6A15B'], fashion: ['#FFF0F6', '#F9DDEA', '#EE8FB8'], fun: ['#F1EEFF', '#DFD9FB', '#8E7BEA'] };
let art = null, artKey = '';
function floorArt(theme, fl) {
  const key = theme + (fl ? 1 : 0); if (key === artKey) return art;
  const k = .85, c = art || document.createElement('canvas'), x = c.getContext('2d'), { w, h } = D.WORLD, [A, B, C] = ACC[theme]; c.width = w * k; c.height = h * k; x.setTransform(k, 0, 0, k, 0, 0);
  const wall = 500; x.fillStyle = A; x.fillRect(0, 0, w, h);
  for (let j = 0, y = wall; y < h; j++) { const th = 84 + j * 2.2; for (let i = 0; i < w / 150; i++) { x.fillStyle = (i + j) % 2 ? A : B; x.fillRect(i * 150, y, 150, th); } x.fillStyle = 'rgba(160,140,190,.16)'; x.fillRect(0, y, w, 2.5); y += th; }
  x.fillStyle = 'rgba(160,140,190,.14)'; for (let i = 0; i < w / 150; i++) x.fillRect(i * 150, wall, 2.5, h);
  // nắng hắt từ cửa kính
  for (let i = 0; i < 7; i++) { const gx = 120 + i * 440, g = x.createLinearGradient(0, wall, 0, wall + 700); g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(gx, wall); x.lineTo(gx + 210, wall); x.lineTo(gx + 330, wall + 700); x.lineTo(gx + 60, wall + 700); x.fill(); }
  // hành lang vòng quanh
  const ring = (o, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.roundRect(D.LOOP.l - o, D.LOOP.t - o, D.LOOP.r - D.LOOP.l + 2 * o, D.LOOP.b - D.LOOP.t + 2 * o, Math.max(20, 110 + o)); x.stroke(); };
  x.globalAlpha = .3; ring(0, 190, C); x.globalAlpha = .5; ring(0, 172, '#fff'); x.globalAlpha = .8; ring(96, 7, C); ring(-96, 7, C); x.globalAlpha = 1;
  for (const q of D.SLOTS) { // thảm đón khách
    const [dx, dy] = q.side === 'b' ? [q.x, 2110] : q.side === 'f' ? [q.x, 806] : [q.out[0] - (q.side === 's' ? 40 : -40), q.out[1] + 4]; x.fillStyle = C; x.globalAlpha = .55; x.beginPath(); x.ellipse(dx, dy, q.side === 'f' || q.side === 'b' ? 92 : 62, 36, 0, 0, 7); x.fill(); x.globalAlpha = .9; x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.globalAlpha = 1;
  }
  if (!fl) { x.fillStyle = C; x.globalAlpha = .22; x.beginPath(); x.ellipse(1500, 1520, 560, 330, 0, 0, 7); x.fill(); x.globalAlpha = .8; x.strokeStyle = '#fff'; x.lineWidth = 12; x.stroke(); x.beginPath(); x.ellipse(1500, 1520, 500, 290, 0, 0, 7); x.lineWidth = 5; x.stroke(); x.globalAlpha = 1; }
  // tường kính phía trong, mép tường hai bên
  const im = img.hall, sh = im.height * .287; x.drawImage(im, 0, 0, im.width, sh, 0, 0, w, wall);
  const g = x.createLinearGradient(0, wall, 0, wall + 60); g.addColorStop(0, 'rgba(90,70,140,.28)'); g.addColorStop(1, 'rgba(90,70,140,0)'); x.fillStyle = g; x.fillRect(0, wall, w, 60);
  for (const [a, dir] of [[0, 1], [w, -1]]) { x.fillStyle = '#E3DAF5'; x.fillRect(a, wall - 40, dir * 34, h); x.fillStyle = C; x.fillRect(a + dir * 34, wall - 40, dir * 7, h); }
  artKey = key; return art = c;
}
function lot(q, i) {
  const h = 150, y = q.y - (q.side === 'f' ? 10 : 40), w = q.w * .86; cx.save(); cx.translate(q.x, y);
  shadow(0, 8, w * 1.05, .16); cx.fillStyle = 'rgba(255,255,255,.75)'; cx.strokeStyle = '#F2A32B'; cx.lineWidth = 6; cx.setLineDash([26, 16]); cx.lineDashOffset = -time * 14; rr(-w / 2, -h, w, h, 26); cx.fill(); cx.stroke(); cx.setLineDash([]);
  cx.restore(); return () => pill('+ Mở tiệm', q.x, y - h / 2 + Math.sin(time * 3 + i) * 3, '#FFE88A', '#FFB62B', '#33407A', 28);
}

function drawFloor(s, f) {
  const w = S.crowd[s.floor], list = [], over = [];
  D.SLOTS.forEach((q, i) => {
    const u = f.units[i]; if (!u) { over.push(lot(q, i)); return; }
    list.push([q.sort, () => {
      if (!seen(q.x, q.y, q.w, 470)) return;
      const m = need((q.side === 'r' ? 's' : q.side) + '_' + u.id); shadow(q.x, q.y + 4, q.w * 1.05, .24); if (!m) return;
      const h = q.w * m.height / m.width; cx.save(); cx.translate(q.x, q.y); if (q.side === 'r') cx.scale(-1, 1); cx.drawImage(m, -q.w / 2, -h, q.w, h); cx.restore();
    }]);
  });
  const sitter = k => { const c = w.seats[k] && w.cats.find(c => c.id === w.seats[k] && c.st === 'sit'); if (c) person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, mode: 'sit', lift: D.SEATS[k].lift, item: c.item, eat: D.EAT.has(c.item) }); };
  for (const p of D.propsOn(s.floor)) list.push([p.k === 'atrium' ? p.y - 60 : p.y, () => { if (!seen(p.x, p.y, p.w, p.w * 1.5)) return; if (p.k !== 'atrium' && p.k !== 'gate' && p.k !== 'escalator') shadow(p.x, p.y, p.w * .95); sprite(p.k, p.x, p.y, p.w); if (p.k === 'bench') D.SEATS.forEach((q, k) => { if (q.bench === p.x) sitter(k); }); }]);
  D.TABLES.forEach((t, i) => list.push([t.y, () => {
    const d = M.depth(t.y) * M.HALL; D.SEATS.forEach((q, k) => { if (q.table === i) { chair(q.x, q.y, q.dir, d); sitter(k); } });
    shadow(t.x, t.y + 12, 70); sprite('round', t.x, t.y + 14, t.w);
  }]));
  for (const c of w.cats) if (c.st !== 'sit' && c.room < 0) {
    // mờ dần khi bước qua cửa tiệm
    let alpha = 1; const u = c.st === 'go' ? c.unit : c.last ?? -1; if (u >= 0) { const [x, y] = D.SLOTS[u].door, d = Math.hypot(c.x - x, c.y - y); if (d < 46) alpha = d / 46; }
    list.push([c.y, () => person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, back: c.back, mode: c.path.length ? 'walk' : 'wait', item: c.item, joy: c.joy, alpha })]);
  }
  for (const a of w.crew) {
    const p = M.staffBy(a.id); if (!p) continue; const g = D.GEAR[p.role];
    list.push([a.y, () => { person(a, { k: p.cat, x: a.x, y: a.y, dir: a.dir, ph: a.ph, back: a.back && !a.act, mode: a.act ? g.act : 'walk', hat: g.hat, tool: g.tool }); pill(p.name, a.x, a.y - (g.hat ? 174 : 154) * M.depth(a.y), '#5FA6F7', '#2F6BD6', '#fff', 19 * clamp(.8 / cam.z, .55, 1.2)); }]);
  }
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]()); over.forEach(o => o());
  if (s.hour > 17) {
    const a = clamp((s.hour - 17) / 4, 0, 1); cx.fillStyle = `rgba(58,48,140,${a * .2})`; cx.fillRect(0, 0, D.WORLD.w, D.WORLD.h);
    D.SLOTS.forEach((q, i) => { if (!f.units[i] || q.side === 'b') return; const [x, y] = q.door, g = cx.createRadialGradient(x, y - 60, 10, x, y - 60, 230); g.addColorStop(0, `rgba(255,220,140,${a * .34})`); g.addColorStop(1, 'rgba(255,220,140,0)'); cx.fillStyle = g; cx.fillRect(x - 230, y - 290, 460, 460); });
  }
  f.units.forEach((u, i) => {
    if (!u) return; const q = D.SLOTS[i], n = M.inside(s.floor, i), t = q.y - topOf(i), b = Math.sin(time * 3 + i) * 5;
    if (n) pill(`${n} khách`, q.x + (q.side === 's' ? -70 : q.side === 'r' ? 70 : 0), q.y + (q.side === 'f' ? 6 : q.side === 'b' ? -165 : -34), '#fff', '#E4F2FF', '#33407A', 20);
    if (u.cash > 0) cashBubble(u, q.x, t - 24 + b);
  });
  floats();
}
function cashBubble(u, x, y) {
  const full = u.cash >= M.tillMax(u); cx.font = '800 27px "Baloo 2"'; const t = M.fmt(u.cash), tw = cx.measureText(t).width + 74;
  cx.fillStyle = full ? '#E8475A' : '#fff'; cx.strokeStyle = full ? '#fff' : '#4A8DE8'; cx.lineWidth = 4; rr(x - tw / 2, y - 27, tw, 54, 27); cx.fill(); cx.stroke();
  cx.beginPath(); cx.moveTo(x - 11, y + 27); cx.lineTo(x, y + 42); cx.lineTo(x + 11, y + 27); cx.fill();
  coin(x - tw / 2 + 28, y, 19); cx.fillStyle = full ? '#fff' : '#33407A'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, x - tw / 2 + 54, y + 3);
}
function floats() {
  for (const e of S.fx) {
    const a = clamp(1.3 - e.t, 0, 1); cx.globalAlpha = a; cx.font = '800 32px "Baloo 2"'; cx.textAlign = 'center'; cx.lineWidth = 7; cx.lineJoin = 'round'; cx.strokeStyle = '#fff'; cx.fillStyle = e.kind === 'coin' ? '#E07A00' : '#D8344A';
    const y = e.y - e.t * 60; cx.strokeText(e.text, e.x, y); cx.fillText(e.text, e.x, y); cx.globalAlpha = 1;
  }
}

// ---------- bên trong tiệm ----------
const edge = {};
function edges(id, im) { // màu mép trên và dưới của phòng để nền ngoài khung hoà vào
  if (edge[id]) return edge[id]; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 8; c.height = 32; x.drawImage(im, 0, 0, 8, 32);
  const avg = y => { const p = x.getImageData(0, y, 8, 1).data; let r = [0, 0, 0]; for (let i = 0; i < 32; i++) if (i % 4 < 3) r[i % 4] += p[i] / 8; return `rgb(${r.map(v => Math.round(v * .82)).join(',')})`; };
  return edge[id] = [avg(0), avg(31)];
}
function drawRoom(s, f, view2) {
  const i = S.room.unit, u = f.units[i]; if (!u) return; const id = u.id, R = D.room(id), cfg = D.ROOMS[id], bg = need('r_' + id), ct = need('c_' + id), isl = need('d_' + id), w = S.crowd[s.floor], { w: rw, h: rh } = D.ROOM;
  if (!bg) { cx.fillStyle = '#E9F7FF'; cx.fillRect(0, 0, W, H); return; }
  const [e0, e1] = edges(id, bg), [, y0] = toScreen(0, 0), [, y1] = toScreen(0, rh), g = cx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, e0); g.addColorStop(1, e1); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  view2(); cx.save(); rr(0, 0, rw, rh, 26); cx.clip(); cx.drawImage(bg, 0, 0, rw, rh); cx.restore();
  // thảm và lối ra
  cx.fillStyle = cfg.apron; cx.globalAlpha = .85; rr(330, 1136, 240, 74, 20); cx.fill(); cx.globalAlpha = 1; cx.strokeStyle = '#fff'; cx.lineWidth = 5; rr(340, 1144, 220, 58, 15); cx.stroke();
  const list = [], put = (im, o) => { if (!im) return; const h = o.w * im.height / im.width; shadow(o.x, o.y, o.w * 1.04, .26); cx.drawImage(im, o.x - o.w / 2, o.y - h, o.w, h); };
  list.push([R.counter.y, () => put(ct, R.counter)], [R.island.y, () => put(isl, R.island)]);
  const cats = w.cats.filter(c => c.room === i);
  R.tables.forEach((t, k) => list.push([t.y, () => {
    const d = M.roomDepth(t.y) * M.INSIDE;
    R.seats.forEach((q, n) => { if (q.table !== k) return; chair(q.x, q.y, q.dir, d); const c = cats.find(c => c.st === 'chair' && c.seat === n); if (c) person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, mode: 'sit', item: c.item, eat: D.EAT.has(c.item) }); });
    shadow(t.x, t.y + 14, 100); sprite('round', t.x, t.y + 16, 150);
  }]));
  const q = w.q[i];
  for (const c of cats) if (c.st !== 'chair') list.push([c.y, () => person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, back: c.back, mode: c.path.length ? 'walk' : q[0] === c ? 'order' : c.st === 'browse' ? 'look' : 'wait', item: c.item, joy: c.joy, alpha: c.y > 1140 ? clamp((1192 - c.y) / 46, .05, 1) : 1 })]);
  for (const a of S.room.crew) list.push([a.y, () => {
    const act = a.i ? a.act_ && !a.path.length : true, m = !act ? 'walk' : a.i ? a.act : a.busy ? 'serve' : Math.sin(time * .5) > .3 ? 'wave' : 'wait';
    person(a, { k: a.cat, x: a.x, y: a.y, dir: a.dir, ph: a.ph, back: a.back && !act, mode: m, hat: a.hat, tool: a.tool, apron: cfg.apron });
  }]);
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  // bảng tên nhân viên, thanh phục vụ, bong bóng tiền
  const half = W / 2 / cam.z; for (const a of S.room.crew) { const z = 17 * clamp(.62 / cam.z, .6, 1.15), m = a.title.length * z * .29 + z; pill(a.title, clamp(a.x, Math.max(0, cam.x - half) + m, Math.min(rw, cam.x + half) - m), a.y - (a.hat === 'chef' || a.hat === 'party' ? 262 : a.hat ? 236 : 218) * M.roomDepth(a.y), '#fff', '#FFF1D0', '#33407A', z); }
  if (q.length && !q[0].path.length) { const p = clamp(w.serve[i] / M.serveTime(u, s.floor), 0, 1), [x, y] = [R.queue(0)[0], R.queue(0)[1] + 14]; cx.fillStyle = 'rgba(255,255,255,.92)'; rr(x - 80, y, 160, 18, 9); cx.fill(); cx.fillStyle = '#2FB98A'; rr(x - 76, y + 4, Math.max(10, 152 * p), 10, 5); cx.fill(); }
  if (u.cash > 0) cashBubble(u, R.till[0], R.till[1] - 192 + Math.sin(time * 3) * 4);
  pill('Ra sảnh', 450, 1174, '#5FA6F7', '#2F6BD6', '#fff', 22);
  if (s.hour > 17) { const a = clamp((s.hour - 17) / 4, 0, 1), g = cx.createRadialGradient(450, 420, 120, 450, 560, 900); g.addColorStop(0, `rgba(255,214,130,${a * .16})`); g.addColorStop(1, `rgba(50,36,120,${a * .3})`); cx.fillStyle = g; cx.fillRect(0, 0, rw, rh); }
  floats();
}

let mt = 1;
function drawMini(view, f, d) {
  if (++mt % 5) return; mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#DCEBFB'; mx.fillRect(0, 0, mini.width, mini.height); const k = mini.width / d.w; mx.setTransform(k, 0, 0, k, 0, view === 'hall' ? 0 : (mini.height - d.h * k) / 2);
  mx.drawImage(view === 'hall' ? floorArt(f.theme, S.s.floor) : img[view], 0, 0, d.w, d.h);
  if (view === 'hall') {
    for (const p of D.propsOn(S.s.floor)) if (p.w > 200) { const m = img[p.k], h = p.w * m.height / m.width; mx.drawImage(m, p.x - p.w / 2, p.y - h, p.w, h); }
    D.SLOTS.forEach((q, i) => { const u = f.units[i], m = u && img[(q.side === 'r' ? 's' : q.side) + '_' + u.id]; if (m) { const h = q.w * m.height / m.width; mx.save(); mx.translate(q.x, q.y); if (q.side === 'r') mx.scale(-1, 1); mx.drawImage(m, -q.w / 2, -h, q.w, h); mx.restore(); } else { mx.fillStyle = '#FFC94A'; mx.beginPath(); mx.roundRect(q.x - 150, q.y - 190, 300, 170, 40); mx.fill(); } });
    mx.fillStyle = '#E8475A'; for (const c of S.crowd[S.s.floor].cats) if (c.room < 0) { mx.beginPath(); mx.arc(c.x, c.y - 30, 24, 0, 7); mx.fill(); }
  }
  const w = Math.min(d.w - 24, W / cam.z), h = Math.min(d.h - 24, H / cam.z); mx.strokeStyle = '#E8475A'; mx.lineWidth = 30; mx.strokeRect(clamp(cam.x - w / 2, 13, d.w - w - 13), clamp(cam.y - h / 2, 13, d.h - h - 13), w, h);
}

/** Ảnh chân dung nhân viên tiệm, vẽ bằng chính bộ khớp. */
const faces = {};
export function portrait(id, i) {
  const key = id + i; if (faces[key]) return faces[key]; const c = document.createElement('canvas'), a = D.ROOMS[id].crew[i]; c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#CDEBFF'; x.fillRect(0, 0, 200, 200);
  for (const t of [0, 5.2]) { x.fillStyle = '#CDEBFF'; x.fillRect(0, 0, 200, 200); drawCat(x, a, { k: a.cat, x: 92, y: 252, dir: 1, ph: 0, mode: a.act === 'cheer' || a.act === 'jog' ? 'wave' : a.act, t, scale: .84, hat: a.hat, tool: a.tool, apron: D.ROOMS[id].apron }); }
  return faces[key] = c.toDataURL('image/webp', .9);
}
