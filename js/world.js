// Vẽ một tầng lên canvas và xử lý kéo, chụm hai ngón, lăn chuột.
import * as D from './data.js';
import * as M from './sim.js';
import { setOf } from './menu.js';
import { DIR } from './choices.js';
import { drawCat, setImages } from './rig.js';
import { buildFloor, shopArt, putShop, spotIn, FRONT } from './mall.js';
const { S, clamp } = M;

const img = {}, wait = new Set();
const CORE = ['aoen', 'luckyfount', 'glasslift', 'benchiso', 'blossom', 'lamp', 'cherry', 'planter', 'palm', 'led0', 'led1', 'cart', 'ride', 'chair', 'round', 'goods', 'gear', 'kit', ...Array.from({ length: 8 }, (_, i) => 'rig' + i)];
const load = k => new Promise((res, rej) => { const i = new Image(); i.onload = () => { img[k] = i; res(i); }; i.onerror = () => rej(new Error('Không tải được hình ' + k)); i.src = `assets/img/${k}.webp`; });
/** Hình của tiệm chỉ tải khi cần; trong lúc chờ trả về null. */
function need(k) { if (img[k]) return img[k]; if (!wait.has(k)) { wait.add(k); load(k).catch(() => setTimeout(() => wait.delete(k), 3000)); } return null; }
export function loadImages(progress) { let n = 0; return Promise.all(CORE.map(k => load(k).then(() => progress(++n / CORE.length)))); }
const roomArt = id => ['r_', 'c_', 'd_'].map(p => p + id);
export const preRoom = id => Promise.all(roomArt(id).map(k => img[k] || load(k)));

let cv, cx, W = 1, H = 1, dpr = 1, onTap = () => {}, time = 0, press = null, hint = null, held = 0; // held: số ngón đang đặt trên sảnh
/** Tuỳ chọn hiển thị: calm giảm chuyển động, text phóng chữ trong cảnh. */
export const opt = { calm: false, text: 1 };
/** Chỉ tay vào một chỗ trong cảnh khi hướng dẫn: 'empty', 'busy' hoặc null. */
export const point = h => { hint = h; };
const bob = (sp, a, ph = 0) => opt.calm ? 0 : Math.sin(time * sp + ph) * a;
const fs = (size, min = 11.5) => Math.max(size, min / cam.z) * opt.text; // chữ trong cảnh không bao giờ nhỏ hơn 11 điểm trên màn hình
export const cam = { x: 300, y: 600, z: .7, vx: 0, vy: 0, to: null };
// cảnh đang xem: trong tiệm hoặc ngoài sảnh
const dim = () => S.room ? D.ROOM : D.WORLD;
const minZ = () => S.room ? Math.min(W / D.ROOM.w, H * .74 / D.ROOM.h) : Math.max(H / D.WORLD.h, W / D.WORLD.w); // thu nhỏ hết cỡ vẫn chỉ thấy bên trong AOEN
const baseZ = () => S.room ? Math.min(Math.max(W / D.ROOM.w, H * .7 / D.ROOM.h), H * .86 / D.ROOM.h) : H / 2380;
const maxZ = () => baseZ() * 3;
const BOT = 82; // chỗ cho menu dưới khi ở trong tiệm, tính theo px màn hình

export function init(canvas, tap) {
  setImages(img); cv = canvas; cx = cv.getContext('2d'); onTap = tap; S.cam = cam;
  resize(); new ResizeObserver(resize).observe(cv); bind(); home();
}
function resize() {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  W = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); limit();
}
export function home() { cam.z = baseZ(); [cam.x, cam.y] = S.room ? [450, 640] : [D.MALL.cx, D.MALL.yb - 5]; cam.vx = cam.vy = 0; cam.to = null; limit(); }
/** Giới hạn của khung nhìn: [trái, phải, trên, dưới]. */
function bounds() {
  const d = dim(), hw = W / 2 / cam.z, lo = (H / 2 - (S.room ? 92 : 0)) / cam.z, hi = d.h - (H / 2 - (S.room ? BOT : 0)) / cam.z;
  return [...(hw * 2 >= d.w ? [d.w / 2, d.w / 2] : [hw, d.w - hw]), ...(lo > hi ? [(lo + hi) / 2, (lo + hi) / 2] : [lo, hi])];
}
/** Kéo quá mép thì đi chậm lại như cao su; thả tay thì bật về. */
function pull(dx, dy) {
  const [l, r, t, b] = bounds(), soft = (v, d, lo, hi) => v + d * ((v + d < lo && d < 0) || (v + d > hi && d > 0) ? .32 : 1);
  cam.x = soft(cam.x, dx, l, r); cam.y = soft(cam.y, dy, t, b);
}
function settle() { const [l, r, t, b] = bounds(), x = clamp(cam.x, l, r), y = clamp(cam.y, t, b); if (Math.abs(x - cam.x) + Math.abs(y - cam.y) > 1) { cam.vx = cam.vy = 0; cam.to = { x, y, z: cam.z }; } }
function limit() {
  cam.z = clamp(cam.z, minZ(), maxZ()); const [l, r, t, b] = bounds(); cam.x = clamp(cam.x, l, r); cam.y = clamp(cam.y, t, b);
}
/** Dùng sau khi đặt khung nhìn từ bản lưu. */
export const nudge = () => { cam.vx = cam.vy = 0; cam.to = null; limit(); };
const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
export const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
function zoomAt(sx, sy, z) { const [x, y] = toWorld(sx, sy); cam.z = clamp(z, minZ(), maxZ()); cam.x = x - (sx - W / 2) / cam.z; cam.y = y - (sy - H / 2) / cam.z; limit(); }
export function focusUnit(i, z) { const q = D.SLOTS[i]; cam.vx = cam.vy = 0; cam.to = { x: q.x, y: q.y - 60, z: z ? baseZ() * z : cam.z }; }
export function place(i) { focusUnit(i); Object.assign(cam, cam.to); cam.to = null; limit(); }

function bind() {
  const pt = new Map(); let moved = 0, pinch = null, last = 0, lastTap = 0;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const mid = () => { const [a, b] = [...pt.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
  cv.addEventListener('pointerdown', e => {
    try { cv.setPointerCapture(e.pointerId); } catch { /* con trỏ giả lập */ }
    if (!pt.size) { moved = 0; press = hit(...toWorld(...pos(e))); } pt.set(e.pointerId, pos(e)); held = pt.size; cam.vx = cam.vy = 0; cam.to = null; last = performance.now();
    if (pt.size === 2) { pinch = mid(); moved = 99; press = null; }
  });
  cv.addEventListener('pointermove', e => {
    const o = pt.get(e.pointerId); if (!o) return; const p = pos(e); pt.set(e.pointerId, p);
    if (pt.size === 2 && pinch) { const m = mid(); cam.x -= (m.x - pinch.x) / cam.z; cam.y -= (m.y - pinch.y) / cam.z; zoomAt(m.x, m.y, cam.z * m.d / pinch.d); pinch = m; return; }
    const dx = p[0] - o[0], dy = p[1] - o[1], now = performance.now(), dt = Math.max(8, now - last); last = now;
    moved += Math.hypot(dx, dy); if (moved < 7) return; press = null;
    pull(-dx / cam.z, -dy / cam.z); cam.vx = cam.vx * .6 - dx / dt * 400 / cam.z; cam.vy = cam.vy * .6 - dy / dt * 400 / cam.z;
  });
  const end = e => {
    if (!pt.has(e.pointerId)) return; const p = pt.get(e.pointerId); pt.delete(e.pointerId); held = pt.size; if (pt.size < 2) pinch = null;
    press = null; if (performance.now() - last > 80) cam.vx = cam.vy = 0; if (!pt.size) settle();
    if (!pt.size && moved < 7 && e.type === 'pointerup') {
      const used = tap(...toWorld(...p)), now = performance.now();
      if (!used && now - lastTap < 300) { cam.to = null; const z = cam.z < baseZ() * 1.3 ? baseZ() * 1.8 : baseZ(); const [x, y] = toWorld(...p); cam.to = { x, y, z }; }
      lastTap = used ? 0 : now;
    }
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.to = null; const [x, y] = pos(e); if (e.ctrlKey || !e.shiftKey) zoomAt(x, y, cam.z * Math.exp(-clamp(e.deltaY, -80, 80) * .004)); else { cam.x += e.deltaY / cam.z; limit(); } }, { passive: false });
}

function tap(x, y) { const h = hit(x, y); if (h) onTap(...h); return !!h; }
/** Chỗ này chạm vào được gì: [loại, ô] hoặc null. */
function hit(x, y) {
  const f = S.s.floors[S.s.floor]; if (f.state !== 'open') return null;
  if (S.room) {
    const u = f.units[S.room.unit]; if (!u) return null;
    if (Math.abs(x - 450) < 130 && y > 1120) return ['out'];
    if (S.room.crew.some(a => Math.abs(x - a.x) < 60 && y < a.y && y > a.y - 210)) return ['crew'];
    return null;
  }
  const { cx: mx0, yb, flat, sx, n, h } = D.MALL, up = D.wallY(x) - y, lx = Math.abs(x - mx0) - flat;
  if (Math.abs(x - mx0) < 115 && y < yb + 34 && y > yb - 330) return ['lift'];
  if (!S.s.floor && Math.abs(x - mx0) < 150 && y > yb + 330 && y < yb + 800) return ['cat'];
  if (lx > 0 && lx < sx * n && up > -30 && up < h) { const i = Math.floor(lx / sx) * 2 + (x > mx0 ? 1 : 0); return [f.units[i] ? 'shop' : 'empty', i]; }
  const c = S.crowd[S.s.floor].cats.find(c => c.room < 0 && Math.abs(x - c.x) < 62 && y < c.y + 24 && y > c.y - 250 * M.depth(c.y) * M.HALL); if (c) return ['guest', c.id];
  return null;
}

// ---------- vẽ ----------
const shadow = (x, y, w, a = .2) => { cx.fillStyle = `rgba(56,88,103,${a})`; cx.beginPath(); cx.ellipse(x, y - 4, w / 2, w * .1, 0, 0, 7); cx.fill(); };
const sprite = (k, x, y, w, flip) => { const i = img[k], h = w * i.height / i.width; if (!flip) return cx.drawImage(i, x - w / 2, y - h, w, h); cx.save(); cx.translate(x, 0); cx.scale(-1, 1); cx.drawImage(i, -w / 2, y - h, w, h); cx.restore(); };
function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
function pill(text, x, y, a, b, col, size = 26) {
  cx.font = `800 ${size}px "Baloo 2"`; const w = cx.measureText(text).width + size * 1.5, h = size * 1.75;
  const g = cx.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, a); g.addColorStop(1, b);
  cx.fillStyle = 'rgba(47,91,113,.26)'; rr(x - w / 2, y - h / 2 + 5, w, h, h / 2); cx.fill();
  cx.fillStyle = g; cx.strokeStyle = '#fff'; cx.lineWidth = 4; rr(x - w / 2, y - h / 2, w, h, h / 2); cx.fill(); cx.stroke();
  cx.fillStyle = col; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(text, x, y + size * .08);
}
/** Có nằm trong khung nhìn không; ngoài khung thì khỏi vẽ cho máy đỡ nóng. */
const seen = (x, y, w, h) => Math.abs(x - cam.x) < W / 2 / cam.z + w / 2 + 20 && y > cam.y - H / 2 / cam.z - 20 && y - h < cam.y + H / 2 / cam.z + 20;
function person(key, o) {
  if (!seen(o.x, o.y, 160, 240)) return;
  const inn = !!S.room, d = inn ? M.roomDepth(o.y) * M.INSIDE : M.depth(o.y) * M.HALL;
  o = { t: time, scale: d, ...o, y: o.y - (o.lift || 0) }; if (o.mode !== 'sit') shadow(o.x, o.y + 2, 178 * d, .22 * (o.alpha ?? 1)); drawCat(cx, key, o);
}
function chair(x, y, dir, d) { const i = img.chair, s = .52 * d; shadow(x, y + 2, 140 * d, .2); cx.save(); cx.translate(x - dir * 10 * d, y); cx.scale(dir * s, s); cx.drawImage(i, -i.width * .52, -i.height); cx.restore(); }

export function draw(dt, hold) {
  if (S.fresh && (S.fresh.t += dt) > .8) S.fresh = null; if (S.talk && !hold) S.talk.t += dt;
  if (!hold) time += dt; const s = S.s; if (!s || !cx) return;
  if (cam.to) { const k = opt.calm ? 1 : 1 - Math.exp(-dt * 11); cam.x += (cam.to.x - cam.x) * k; cam.y += (cam.to.y - cam.y) * k; cam.z += (cam.to.z - cam.z) * k; if (Math.abs(cam.to.z - cam.z) < .002 && Math.hypot(cam.to.x - cam.x, cam.to.y - cam.y) < 2) { cam.to = null; limit(); } }
  else if (!held && Math.abs(cam.vx) + Math.abs(cam.vy) > 4) { cam.x += cam.vx * dt; cam.y += cam.vy * dt; const f = Math.exp(-dt * 4.5); cam.vx *= f; cam.vy *= f; const [x, y] = [cam.x, cam.y]; limit(); if (x !== cam.x) cam.vx = 0; if (y !== cam.y) cam.vy = 0; }
  const f = s.floors[s.floor], view = S.room ? 'room' : f.state;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingQuality = 'high';
  const view2 = () => cx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (W / 2 - cam.x * cam.z), dpr * (H / 2 - cam.y * cam.z));
  if (view === 'room') { drawRoom(s, f, view2); return; }
  cx.fillStyle = '#EFEADD'; cx.fillRect(0, 0, W, H); // chỉ lộ ra khi kéo quá mép: cùng màu trong nhà
  view2(); cx.drawImage(floorArt(s.floor), 0, 0, D.WORLD.w, D.WORLD.h);
  if (view === 'open') { drawFloor(s, f); arrow(); } else drawRaw(s, f);
}

// Phần tĩnh của tầng vẽ sẵn một lần, chỉ vẽ lại khi có tiệm hay tầng mới.
let art = null, artKey = '';
function floorArt(fl) {
  const fs = S.s.floors, up = [1, 2, 3, 4].map(k => fs[fl + k]), ids = up.flatMap(F => F?.state === 'open' ? F.units.filter(Boolean).map(u => u.id) : []);
  const ready = ids.reduce((n, id) => n + (need('w_' + id) ? 1 : 0) + (need('g_' + id) ? 1 : 0), 0);
  const key = [fl, fs[fl].theme, ready, ...up.map(F => F ? F.state + F.units.map(u => u?.id || '') : '')].join('|'); if (key === artKey) return art;
  art ||= document.createElement('canvas'); buildFloor(art, .85, fl, fs, img); artKey = key; return art;
}
/** Tầng chưa xây thì xám hết, đang xây thì màu lan dần từ dưới lên. */
function drawRaw(s, f) {
  const { w, h } = D.WORLD, p = f.state === 'build' ? 1 - f.left / f.total : 0, y = h * (1 - p);
  cx.globalCompositeOperation = 'saturation'; cx.fillStyle = '#888'; cx.fillRect(0, 0, w, y); cx.globalCompositeOperation = 'source-over'; cx.fillStyle = 'rgba(150,150,165,.3)'; cx.fillRect(0, 0, w, y);
  if (p > 0) { cx.fillStyle = '#FFC94A'; cx.fillRect(0, y - 9, w, 18); cx.fillStyle = 'rgba(255,214,110,.35)'; cx.fillRect(0, y - 40, w, 80); }
}
let LED = []; const LED0 = [['led0', .74, ['MÈO ƠI,', 'ĐI AOEN', 'CHƠI ĐI!'], '#0F7F78'], ['led1', .24, ['MUA SẮM', 'THẢ GA,', 'CƯỜI CẢ NHÀ'], '#8A56B8']];
/** Màn hình LED khổng lồ treo trước giếng trời, đổi hình mỗi 7 giây. */
function led() {
  const lead = M.lead(); LED = lead.lvl ? [LED0[0], ['led1', .24, DIR[lead.id].led, DIR[lead.id].col[lead.id === 'pop' ? 0 : 0]]] : LED0;
  const w = 640, h = 300, x = D.MALL.cx - w / 2, y = D.MALL.yb - D.MALL.h - 32 - h; if (!seen(D.MALL.cx, y + h, w, h)) return;
  cx.fillStyle = '#C9A58E'; for (const a of [90, w - 98]) cx.fillRect(x + a, y - 330, 8, 330);
  cx.fillStyle = 'rgba(56,81,94,.25)'; rr(x - 6, y + 4, w + 12, h + 16, 20); cx.fill(); cx.fillStyle = '#5B4450'; rr(x - 12, y - 12, w + 24, h + 24, 18); cx.fill();
  const n = Math.floor(time / 7), p = opt.calm ? 1 : clamp((time % 7) * 1.6, 0, 1); cx.save(); rr(x, y, w, h, 8); cx.clip();
  const slide = (k, dx) => { const [im, tx, lines, col] = LED[k % 2], m = img[im]; cx.drawImage(m, 0, 0, m.width, m.height, x + dx, y, w, h); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.lineWidth = 9; cx.strokeStyle = '#fff'; cx.fillStyle = col; cx.font = '800 46px "Baloo 2"'; lines.forEach((t, i) => { const Y = y + h / 2 + (i - 1) * 54; cx.strokeText(t, x + dx + w * tx, Y); cx.fillText(t, x + dx + w * tx, Y); }); };
  const e = opt.calm ? 1 : 1 - (1 - p) ** 3; if (p < 1 && n) slide(n - 1, -w * e); slide(n, n ? w * (1 - e) : 0); cx.restore();
}
const who = {}; // mỗi nhân viên nhìn từ sảnh có một khoá riêng để nhớ tư thế
/** Bên trong tiệm nhìn từ sảnh: chủ tiệm đứng sau quầy, thêm vài khách đang xem đồ. */
function storefront(s, u, i, w) {
  const q = D.SLOTS[i]; if (!seen(q.x, q.y + 90, 470, 640)) return; const a = shopArt(u.id, need); if (!a) return; putShop(cx, q, a[0]);
  const c0 = D.ROOMS[u.id].crew, z = M.depth(q.y) * M.HALL * .92, put = (k, uu, v, o) => { const [x, y] = spotIn(q, uu, v); drawCat(cx, k, { t: time + i, scale: z, x, y, dir: -q.side, ph: 0, ...o }); };
  const busy = w.serve[i] > 0, guests = w.cats.filter(c => c.room === i);
  if (u.crew > 1) put(who[u.id + 1] ||= {}, .3, .82, { k: c0[1].cat, mode: c0[1].act, hat: c0[1].hat, tool: c0[1].tool, apron: D.ROOMS[u.id].apron });
  put(who[u.id] ||= {}, .56, .72, { k: c0[0].cat, mode: busy ? 'serve' : Math.sin(time * .5 + i * 2) > .4 ? 'wave' : 'wait', hat: c0[0].hat, apron: D.ROOMS[u.id].apron });
  putShop(cx, q, a[1]);
  if (guests[0]) put(guests[0], .47, .06, { k: guests[0].k, dir: q.side, back: true, mode: 'wait', item: guests[0].item });
  if (guests[1]) put(guests[1], .86, .02, { k: guests[1].k, dir: q.side, back: true, mode: 'wait', item: guests[1].item });
}

function drawFloor(s, f) {
  const w = S.crowd[s.floor], list = [], L = M.lead(); if (L.lvl) carpet(L);
  f.units.forEach((u, i) => { if (u) storefront(s, u, i, w); }); led();
  const sitter = k => { const c = w.seats[k] && w.cats.find(c => c.id === w.seats[k] && c.st === 'sit'); if (c) person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, mode: 'sit', lift: D.SEATS[k].lift, item: c.item, eat: D.EAT.has(c.item) }); };
  for (const p of [...D.propsOn(s.floor).filter(p => M.hasProp(s.floor, p.k)).map(drop), ...extras(L)]) list.push([p.k === 'luckyfount' ? p.y - 110 : p.k === 'benchiso' ? p.y - 30 : p.y, () => { if (!seen(p.x, p.y, p.w, p.w * 2.4)) return; if (p.k !== 'glasslift') shadow(p.x, p.y, p.w * (p.k === 'lamp' ? .5 : p.k === 'benchiso' || p.k === 'planter' ? .8 : .95), .16); sprite(p.k, p.x, p.y - (p.up || 0), p.w, p.flip); if (p.k === 'benchiso') D.SEATS.map((q, k) => [q, k]).filter(([q]) => q.bench === p.x).sort((a, b) => a[0].y - b[0].y).forEach(([, k]) => sitter(k)); }]);
  if (f.fit.seat) D.TABLES.forEach((t, i) => list.push([t.y, () => {
    const d = M.depth(t.y) * M.HALL; D.SEATS.forEach((q, k) => { if (q.table === i) { chair(q.x, q.y, q.dir, d); sitter(k); } });
    shadow(t.x, t.y + 12, 70); sprite('round', t.x, t.y + 14, t.w);
  }]));
  for (const c of w.cats) if (c.st !== 'sit' && c.room < 0) {
    // mờ dần khi bước qua cửa tiệm và ở lối vào
    let alpha = 1; for (const e of D.ENTRY) alpha = Math.min(alpha, Math.hypot(c.x - e.x, c.y - e.y) / 60); const u = c.st === 'go' ? c.unit : c.last ?? -1; if (u >= 0) { const [x, y] = D.SLOTS[u].door, d = Math.hypot(c.x - x, c.y - y); if (d < 46) alpha = Math.min(alpha, d / 46); }
    list.push([c.y, () => person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, back: c.back, mode: c.path.length ? 'walk' : 'wait', item: c.item, joy: c.joy, alpha })]);
  }
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  for (const p of FRONT(s.floor)) if (seen(p.x, p.y, p.w, p.w * 1.3)) sprite(p.k, p.x, p.y, p.w, p.flip);
  f.units.forEach((u, i) => {
    const q = D.SLOTS[i]; if (!u) return;
    if (press?.[1] === i && press[0] === 'shop') glow(q);
  });
  for (const [i, k] of M.pairsOn(s.floor)) { const a = D.SLOTS[i], b = D.SLOTS[k]; heart((a.x + b.x) / 2, (a.y + b.y) / 2 - D.MALL.h + 60 + bob(2.4, 3, i), fs(24, 10)); }
  if (L.lvl > 1) garland(L); feelings(s, w); if (!s.floor) fortune(); chat(w);
  if (press?.[0] === 'empty') glow(D.SLOTS[press[1]]);
  const next = f.units.findIndex(u => !u); if (next >= 0 && s.money >= 2000 * D.FLOOR_MULT[s.floor]) { const q = D.SLOTS[next]; pill('+ Mở tiệm', q.x, q.y - 40 + bob(3, 4), '#FFE88A', '#FFB62B', '#3D4F5F', fs(27, 12)); }
  if (press?.[0] === 'lift') { cx.fillStyle = 'rgba(255,255,255,.38)'; rr(D.MALL.cx - 100, D.MALL.yb - 420, 200, 440, 60); cx.fill(); }
  floats();
}
// ---------- diện mạo theo hướng phát triển ----------
const RUN = [[-160, 180], [160, 180], [1460, 815], [470, 1120], [-470, 1120], [-1460, 815]].map(([x, y]) => [D.MALL.cx + x, D.MALL.yb + y]);
/** Cấp 1: lối đi quanh sảnh đổi theo hướng đang dẫn đầu. */
function carpet(L) {
  const [a, b] = DIR[L.id].col, path = () => { cx.beginPath(); RUN.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.closePath(); };
  cx.save(); cx.lineJoin = 'round'; cx.globalAlpha = .5; path(); cx.lineWidth = 116; cx.strokeStyle = b; cx.stroke(); cx.globalAlpha = L.id === 'lux' ? .88 : .62; path(); cx.lineWidth = 96; cx.strokeStyle = a; cx.stroke();
  cx.globalAlpha = .8; cx.strokeStyle = '#fff'; path(); // hoa văn ở giữa: sang trọng là đường chỉ, bình dân là vạch bán hàng, vui chơi là chấm bi, xanh sạch là lá
  if (L.id === 'lux') { cx.strokeStyle = b; for (const w of [70, 62]) { cx.lineWidth = w; cx.strokeStyle = w === 70 ? b : a; cx.globalAlpha = 1; path(); cx.stroke(); } } else { cx.lineCap = 'round'; cx.lineWidth = L.id === 'pop' ? 12 : 26; cx.setLineDash(L.id === 'pop' ? [54, 46] : [1, L.id === 'fam' ? 74 : 58]); cx.strokeStyle = L.id === 'eco' ? '#DFF3C4' : L.id === 'fam' ? '#FFE07A' : '#fff'; cx.stroke(); }
  cx.restore();
}
const EXTRA = { lux: ['lamp', 'planter', 'lamp'], pop: ['cart', 'cart', 'cart'], fam: ['ride', 'cart', 'ride'], eco: ['blossom', 'palm', 'blossom'] }, WIDE = { lamp: 112, planter: 180, cart: 160, ride: 165, blossom: 160, palm: 170 };
const SPOTS = [[560, 500], [1180, 1010], [820, 1160]];
/** Mỗi cấp thêm một đôi đồ vật trên sảnh. */
const extras = L => SPOTS.slice(0, L.lvl).flatMap(([x, y], i) => [-1, 1].map(d => ({ k: EXTRA[L.id][i], x: D.MALL.cx + x * d, y: D.MALL.yb + y, w: WIDE[EXTRA[L.id][i]], flip: d > 0 })));
/** Cấp 2: dây trang trí chăng qua mặt tiền các tiệm. Cấp 3: dày gấp đôi. */
function garland(L) {
  const [a, b] = DIR[L.id].col, n = L.lvl > 2 ? 10 : 5;
  for (const side of [-1, 1]) for (let k = 0; k < D.MALL.n; k++) {
    const x0 = D.MALL.cx + side * (D.MALL.flat + k * D.MALL.sx), x1 = x0 + side * D.MALL.sx, y0 = D.wallY(x0) - D.MALL.h - 4, y1 = D.wallY(x1) - D.MALL.h - 4; if (!seen((x0 + x1) / 2, y1 + 140, D.MALL.sx, 320)) continue;
    const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 44]; cx.strokeStyle = L.id === 'eco' ? '#4E8E4B' : L.id === 'lux' ? b : '#F8F4E9'; cx.lineWidth = L.id === 'eco' ? 9 : 5; cx.beginPath(); for (let t = 0; t <= 1.001; t += .1) cx[t ? 'lineTo' : 'moveTo'](...at(t)); cx.stroke();
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + .5) / n), sw = bob(1.6, 3, i + k); cx.fillStyle = i % 2 ? a : b;
      if (L.id === 'pop') { cx.beginPath(); cx.moveTo(x - 17, y); cx.lineTo(x + 17, y); cx.lineTo(x + sw, y + 38); cx.fill(); }
      else if (L.id === 'fam') { cx.strokeStyle = 'rgba(80,100,115,.5)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + sw, y - 34); cx.stroke(); cx.fillStyle = ['#E2574C', '#FFC93C', '#3E9BD6', '#4FAE74'][(i + k) % 4]; cx.beginPath(); cx.ellipse(x + sw, y - 56, 20, 25, 0, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.ellipse(x + sw - 7, y - 64, 5, 8, .4, 0, 7); cx.fill(); }
      else if (L.id === 'eco') { for (const [q, r] of [[-15, .7], [0, 0], [15, -.7]]) { cx.fillStyle = q ? '#6BB35F' : '#8CCB72'; cx.beginPath(); cx.ellipse(x + q, y + 14, 9, 19, r, 0, 7); cx.fill(); } if (i % 2) { cx.fillStyle = '#FFF3C2'; cx.beginPath(); cx.arc(x, y + 6, 6, 0, 7); cx.fill(); } }
      else { const g = cx.createRadialGradient(x, y + 24, 2, x, y + 24, 38); g.addColorStop(0, 'rgba(255,232,150,.95)'); g.addColorStop(1, 'rgba(255,232,150,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y + 24, 38, 0, 7); cx.fill(); cx.fillStyle = '#FFF8DC'; cx.beginPath(); cx.ellipse(x, y + 22, 9, 13, 0, 0, 7); cx.fill(); cx.fillStyle = b; cx.fillRect(x - 6, y + 4, 12, 7); }
    }
  }
}
/** Đồ vừa mua rơi nhẹ từ trên xuống chỗ của nó. */
function drop(p) { const n = S.fresh; if (!n || opt.calm || n.fl !== S.s.floor || setOf(p.k) !== n.k) return p; const q = clamp(n.t / .55, 0, 1); return { ...p, up: 260 * (1 - q) * (1 - q) + Math.sin(q * Math.PI) * 14 }; }
/** Trên đầu mèo vàng: vòng tròn đầy dần theo lượt mua, đầy thì hiện hộp quà. */
function fortune() {
  const l = S.s.luck, x = D.MALL.cx, y = D.MALL.yb + 398; if (!seen(x, y, 300, 200)) return;
  if (l.pick) return pill('🎁 Món mới', x, y + bob(3, 6), '#FFE88A', '#FFB62B', '#3D4F5F', fs(29, 13));
  const r = fs(27, 13); cx.lineWidth = r * .3; cx.fillStyle = 'rgba(255,255,255,.95)'; cx.beginPath(); cx.arc(x, y, r * 1.25, 0, 7); cx.fill(); cx.strokeStyle = '#EFE6CF'; cx.beginPath(); cx.arc(x, y, r * .85, 0, 7); cx.stroke();
  cx.strokeStyle = '#F29A1F'; cx.lineCap = 'round'; cx.beginPath(); cx.arc(x, y, r * .85, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(l.n / l.need, .02, 1)); cx.stroke(); cx.lineCap = 'butt';
  cx.font = `${r * .95}px ${EMOJI}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#000'; cx.fillText('🎁', x, y + r * .06);
}
/** Lời của vị khách vừa được chạm vào. */
function chat(w) {
  const t = S.talk; if (!t) return; const c = w.cats.find(c => c.id === t.id && c.room < 0); if (!c || t.fl !== S.s.floor || t.t > 4) { S.talk = null; return; }
  const z = fs(23, 13.5); cx.font = `700 ${z}px Nunito`; const lines = [''], max = z * 11; for (const q of t.text.split(' ')) { const l = lines.at(-1); if (l && cx.measureText(l + ' ' + q).width > max) lines.push(q); else lines[lines.length - 1] = l ? l + ' ' + q : q; }
  const bw = Math.max(...lines.map(l => cx.measureText(l).width)) + z * 1.5, bh = lines.length * z * 1.25 + z * .9, half = W / 2 / cam.z, x = clamp(c.x, cam.x - half + bw / 2 + 8, cam.x + half - bw / 2 - 8), foot = c.y - 250 * M.depth(c.y) * M.HALL, y = foot - z * .5 - bh;
  cx.globalAlpha = clamp((4 - t.t) * 3, 0, 1); cx.fillStyle = '#fff'; cx.strokeStyle = '#9BCEE8'; cx.lineWidth = 3 / cam.z; rr(x - bw / 2, y, bw, bh, z * .8); cx.fill(); cx.stroke(); cx.beginPath(); cx.moveTo(c.x - z * .35, y + bh - 2); cx.lineTo(c.x, foot); cx.lineTo(c.x + z * .35, y + bh - 2); cx.fill();
  cx.fillStyle = '#344351'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; lines.forEach((l, i) => cx.fillText(l, x, y + z * 1.1 + i * z * 1.25)); cx.globalAlpha = 1;
}
const EMOJI = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
/** Cảm xúc trên đầu mèo: cả sảnh phản ứng ngay sau một lựa chọn, ngày thường thì lác đác vài bạn theo mức khách vui. */
function feelings(s, w) {
  const say = S.say, set = s.happy > 66 ? ['😻', '💛'] : s.happy < 36 ? ['😾', '💢'] : ['🛍️'];
  for (const c of w.cats) {
    if (c.room >= 0 || c.st === 'sit') continue; let t = null, a = 1;
    if (say) { const q = say.t - (c.id % 5) * .22; if (q > 0 && q < 3.4) { t = say.good ? (c.id % 3 && say.d ? DIR[say.d].icon : '😻') : ['😿', '💸', '😾'][c.id % 3]; a = Math.min(1, q * 5, (3.4 - q) * 3); } }
    else { const q = (time * .5 + c.id * 3.7) % 14; if (q < 1.3) { t = set[c.id % set.length]; a = Math.min(1, q * 5, (1.3 - q) * 4); } }
    if (!t || !seen(c.x, c.y, 160, 320)) continue; const z = fs(38, 17), y = c.y - 238 * M.depth(c.y) * M.HALL - z * .9;
    cx.globalAlpha = a; cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(c.x - z * .22, y + z * .6); cx.lineTo(c.x, y + z * 1.02); cx.lineTo(c.x + z * .22, y + z * .6); cx.fill(); cx.beginPath(); cx.arc(c.x, y, z * .8, 0, 7); cx.fill();
    cx.font = `${z}px ${EMOJI}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#000'; cx.fillText(t, c.x, y + z * .06); cx.globalAlpha = 1;
  }
}
function heart(x, y, r) {
  cx.save(); cx.translate(x, y); cx.fillStyle = '#fff'; cx.strokeStyle = '#A0D0E8'; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.stroke();
  cx.scale(r / 16, r / 16); cx.fillStyle = '#E84A6F'; cx.beginPath(); cx.moveTo(0, 9); cx.bezierCurveTo(-18, -3, -7, -15, 0, -5); cx.bezierCurveTo(7, -15, 18, -3, 0, 9); cx.fill(); cx.restore();
}
/** Sáng lên khi ngón tay đang đặt vào một tiệm. */
function glow(q) { cx.save(); cx.translate(q.x, q.y); cx.transform(q.side, .5, 0, 1, 0, 0); cx.fillStyle = 'rgba(255,255,255,.34)'; cx.strokeStyle = '#FFC94A'; cx.lineWidth = 9; rr(-D.MALL.sx / 2 + 4, -D.MALL.h + 4, D.MALL.sx - 8, D.MALL.h - 8, 14); cx.fill(); cx.stroke(); cx.restore(); }
/** Mũi tên hướng dẫn: chỉ xuống đúng chỗ, hoặc nằm ở mép màn hình chỉ về phía đó. */
function arrow() {
  if (!hint || S.room) return; const f = S.s.floors[S.s.floor], i = hint === 'empty' ? f.units.indexOf(null) : f.units.reduce((b, u, n) => u && u.crew < 3 && (b < 0 || (u.lost || 0) > (f.units[b].lost || 0)) ? n : b, -1); if (i < 0) return;
  const q = D.SLOTS[i], [X, Y] = toScreen(q.x, q.y - 250), x = clamp(X, 34, W - 34), y = clamp(Y, 190, H - 230), off = Math.hypot(X - x, Y - y) > 6, a = off ? Math.atan2(Y - y, X - x) : Math.PI / 2;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.save(); cx.translate(x, y); cx.rotate(a); cx.translate(bob(4, 5) - (off ? 0 : 22), 0); cx.fillStyle = '#FFC23A'; cx.strokeStyle = '#fff'; cx.lineWidth = 4; cx.lineJoin = 'round'; cx.beginPath();
  [[22, 0], [0, -19], [0, -8], [-20, -8], [-20, 8], [0, 8], [0, 19]].forEach(([p, r], n) => n ? cx.lineTo(p, r) : cx.moveTo(p, r)); cx.closePath(); cx.stroke(); cx.fill(); cx.restore();
}
function floats() {
  for (const e of S.fx) {
    const a = clamp(1.3 - e.t, 0, 1); cx.globalAlpha = a; cx.font = `800 ${fs(30, 13)}px "Baloo 2"`; cx.textAlign = 'center'; cx.lineWidth = 7; cx.lineJoin = 'round'; cx.strokeStyle = '#fff'; cx.fillStyle = e.kind === 'coin' ? '#E07A00' : '#D8344A';
    const y = e.y - (opt.calm ? 20 : e.t * 60); cx.strokeText(e.text, e.x, y); cx.fillText(e.text, e.x, y); cx.globalAlpha = 1;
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
  const half = W / 2 / cam.z; for (const a of S.room.crew) { const z = fs(17), m = a.title.length * z * .29 + z; pill(a.title, clamp(a.x, Math.max(0, cam.x - half) + m, Math.min(rw, cam.x + half) - m), a.y - (a.hat === 'chef' || a.hat === 'party' ? 262 : a.hat ? 236 : 218) * M.roomDepth(a.y), '#fff', '#FFF1D0', '#3D4F5F', z); }
  if (q.length && !q[0].path.length) { const p = clamp(w.serve[i] / M.serveTime(u), 0, 1), [x, y] = [R.queue(0)[0], R.queue(0)[1] + 14]; cx.fillStyle = 'rgba(255,255,255,.92)'; rr(x - 80, y, 160, 18, 9); cx.fill(); cx.fillStyle = '#2FB98A'; rr(x - 76, y + 4, Math.max(10, 152 * p), 10, 5); cx.fill(); }
  if (press?.[0] === 'out') { cx.fillStyle = 'rgba(255,255,255,.4)'; rr(330, 1136, 240, 74, 20); cx.fill(); }
  pill('Ra sảnh', 450, 1174, '#52A3CC', '#4395BE', '#fff', fs(24, 12));
  floats();
}

/** Ảnh chân dung nhân viên tiệm, vẽ bằng chính bộ khớp. */
const faces = {};
export function portrait(id, i) {
  const key = id + i; if (faces[key]) return faces[key]; const c = document.createElement('canvas'), a = D.ROOMS[id].crew[i]; c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#E5F2F9'; x.fillRect(0, 0, 200, 200);
  for (const t of [0, 5.2]) { x.fillStyle = '#E5F2F9'; x.fillRect(0, 0, 200, 200); drawCat(x, a, { k: a.cat, x: 92, y: 252, dir: 1, ph: 0, mode: a.act === 'cheer' || a.act === 'jog' ? 'wave' : a.act, t, scale: .84, hat: a.hat, tool: a.tool, apron: D.ROOMS[id].apron }); }
  return faces[key] = c.toDataURL('image/webp', .9);
}
/** Chân dung một khách quý cho Sổ mèo. */
export function guestPortrait(g) {
  const key = 'q' + g.id; if (faces[key]) return faces[key]; const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d');
  drawCat(x, {}, { k: g.cat, x: 96, y: 262, dir: 1, ph: 0, mode: 'wait', t: 0, scale: .88, hat: g.hat });
  return faces[key] = c.toDataURL('image/webp', .9);
}
