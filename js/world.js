// Vẽ một tầng lên canvas và xử lý kéo, chụm hai ngón, lăn chuột.
import * as D from './data.js';
import * as M from './sim.js';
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
/** Chỉ tay vào một chỗ trong cảnh khi hướng dẫn: 'shop', 'empty' hoặc null. */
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
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (S.shift) home(); else limit();
}
export function home() { cam.z = baseZ(); [cam.x, cam.y] = S.room ? [450, 640] : [D.MALL.cx, D.MALL.yb - 5]; cam.vx = cam.vy = 0; cam.to = null; if (!S.shift) return limit(); if (H < 520 && W > H) { cam.z = Math.min((H - 64) / 560, (W - 300) / 900); cam.x = (W / 2 - 8) / cam.z; cam.y = 370 + (H / 2 - 62) / cam.z; } else cam.y = (H / 2 - 96) / cam.z; } // máy nằm ngang: phòng bên trái, khay bên phải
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
    if (S.shift) { const [x, y] = toWorld(...pos(e)), i = SEAT_X.findIndex(v => Math.abs(v - x) < 135); if (i >= 0 && y > 380 && y < 900) onTap('seat', i); return; } // đang đứng ca: khung nhìn đứng yên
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
  cv.addEventListener('wheel', e => { e.preventDefault(); if (S.shift) return; cam.to = null; const [x, y] = pos(e); if (e.ctrlKey || !e.shiftKey) zoomAt(x, y, cam.z * Math.exp(-clamp(e.deltaY, -80, 80) * .004)); else { cam.x += e.deltaY / cam.z; limit(); } }, { passive: false });
}

const TOPY = q => q.y - D.MALL.h - 22; // chỗ treo bảng sao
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
  if (lx > 0 && lx < sx * n && up > -30 && up < h) { const i = Math.floor(lx / sx) * 2 + (x > mx0 ? 1 : 0); return [f.units[i] ? 'shop' : 'empty', i]; }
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
function coin(x, y, r) {
  cx.fillStyle = '#F29A1F'; cx.beginPath(); cx.arc(x, y + r * .12, r, 0, 7); cx.fill(); cx.fillStyle = '#FFD95A'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.strokeStyle = '#E98A12'; cx.lineWidth = r * .12; cx.beginPath(); cx.arc(x, y, r * .72, 0, 7); cx.stroke();
  cx.fillStyle = '#E98A12'; cx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .2 : r * .46; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } cx.fill();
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
const LED = [['led0', .74, ['MÈO ƠI,', 'ĐI AOEN', 'CHƠI ĐI!'], '#0F7F78'], ['led1', .24, ['MUA SẮM', 'THẢ GA,', 'CƯỜI CẢ NHÀ'], '#8A56B8']];
/** Màn hình LED khổng lồ treo trước giếng trời, đổi hình mỗi 7 giây. */
function led() {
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
  const w = S.crowd[s.floor], list = [];
  f.units.forEach((u, i) => { if (u) storefront(s, u, i, w); }); led();
  const sitter = k => { const c = w.seats[k] && w.cats.find(c => c.id === w.seats[k] && c.st === 'sit'); if (c) person(c, { k: c.k, x: c.x, y: c.y, dir: c.dir, ph: c.ph, mode: 'sit', lift: D.SEATS[k].lift, item: c.item, eat: D.EAT.has(c.item) }); };
  for (const p of D.propsOn(s.floor)) list.push([p.k === 'luckyfount' ? p.y - 110 : p.k === 'benchiso' ? p.y - 30 : p.y, () => { if (!seen(p.x, p.y, p.w, p.w * 2.4)) return; if (p.k !== 'glasslift') shadow(p.x, p.y, p.w * (p.k === 'lamp' ? .5 : p.k === 'benchiso' || p.k === 'planter' ? .8 : .95), .16); sprite(p.k, p.x, p.y, p.w, p.flip); if (p.k === 'benchiso') D.SEATS.map((q, k) => [q, k]).filter(([q]) => q.bench === p.x).sort((a, b) => a[0].y - b[0].y).forEach(([, k]) => sitter(k)); }]);
  D.TABLES.forEach((t, i) => list.push([t.y, () => {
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
    const hot = s.rush?.fl === s.floor && s.rush.unit === i; starSign(u, q.x, TOPY(q) - (hot ? 34 : 0)); if (hot) pill('Đông khách ×2', q.x, TOPY(q) + 16 + bob(3, 5), '#FFE88A', '#FFB62B', '#344351', fs(24, 12));
    if (press?.[1] === i && press[0] === 'shop') glow(q);
  });
  for (const [i, k] of M.pairsOn(s.floor)) { const a = D.SLOTS[i], b = D.SLOTS[k]; heart((a.x + b.x) / 2, (a.y + b.y) / 2 - D.MALL.h + 60 + bob(2.4, 3, i), fs(24, 10)); }
  if (press?.[0] === 'empty') glow(D.SLOTS[press[1]]);
  const next = f.units.findIndex(u => !u); if (next >= 0 && s.money >= 2000 * D.FLOOR_MULT[s.floor]) { const q = D.SLOTS[next]; pill('+ Mở tiệm', q.x, q.y - 40 + bob(3, 4), '#FFE88A', '#FFB62B', '#3D4F5F', fs(27, 12)); }
  if (press?.[0] === 'lift') { cx.fillStyle = 'rgba(255,255,255,.38)'; rr(D.MALL.cx - 100, D.MALL.yb - 420, 200, 440, 60); cx.fill(); }
  floats();
}
/** Ba sao của tiệm, treo trên bảng hiệu. */
function starSign(u, x, y) {
  const z = fs(25, 11), w = z * 3.9, h = z * 1.5; cx.fillStyle = 'rgba(255,253,246,.94)'; cx.strokeStyle = u.stars >= 3 ? '#F2A32B' : '#D9D2C2'; cx.lineWidth = 3.5; rr(x - w / 2, y - h / 2, w, h, h / 2); cx.fill(); cx.stroke();
  for (let i = 0; i < 3; i++) star(x + (i - 1) * z * 1.12, y, z * .52, i < u.stars ? '#F5A91F' : '#D8D2C6');
}
function star(x, y, r, col) { cx.fillStyle = col; cx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } cx.fill(); }
function heart(x, y, r) {
  cx.save(); cx.translate(x, y); cx.fillStyle = '#fff'; cx.strokeStyle = '#A0D0E8'; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.stroke();
  cx.scale(r / 16, r / 16); cx.fillStyle = '#E84A6F'; cx.beginPath(); cx.moveTo(0, 9); cx.bezierCurveTo(-18, -3, -7, -15, 0, -5); cx.bezierCurveTo(7, -15, 18, -3, 0, 9); cx.fill(); cx.restore();
}
/** Sáng lên khi ngón tay đang đặt vào một tiệm. */
function glow(q) { cx.save(); cx.translate(q.x, q.y); cx.transform(q.side, .5, 0, 1, 0, 0); cx.fillStyle = 'rgba(255,255,255,.34)'; cx.strokeStyle = '#FFC94A'; cx.lineWidth = 9; rr(-D.MALL.sx / 2 + 4, -D.MALL.h + 4, D.MALL.sx - 8, D.MALL.h - 8, 14); cx.fill(); cx.stroke(); cx.restore(); }
/** Mũi tên hướng dẫn: chỉ xuống đúng chỗ, hoặc nằm ở mép màn hình chỉ về phía đó. */
function arrow() {
  if (!hint || S.room) return; const f = S.s.floors[S.s.floor], i = hint === 'empty' ? f.units.indexOf(null) : f.units.findIndex(Boolean); if (i < 0) return;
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
  if (S.shift) { drawShift(S.shift, { id, cfg, R, bg, ct, isl }, view2); return; }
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
  if (q.length && !q[0].path.length) { const p = clamp(w.serve[i] / M.serveTime, 0, 1), [x, y] = [R.queue(0)[0], R.queue(0)[1] + 14]; cx.fillStyle = 'rgba(255,255,255,.92)'; rr(x - 80, y, 160, 18, 9); cx.fill(); cx.fillStyle = '#2FB98A'; rr(x - 76, y + 4, Math.max(10, 152 * p), 10, 5); cx.fill(); }
  if (press?.[0] === 'out') { cx.fillStyle = 'rgba(255,255,255,.4)'; rr(330, 1136, 240, 74, 20); cx.fill(); }
  pill('Ra sảnh', 450, 1174, '#52A3CC', '#4395BE', '#fff', fs(24, 12));
  floats();
}

// ---------- đứng ca ----------
export const SEAT_X = [165, 450, 735]; const SEAT_Y = 872, COL = Object.fromEntries(D.PAPERS.map(p => [p[0], p[1]]));
const EMOJI = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
function emoji(t, x, y, size) { cx.font = `${size}px ${EMOJI}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#000'; cx.fillText(t, x, y + size * .06); }
function drawShift(sh, { cfg, R, bg, ct, isl }, view2) {
  const { w: rw, h: rh } = D.ROOM; view2(); cx.save(); rr(0, 0, rw, rh, 26); cx.clip(); cx.drawImage(bg, 0, 0, rw, rh); cx.restore();
  const put = (im, o) => { if (im) { const h = o.w * im.height / im.width; shadow(o.x, o.y, o.w * 1.04, .26); cx.drawImage(im, o.x - o.w / 2, o.y - h, o.w, h); } };
  const crew = S.room.crew.slice(0, 3), back = crew.map((a, i) => i ? [R.posts[i][0][0], R.posts[i][0][1]] : R.posts[0][0]);
  crew.forEach((a, i) => { const [x, y] = back[i]; person(a, { k: a.cat, x, y, dir: x < 450 ? 1 : -1, ph: 0, mode: i ? a.act : 'serve', hat: a.hat, tool: a.tool, apron: cfg.apron }); });
  put(ct, R.counter); if (R.island.y < 700) put(isl, R.island);
  if (sh.t <= D.GOLD_TIME) { cx.fillStyle = `rgba(255,205,70,${.16 + bob(6, .06)})`; cx.fillRect(0, 0, rw, rh); }
  sh.cats.forEach((c, i) => { if (c) guest(sh, c, i); }); sh.cats.forEach((c, i) => { if (c && c.st !== 'out') order(sh, c, i); });
  floats();
}
function guest(sh, c, i) {
  const out = c.st === 'out', k = out ? c.a : 1 - c.a, e = k * k, from = [-260, 0, 260][i], x = SEAT_X[i] + from * e, y = SEAT_Y + (i === 1 ? 330 * e : 0), low = c.st === 'wait' && c.pat < c.max * .3, z = 1.02;
  if (c.vip) { cx.fillStyle = 'rgba(255,205,70,.5)'; cx.strokeStyle = '#FFB62B'; cx.lineWidth = 7; cx.beginPath(); cx.ellipse(x, y - 2, 108, 32, 0, 0, 7); cx.fill(); cx.stroke(); }
  const face = i === 2 ? -1 : 1, shake = low && !opt.calm ? Math.sin(time * 34) * 4 : 0;
  person(c, { k: c.look, x: x + shake, y, dir: out ? (i ? 1 : -1) : face, ph: time * 13, mode: out && !c.happy ? 'walk' : out ? 'cheer' : c.st === 'in' ? 'walk' : low ? 'order' : 'wait', hat: c.vip?.hat, joy: c.joy, scale: z, alpha: out ? 1 - e : 1 });
}
/** Bong bóng gọi món: món đã đưa thì mờ và có dấu tích, thanh dưới là độ kiên nhẫn. */
function order(sh, c, i) {
  const n = c.want.length, hide = sh.kind === 'fun' && c.show <= 0, cell = n > 2 ? 72 : 82, w = Math.max(130, n * cell + 24), h = 132, tip = SEAT_X[i], y = SEAT_Y - 408 + bob(3, 3, i), p = clamp(c.pat / c.max, 0, 1), m = 14, L = toWorld(0, 0)[0] + m + w / 2, R = toWorld(W, 0)[0] - m - w / 2, x = L < R ? clamp(tip, L, R) : tip; // bong bóng luôn nằm trọn trong màn hình
  cx.fillStyle = '#fff'; cx.strokeStyle = c.vip ? '#F2A32B' : p < .3 ? '#E2574C' : '#CFDDE4'; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(tip - 15, y + h / 2 - 3); cx.lineTo(tip, y + h / 2 + 22); cx.lineTo(tip + 15, y + h / 2 - 3); cx.fill(); cx.stroke(); rr(x - w / 2, y - h / 2, w, h, 30); cx.fill(); cx.stroke(); cx.fillRect(tip - 13, y + h / 2 - 8, 26, 6);
  c.want.forEach((q, j) => {
    const X = x + (j - (n - 1) / 2) * cell, Y = y - 14, [t, paper] = q.k.split(':'); cx.globalAlpha = q.done ? .3 : 1;
    if (hide && !q.done) { cx.fillStyle = '#E4ECF0'; rr(X - 33, Y - 33, 66, 66, 18); cx.fill(); cx.fillStyle = '#5C7480'; cx.font = '800 46px "Baloo 2"'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', X, Y + 4); }
    else { if (paper) { cx.fillStyle = COL[paper]; rr(X - 34, Y - 37, 68, 74, 19); cx.fill(); } emoji(t, X, Y, paper ? 50 : 62); }
    cx.globalAlpha = 1; if (q.done) { cx.strokeStyle = '#17875F'; cx.lineWidth = 11; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(X - 17, Y); cx.lineTo(X - 4, Y + 14); cx.lineTo(X + 20, Y - 16); cx.stroke(); }
  });
  cx.fillStyle = '#E3E8EA'; rr(x - w / 2 + 16, y + h / 2 - 27, w - 32, 13, 7); cx.fill(); cx.fillStyle = p > .55 ? '#2FAE7E' : p > .3 ? '#F0A51E' : '#E2574C'; rr(x - w / 2 + 16, y + h / 2 - 27, Math.max(13, (w - 32) * p), 13, 7); cx.fill();
}
/** Số xu bay lên trên đầu khách vừa được phục vụ. */
export const popSeat = (i, text, kind = 'coin') => S.fx.push({ x: SEAT_X[i] + 40, y: SEAT_Y - 290 + 36 * S.fx.filter(e => e.i === i && e.t < .7).length, text, kind, i, t: 0 });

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
