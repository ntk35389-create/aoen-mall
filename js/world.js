// Vẽ một tầng lên canvas và xử lý kéo, chụm hai ngón, lăn chuột.
import * as D from './data.js';
import * as M from './sim.js';
import { drawCat, setImages } from './rig.js';
const { S, clamp } = M;

const img = {};
const NAMES = ['hall', 'empty', 'build', 'shutter', 'elevator', 'fountain', 'desk', 'tree', 'chair', 'round', 'goods', 'gear', 'bench', 'planter', ...Object.keys(D.SHOP), ...Array.from({ length: 8 }, (_, i) => 'rig' + i)];
export function loadImages(progress) {
  let n = 0;
  return Promise.all(NAMES.map(k => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => { img[k] = i; progress(++n / NAMES.length); res(); };
    i.onerror = () => rej(new Error('Không tải được hình ' + k)); i.src = `assets/img/${k}.webp`;
  })));
}

let cv, cx, mini, mx, W = 1, H = 1, dpr = 1, onTap = () => {}, time = 0;
export const cam = { x: 300, y: 600, z: .7, vx: 0, vy: 0, to: null };
const minZ = () => Math.max(H * .62 / D.WORLD.h, W / D.WORLD.w);
const baseZ = () => H * 1.05 / D.WORLD.h;
const maxZ = () => baseZ() * 2.6;
const TOP = 150, BOT = 120; // chỗ cho thanh trên và menu dưới, tính theo px màn hình

export function init(canvas, minimap, tap) {
  setImages(img); cv = canvas; cx = cv.getContext('2d'); mini = minimap; mx = mini.getContext('2d'); onTap = tap;
  mini.width = 224; mini.height = 126; resize(); new ResizeObserver(resize).observe(cv); bind(); home();
}
function resize() {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  W = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); limit();
}
export function home() { cam.z = baseZ(); cam.x = 560; cam.y = 640; cam.vx = cam.vy = 0; cam.to = null; limit(); }
function limit() {
  cam.z = clamp(cam.z, minZ(), maxZ()); const hw = W / 2 / cam.z;
  cam.x = hw * 2 >= D.WORLD.w ? D.WORLD.w / 2 : clamp(cam.x, hw, D.WORLD.w - hw);
  const lo = (H / 2 - TOP * .62) / cam.z, hi = D.WORLD.h - (H / 2 - BOT) / cam.z;
  cam.y = lo > hi ? (lo + hi) / 2 : clamp(cam.y, lo, hi);
}
const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
export const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
function zoomAt(sx, sy, z) { const [x, y] = toWorld(sx, sy); cam.z = clamp(z, minZ(), maxZ()); cam.x = x - (sx - W / 2) / cam.z; cam.y = y - (sy - H / 2) / cam.z; limit(); }
export function zoomStep(f) { cam.vx = cam.vy = 0; cam.to = { z: clamp((cam.to?.z ?? cam.z) * f, minZ(), maxZ()), x: cam.x, y: cam.y }; }
export function focusUnit(i) { cam.to = { x: D.unitX(i), y: D.SHOP_Y + 40, z: cam.z }; }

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
  const jump = e => { const r = mini.getBoundingClientRect(); cam.vx = cam.vy = 0; cam.to = null; cam.x = (e.clientX - r.left) / r.width * D.WORLD.w; cam.y = (e.clientY - r.top) / r.height * D.WORLD.h; limit(); };
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jump(e); }); mini.addEventListener('pointermove', e => { if (e.buttons) jump(e); });
}

function tap(x, y) {
  const f = S.s.floors[S.s.floor]; if (f.state !== 'open') return false;
  for (let i = 0; i < D.UNITS; i++) {
    const ux = D.unitX(i), u = f.units[i];
    if (Math.abs(x - ux) > 160 || y > D.SHOP_Y + 20 || y < D.SHOP_Y - 440) continue;
    if (u && u.cash > 0 && y < D.SHOP_Y - 270) { onTap('cash', i); return true; }
    if (y > D.SHOP_Y - 360) { onTap(u ? 'shop' : 'empty', i); return true; }
  }
  const el = D.PROPS[0]; if (Math.abs(x - el.x) < 120 && y < el.y && y > el.y - 350) { onTap('lift'); return true; }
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
const mode = c => c.path.length ? 'walk' : 'wait';
const SC = .5; // mèo cao khoảng 145 đơn vị thế giới
function person(key, o) { const d = M.depth(o.y) * SC; o = { t: time, scale: d, ...o, y: o.y - (o.lift || 0) }; if (o.mode !== 'sit') shadow(o.x, o.y + 2, 84 * M.depth(o.y), .22); drawCat(cx, key, o); }
function sitter(w, k) {
  const c = w.seats[k] && w.cats.find(c => c.id === w.seats[k] && c.st === 'sit'); if (!c) return;
  person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, mode: 'sit', lift: D.SEATS[k].lift, item: c.item, eat: D.EAT.has(c.item) });
}
function chair(x, y, dir) { const i = img.chair, s = .245 * M.depth(y); shadow(x, y + 2, 66, .2); cx.save(); cx.translate(x - dir * 5, y); cx.scale(dir * s, s); cx.drawImage(i, -i.width * .52, -i.height); cx.restore(); }

export function draw(dt) {
  time += dt; const s = S.s; if (!s || !cx) return;
  if (cam.to) { const k = 1 - Math.exp(-dt * 11); cam.x += (cam.to.x - cam.x) * k; cam.y += (cam.to.y - cam.y) * k; cam.z += (cam.to.z - cam.z) * k; limit(); if (Math.abs(cam.to.z - cam.z) < .002 && Math.hypot(cam.to.x - cam.x, cam.to.y - cam.y) < 2) cam.to = null; }
  else if (Math.abs(cam.vx) + Math.abs(cam.vy) > 4) { cam.x += cam.vx * dt; cam.y += cam.vy * dt; const f = Math.exp(-dt * 4.5); cam.vx *= f; cam.vy *= f; limit(); }
  const f = s.floors[s.floor], view = f.state === 'open' ? 'hall' : f.state === 'build' ? 'build' : 'empty';
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [, y0] = toScreen(0, 0), [, y1] = toScreen(0, D.WORLD.h);
  cx.fillStyle = view === 'empty' ? '#c3cad4' : '#5db4f7'; cx.fillRect(0, 0, W, Math.max(0, y0) + 2);
  cx.fillStyle = view === 'hall' ? '#e4dcf5' : view === 'build' ? '#d3d4de' : '#a9afb9'; cx.fillRect(0, y1 - 2, W, H);
  cx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (W / 2 - cam.x * cam.z), dpr * (H / 2 - cam.y * cam.z));
  cx.imageSmoothingQuality = 'high'; cx.drawImage(img[view], 0, 0, D.WORLD.w, D.WORLD.h);
  const g = cx.createLinearGradient(0, -2, 0, 90), top = view === 'empty' ? '195,202,212' : '93,180,247'; g.addColorStop(0, `rgba(${top},1)`); g.addColorStop(1, `rgba(${top},0)`); cx.fillStyle = g; cx.fillRect(0, -2, D.WORLD.w, 92);
  if (f.state === 'open') drawFloor(s, f);
  drawMini(view, f);
}

function drawFloor(s, f) {
  const w = S.crowd[s.floor], list = [];
  // sắc tầng: mỗi chủ đề một ánh nhẹ trên sàn
  const tint = { market: null, food: 'rgba(255,206,120,.13)', fashion: 'rgba(255,150,200,.12)', fun: 'rgba(130,120,255,.13)' }[f.theme];
  if (tint) { cx.fillStyle = tint; cx.fillRect(0, 420, D.WORLD.w, D.WORLD.h - 420); }
  f.units.forEach((u, i) => { const x = D.unitX(i); shadow(x, D.SHOP_Y + 4, 330, .26); sprite(u ? u.id : 'shutter', x, D.SHOP_Y, u ? 300 : 285); });
  for (const p of D.PROPS) list.push([p.y, () => { shadow(p.x, p.y, p.w * .95); sprite(p.k, p.x, p.y, p.w); D.SEATS.forEach((q, k) => { if (q.bench === p.x && p.k === 'bench') sitter(w, k); }); }]);
  D.TABLES.forEach((t, i) => list.push([t.y, () => {
    D.SEATS.forEach((q, k) => { if (q.table === i) { chair(q.x, q.y, q.dir); sitter(w, k); } });
    shadow(t.x, t.y + 12, 70); sprite('round', t.x, t.y + 14, t.w);
  }]));
  for (const c of w.cats) if (c.st !== 'sit') {
    const q = c.st === 'queue' && !c.path.length, first = q && w.q[c.unit][0] === c;
    list.push([c.y, () => person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, back: c.back, mode: first ? 'order' : mode(c), item: c.item, joy: c.joy })]);
  }
  for (const a of w.crew) {
    const p = M.staffBy(a.id); if (!p) continue; const g = D.GEAR[p.role];
    list.push([a.y, () => { person(a, { k: p.cat, x: a.x, y: a.y, dir: a.dir, ph: a.ph, back: a.back && !a.act, mode: a.act ? g.act : 'walk', hat: g.hat, tool: g.tool }); pill(p.name, a.x, a.y - (g.hat ? 186 : 166) * M.depth(a.y), '#5FA6F7', '#2F6BD6', '#fff', 19 * clamp(.8 / cam.z, .55, 1)); }]);
  }
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());

  // tối dần về cuối ngày
  if (s.hour > 17) { const a = clamp((s.hour - 17) / 4, 0, 1); cx.fillStyle = `rgba(58,48,140,${a * .2})`; cx.fillRect(0, 0, D.WORLD.w, D.WORLD.h); for (let i = 0; i < D.UNITS; i++) if (f.units[i]) { const g = cx.createRadialGradient(D.unitX(i), D.SHOP_Y - 60, 10, D.unitX(i), D.SHOP_Y - 60, 230); g.addColorStop(0, `rgba(255,220,140,${a * .34})`); g.addColorStop(1, 'rgba(255,220,140,0)'); cx.fillStyle = g; cx.fillRect(D.unitX(i) - 230, D.SHOP_Y - 290, 460, 460); } }

  f.units.forEach((u, i) => {
    const x = D.unitX(i), b = Math.sin(time * 3 + i) * 5;
    if (!u) return pill('+ Mở tiệm', x, D.SHOP_Y - 118 + b * .5, '#FFE88A', '#FFB62B', '#33407A');
    const q = w.q[i]; if (q.length) { const p = clamp(w.serve[i] / M.serveTime(u, s.floor), 0, 1); cx.fillStyle = 'rgba(255,255,255,.9)'; rr(x - 62, D.SHOP_Y - 14, 124, 14, 7); cx.fill(); cx.fillStyle = '#2FB98A'; rr(x - 59, D.SHOP_Y - 11, Math.max(8, 118 * p), 8, 4); cx.fill(); }
    if (u.cash > 0) {
      const full = u.cash >= M.tillMax(u), y = D.SHOP_Y - 372 + b;
      cx.font = '800 27px "Baloo 2"'; const t = M.fmt(u.cash), tw = cx.measureText(t).width + 74;
      cx.fillStyle = full ? '#E8475A' : '#fff'; cx.strokeStyle = full ? '#fff' : '#4A8DE8'; cx.lineWidth = 4; rr(x - tw / 2, y - 27, tw, 54, 27); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(x - 11, y + 27); cx.lineTo(x, y + 42); cx.lineTo(x + 11, y + 27); cx.fill();
      coin(x - tw / 2 + 28, y, 19); cx.fillStyle = full ? '#fff' : '#33407A'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, x - tw / 2 + 54, y + 3);
    }
  });
  for (const e of S.fx) {
    const a = clamp(1.3 - e.t, 0, 1); cx.globalAlpha = a; cx.font = '800 32px "Baloo 2"'; cx.textAlign = 'center'; cx.lineWidth = 7; cx.lineJoin = 'round'; cx.strokeStyle = '#fff'; cx.fillStyle = e.kind === 'coin' ? '#E07A00' : '#D8344A';
    const y = e.y - e.t * 60; cx.strokeText(e.text, e.x, y); cx.fillText(e.text, e.x, y); cx.globalAlpha = 1;
  }
}

let mt = 1;
function drawMini(view, f) {
  if (++mt % 4) return; const k = mini.width / D.WORLD.w; mx.setTransform(k, 0, 0, k, 0, 0); mx.drawImage(img[view], 0, 0, D.WORLD.w, D.WORLD.h);
  if (f.state === 'open') { f.units.forEach((u, i) => { const m = img[u ? u.id : 'shutter'], w = 320; mx.drawImage(m, D.unitX(i) - w / 2, D.SHOP_Y - w * m.height / m.width, w, w * m.height / m.width); }); for (const p of D.PROPS) { const m = img[p.k], h = p.w * m.height / m.width; mx.drawImage(m, p.x - p.w / 2, p.y - h, p.w, h); } mx.fillStyle = '#E8475A'; for (const c of S.crowd[S.s.floor].cats) { mx.beginPath(); mx.arc(c.x, c.y - 30, 22, 0, 7); mx.fill(); } }
  const w = Math.min(D.WORLD.w - 24, W / cam.z), h = Math.min(D.WORLD.h - 24, H / cam.z); mx.strokeStyle = '#E8475A'; mx.lineWidth = 26; mx.strokeRect(clamp(cam.x - w / 2, 13, D.WORLD.w - w - 13), clamp(cam.y - h / 2, 13, D.WORLD.h - h - 13), w, h);
}
