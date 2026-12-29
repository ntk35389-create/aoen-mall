// Mèo ghép từ bộ phận rời: đầu, thân, đuôi, tay (2 khúc), chân (2 khúc).
// Đơn vị: mèo đứng cao khoảng 290. Gốc toạ độ ở mặt đất, mặt quay sang phải. Góc dương là đưa chi ra trước.
import { RIG, PX, GOODS, GEAR, KIT } from './rigdata.js';
const lerp = (a, b, t) => a + (b - a) * t, sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
const ARM = 1.16, HIP = 62, SEAT = 54;
export const STRIDE = .095; // số radian bước chân cho mỗi đơn vị quãng đường, để bàn chân không bị trượt

const atlas = [], dark = [];
let goods, gear, kit;
export function setImages(img) {
  goods = img.goods; gear = img.gear; kit = img.kit;
  for (let i = 0; i < 8; i++) {
    const a = img['rig' + i], c = document.createElement('canvas'), x = c.getContext('2d'); c.width = a.width; c.height = a.height;
    x.drawImage(a, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(74,44,128,.13)'; x.fillRect(0, 0, c.width, c.height);
    atlas[i] = a; dark[i] = c;
  }
}

// Tạp dề: tô đè lên hình thân nên luôn khít với từng chú mèo.
const aprons = new Map();
function apron(k, col) {
  const id = k + col; if (aprons.has(id)) return aprons.get(id);
  const out = {}; for (const n of ['body', 'bodyb']) {
    const [sx, sy, w, h, px, , hw] = RIG[k][n], c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
    x.drawImage(atlas[k], sx, sy, w, h, 0, 0, w, h); x.globalCompositeOperation = 'source-atop'; x.lineJoin = 'round';
    if (n === 'body') {
      const mx = px + hw * .22, a = hw * .62, b = hw * 1.02;
      x.fillStyle = col; x.strokeStyle = 'rgba(60,30,70,.55)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(mx - a, h * .3); x.lineTo(mx + a, h * .3); x.quadraticCurveTo(mx + a, h * .5, mx + b, h * .56); x.lineTo(mx + b, h * .92); x.quadraticCurveTo(mx, h * 1.0, mx - b, h * .92); x.lineTo(mx - b, h * .56); x.quadraticCurveTo(mx - a, h * .5, mx - a, h * .3); x.fill(); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(mx - hw * .42, h * .62, hw * .84, h * .2, 8); x.fill(); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(mx - a, h * .3, a * .5, h * .62);
    } else { x.strokeStyle = 'rgba(60,30,70,.55)'; x.lineWidth = 15; const L = () => { x.beginPath(); x.moveTo(0, h * .6); x.quadraticCurveTo(px, h * .68, w, h * .6); x.stroke(); }; L(); x.strokeStyle = col; x.lineWidth = 10; L(); x.fillStyle = col; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(px + d * 15, h * .66, 14, 9, d * .5, 0, 7); x.fill(); } }
    out[n] = c;
  }
  aprons.set(id, out); return out;
}

// ---------- tư thế ----------
const len = (r, k) => Math.hypot(r[k][6] - r[k][4], r[k][7] - r[k][5]) / PX;
const LEN = RIG.map(r => ({ a1: len(r, 'arm1') * ARM, a2: len(r, 'arm2') * ARM, l1: len(r, 'leg1'), l2: (r.leg2[3] - r.leg2[5]) / PX }));
const NEAR = [-7, -122], FAR = [25, -124]; // vai gần, vai xa so với mặt đất khi đứng

/** Tìm góc vai và khuỷu để bàn tay chạm điểm (x, y) tính từ vai. */
function reach(L, x, y) {
  const d = Math.min(L.a1 + L.a2 - .5, Math.max(8, Math.hypot(x, y))), t = Math.atan2(x, y);
  const e = Math.acos(Math.max(-1, Math.min(1, (L.a1 ** 2 + L.a2 ** 2 - d * d) / (2 * L.a1 * L.a2))));
  const s = Math.acos(Math.max(-1, Math.min(1, (L.a1 ** 2 + d * d - L.a2 ** 2) / (2 * L.a1 * d))));
  return [t - s, Math.PI - e];
}
const leg = (L, f, k) => L.l1 * cos(f) + L.l2 * cos(f - k);

/** Dựng tư thế cho một chế độ. ph: pha bước chân, t: thời gian, o: tuỳ chọn. */
function pose(mode, L, t, ph, seed, o) {
  const br = sin(t * 2.1 + seed), P = { hip: HIP, lean: 0, n1: .05, n2: .18, f1: -.02, f2: .15, ln1: 0, ln2: 0, lf1: 0, lf2: 0, head: br * .015, hy: br * .8, tail: sin(t * 1.7 + seed) * .16, sy: 1 + br * .008, item: 0, liftN: 0, liftF: 0 };
  if (mode === 'walk') {
    const s = sin(ph), c = cos(ph);
    P.ln1 = .6 * s + .06; P.ln2 = .1 + .95 * Math.max(0, c); P.lf1 = -.6 * s + .06; P.lf2 = .1 + .95 * Math.max(0, -c);
    P.hip = Math.max(leg(L, P.ln1, P.ln2), leg(L, P.lf1, P.lf2)); // chân trụ luôn chạm đất
    P.n1 = -.62 * s; P.n2 = .4 + .2 * -s; P.f1 = .62 * s; P.f2 = .4 + .2 * s;
    P.lean = .05 + .02 * c; P.head = -.03 + .035 * sin(ph * 2); P.hy = 1.6 * sin(ph * 2 + .8); P.tail = .2 * sin(ph + .6); if (o.tool) { [P.n1, P.n2] = reach(L, 30, 8 + sin(ph * 2) * 2); P.tool = .3; }
    P.liftN = Math.max(0, c) * 11; P.liftF = Math.max(0, -c) * 11;
    if (o.item) [P.n1, P.n2] = reach(L, 30, 22 + sin(ph * 2) * 2);
  } else if (mode === 'sit') {
    const k = sin(t * 1.6 + seed), sw = sin(t * 2.6 + seed);
    P.hip = SEAT; P.lean = -.04; P.ln1 = 1.36; P.ln2 = 1.3 + sw * .16; P.lf1 = 1.3; P.lf2 = 1.3 - sw * .16;
    [P.f1, P.f2] = reach(L, 24, 30);
    const cyc = (t * .32 + seed) % 1, up = o.eat ? Math.max(0, Math.min(1, Math.min(cyc, .5 - cyc) * 9)) : 0; // đưa món lên miệng rồi hạ xuống
    if (o.item) { const e = up * up * (3 - 2 * up); [P.n1, P.n2] = reach(L, lerp(36, 37, e), lerp(16, -27, e)); P.head = e * .1 + (e > .9 ? sin(t * 15) * .025 : k * .02); P.chew = e > .9; P.hy = e * 4; }
    else { [P.n1, P.n2] = reach(L, 32, 24); P.head = k * .06; }
  } else if (mode === 'order') { [P.n1, P.n2] = reach(L, 24, -40 + sin(t * 9) * 6); P.hy += Math.abs(sin(t * 5)) * -3; P.tail = sin(t * 6) * .28; }
  else if (mode === 'wait') { const w = sin(t * .9 + seed); P.lean = w * .035; P.head += w * .06; P.liftN = sin(t * .5 + seed) > .4 ? Math.max(0, sin(t * 9)) * 5 : 0; if (o.item) [P.n1, P.n2] = reach(L, 30, 22); }
  else if (mode === 'wave') { [P.n1, P.n2] = reach(L, 46 + sin(t * 10) * 6, -26); P.head = sin(t * 5) * .05; }
  else if (mode === 'look') { [P.n1, P.n2] = reach(L, 28, -34); P.head = sin(t * 1.6) * .1; P.lean = .04; }
  else if (mode === 'sweep') { const s = sin(t * 5); [P.n1, P.n2] = reach(L, 34 + s * 9, 20); [P.f1, P.f2] = reach(L, 14 + s * 9, 6); P.lean = .1 + s * .05; P.tool = s * .42; P.ln1 = .16; P.lf1 = -.16; P.hip = leg(L, .16, 0); }
  else if (mode === 'fix') { const s = sin(t * 8); [P.n1, P.n2] = reach(L, 40, -8 + s * 12); P.tool = .5 + s * .5; P.lean = .1; P.head = .08; }
  else if (mode === 'serve') { const s = sin(t * 4); [P.n1, P.n2] = reach(L, 36, 6 + s * 10); [P.f1, P.f2] = reach(L, 28, 8 - s * 10); P.head = s * .04; }
  else if (mode === 'stir') { const s = t * 5; [P.n1, P.n2] = reach(L, 34 + cos(s) * 8, 0 + sin(s) * 5); [P.f1, P.f2] = reach(L, 26, 14); P.tool = .9; P.lean = .05; P.head = .06 + sin(t * 2.5) * .03; }
  else if (mode === 'chop') { const s = Math.abs(sin(t * 7)); [P.n1, P.n2] = reach(L, 38, 4 - s * 16); [P.f1, P.f2] = reach(L, 32, 14); P.tool = .8 - s * .5; P.lean = .06; P.head = .08; }
  else if (mode === 'pour') { const s = (sin(t * 1.8) + 1) / 2; [P.n1, P.n2] = reach(L, 38, -14 - s * 14); [P.f1, P.f2] = reach(L, 34, 18); P.tool = .2 + s * .8; P.head = .06; }
  else if (mode === 'shake') { const s = sin(t * 16); [P.n1, P.n2] = reach(L, 30 + s * 3, -20 + s * 9); [P.f1, P.f2] = reach(L, 22 + s * 3, -10 + s * 9); P.tool = .3 + s * .2; P.hy = s * 1.5; P.tail = sin(t * 8) * .25; }
  else if (mode === 'show') { const s = sin(t * 2 + seed); [P.n1, P.n2] = reach(L, 44, -16 + s * 7); P.head = s * .06; P.tool = .15; }
  else if (mode === 'read') { [P.n1, P.n2] = reach(L, 36, 2); [P.f1, P.f2] = reach(L, 30, 6); P.head = .12 + sin(t * 1.2) * .04; P.tool = .1; }
  else if (mode === 'photo') { [P.n1, P.n2] = reach(L, 38, -26); [P.f1, P.f2] = reach(L, 30, -18); P.lean = .05 + sin(t * 1.3) * .04; P.tool = 0; }
  else if (mode === 'sing') { const s = sin(t * 4); [P.n1, P.n2] = reach(L, 37, -20); [P.f1, P.f2] = reach(L, 34 + s * 14, -18 - s * 12); P.lean = s * .06; P.head = -s * .08; P.hy = -Math.abs(s) * 3; P.tool = -.5; P.chew = s > .3; }
  else if (mode === 'cheer') { const s = Math.abs(sin(t * 6)); [P.n1, P.n2] = reach(L, 24, -44 - s * 6); [P.f1, P.f2] = reach(L, 24, -46 - s * 6); P.up = s * 14; P.chew = s > .5; P.tail = sin(t * 6) * .3; }
  else if (mode === 'jog') { const s = sin(t * 12); P.ln1 = .5 * s; P.ln2 = .3 + .8 * Math.max(0, cos(t * 12)); P.lf1 = -.5 * s; P.lf2 = .3 + .8 * Math.max(0, -cos(t * 12)); P.hip = Math.max(leg(L, P.ln1, P.ln2), leg(L, P.lf1, P.lf2)); P.up = Math.abs(s) * 6; P.n1 = -.7 * s; P.n2 = 1.3; P.f1 = .7 * s; P.f2 = 1.3; }
  return P;
}

// ---------- vẽ ----------
let cx;
function part(src, m, k, s = 1, own) { const p = m[k]; if (own) cx.drawImage(own, -p[4] / PX, -p[5] / PX, p[2] / PX, p[3] / PX); else cx.drawImage(src, p[0], p[1], p[2], p[3], -p[4] / PX * s, -p[5] / PX * s, p[2] / PX * s, p[3] / PX * s); }
/** Vẽ một chi hai khúc; hold vẽ món đồ trong lòng bàn tay. */
function limb(src, m, n, x, y, a, b, s, hold) {
  const u = m[n + '1'], l = m[n + '2'];
  cx.save(); cx.translate(x, y); cx.rotate(-a);
  cx.save(); cx.translate((u[6] - u[4]) / PX * s, (u[7] - u[5]) / PX * s); cx.rotate(-b);
  if (hold) { cx.save(); cx.translate((l[6] - l[4]) / PX * s, (l[7] - l[5]) / PX * s); cx.rotate(a + b); hold(); cx.restore(); }
  part(src, m, n + '2', s); cx.restore(); part(src, m, n + '1', s); cx.restore();
}
function good(k) { const g = GOODS[k]; if (!g) return; const h = k === 'bag' ? 58 : 50, w = h * g[2] / g[3]; if (k === 'bag') cx.drawImage(goods, g[0], g[1], g[2], g[3], -w / 2, -3, w, h); else cx.drawImage(goods, g[0], g[1], g[2], g[3], -w / 2 + 9, -h * .74, w, h); }
const BIG = { peel: .95, ladle: .78, pin: .78, tome: .62, cam: .72, shaker: .66, pot: .78 };
function tool(k, a) { if (k.startsWith('g:')) return good(k.slice(2)); const g = GEAR[k] || KIT[k], im = GEAR[k] ? gear : kit; if (!g) return; const s = k === 'broom' ? .92 : BIG[k] || .7; cx.rotate(a || 0); cx.drawImage(im, g[0], g[1], g[2], g[3], -g[2] / PX * s / 2, -g[3] / PX * s * (k === 'broom' ? .36 : k === 'cam' || k === 'tome' ? .55 : .8), g[2] / PX * s, g[3] / PX * s); }
const HAT = { cap: [96, 6, -88, .02], chef: [80, 2, -86, 0], helmet: [100, 2, -84, .02], visor: [104, 4, -78, .04],
  straw: [142, 2, -74, .02], bonnet: [108, 0, -72, .02], flat: [112, 4, -74, .04], crown: [112, 2, -66, .02], rain: [128, 2, -70, .02], party: [58, 4, -92, .06], hachi: [110, 8, -46, .03], beret: [106, -2, -78, -.04], sweat: [112, 8, -58, .03], phones: [138, 0, -16, 0], glasses: [84, 22, -26, .02], usher: [74, 4, -86, .04] };
function hat(k, back) {
  if (back && k === 'glasses') return; const g = GEAR[k] || KIT[k], im = GEAR[k] ? gear : kit, [w, x, y, r] = HAT[k], h = w * g[3] / g[2];
  cx.save(); cx.translate(back ? 0 : x, y); cx.rotate(r); if (k === 'visor' || back) cx.scale(-1, 1); cx.drawImage(im, g[0], g[1], g[2], g[3], -w / 2, -h + 6, w, h); cx.restore();
}

const NUM = ['hip', 'lean', 'n1', 'n2', 'f1', 'f2', 'ln1', 'ln2', 'lf1', 'lf2', 'head', 'hy', 'tail', 'sy', 'liftN', 'liftF'];
const mem = new WeakMap();
/**
 * Vẽ một chú mèo.
 * key: vật nhớ trạng thái (để chuyển tư thế mượt); o: { k, x, y, dir, mode, back, ph, t, scale, item, eat, tool, hat, joy }
 */
export function drawCat(c, key, o) {
  cx = c; if (o.alpha !== undefined && o.alpha < 1) { cx.save(); cx.globalAlpha = Math.max(0, o.alpha); drawCat(c, key, { ...o, alpha: 1 }); c.restore(); return; }
  const k = o.k, m = RIG[k], L = LEN[k], t = o.t;
  let M = mem.get(key); if (!M) mem.set(key, M = { mode: o.mode, at: -9, seed: Math.random() * 9, from: null, x: o.x, y: o.y, last: null });
  const P = pose(o.mode, L, t, o.ph, M.seed, o);
  if (M.mode !== o.mode) { M.from = M.last; M.hop = M.mode === 'sit' || o.mode === 'sit'; M.fx = M.x; M.fy = M.y; M.mode = o.mode; M.at = t; }
  // chuyển tư thế: hoà góc khớp cũ sang mới, lên hoặc xuống ghế thì nhún nhảy
  const dur = M.hop ? .42 : .2, q = Math.min(1, (t - M.at) / dur), e = q * q * (3 - 2 * q); let x = o.x, y = o.y, air = 0;
  if (q < 1 && M.from) { for (const n of NUM) P[n] = lerp(M.from[n], P[n], e); if (M.hop) { x = lerp(M.fx, x, e); y = lerp(M.fy, y, e); air = sin(q * Math.PI) * 34; } }
  M.last = P; M.x = x; M.y = y;
  air += P.up || 0; if (o.joy > 0) air += Math.abs(sin(o.joy * 7)) * 16;

  const src = atlas[k], dk = dark[k], s = o.scale, own = o.apron && apron(k, o.apron), blink = (t * .27 + M.seed) % 1 < .035, face = P.chew || blink || o.joy > 0 ? 'happy' : 'head';
  const hold = o.tool ? () => tool(o.tool, P.tool) : o.item ? () => good(o.item) : null;
  cx.save(); cx.translate(x, y - air * s); cx.scale(s * o.dir, s);
  if (o.back) {
    // nhìn từ sau lưng: chân nhấc lên hạ xuống, tay đung đưa hai bên
    for (const [sx, lift] of [[-1, P.liftN], [1, P.liftF]]) { cx.save(); cx.translate(sx * 17, -HIP - lift); cx.scale(sx * .86, 1); limb(src, m, 'leg', 0, 0, 0, 0, 1); cx.restore(); }
    cx.translate(0, -HIP - (P.liftN + P.liftF) * .12); cx.rotate(P.lean * .6);
    const w = m.bodyb[6] / PX, up = o.mode === 'order';
    const arms = [[-1, P.liftN], [1, P.liftF]].map(([sx, l]) => () => { cx.save(); cx.translate(sx * (w - 5), -58); cx.scale(sx, 1); limb(src, m, 'arm', 0, 0, up && sx > 0 ? 2.35 + sin(t * 9) * .2 : .22 + l * .02, up && sx > 0 ? .3 : .25, ARM, sx > 0 && hold ? hold : null); cx.restore(); });
    arms.forEach(a => a()); cx.save(); cx.translate(0, 16); part(src, m, 'bodyb', 1, own?.bodyb); cx.restore();
    cx.save(); cx.translate(3, -2); cx.rotate(P.tail - .35); part(src, m, 'tail'); cx.restore();
    cx.translate(0, -82 + P.hy); cx.rotate(P.head); part(src, m, 'back'); if (o.hat) hat(o.hat, true); cx.restore(); return;
  }
  const sit = o.mode === 'sit' ? (q > .4) : false, H = -P.hip;
  const tail = () => { cx.save(); cx.translate(-24, -4); cx.scale(-1, 1); cx.rotate(P.tail - .1); part(src, m, 'tail'); cx.restore(); };
  const legN = () => limb(src, m, 'leg', -11, H, P.ln1, -P.ln2, 1), legF = () => limb(dk, m, 'leg', 15, H, P.lf1, -P.lf2, 1);
  const upper = f => { cx.save(); cx.translate(0, H); cx.rotate(P.lean); cx.scale(1, P.sy); f(); cx.restore(); };
  const armN = () => limb(src, m, 'arm', NEAR[0], NEAR[1] + HIP, P.n1, P.n2, ARM, hold), high = P.n1 + P.n2 > 2.1 || o.tool;
  upper(() => { tail(); limb(dk, m, 'arm', FAR[0], FAR[1] + HIP, P.f1, P.f2, ARM); });
  legF(); if (!sit) legN();
  upper(() => { cx.save(); cx.translate(0, 16); part(src, m, 'body', 1, own?.body); cx.restore(); });
  if (sit) legN();
  upper(() => {
    if (!high) armN();
    cx.save(); cx.translate(5, -82 + P.hy); cx.rotate(P.head); part(src, m, face); if (o.hat) hat(o.hat); cx.restore();
    if (high) armN();
  });
  cx.restore();
}
