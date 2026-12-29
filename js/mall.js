// Dựng toà nhà: sàn, hai dãy tiệm liền vách, cửa cuốn, các tầng lan can kính phía trên, giếng trời.
// Tường chéo được vẽ như tường phẳng rồi nghiêng đi, nên mọi thứ khít nhau từng điểm ảnh.
import * as D from './data.js';
const { cx: CX, yb: YB, flat: FL, sx: SX, sy: SY, n: N, front: FR, fw: FW, h: SH } = D.MALL;
const LEN = SX * N, TIER = 292, OPEN = 252; // chiều dài một dãy, chiều cao một tầng phía trên, chiều cao cửa tiệm
export const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), [A, B] = [p(a), p(b)]; return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const box = (x, X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
const rnd = (x, X, Y, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
const poly = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
const grad = (x, y0, y1, ...cols) => { const g = x.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; };
function paw(x, X, Y, r, col) { x.fillStyle = col; x.beginPath(); x.ellipse(X, Y + r * .28, r * .5, r * .42, 0, 0, 7); x.fill(); for (const [a, b] of [[-.58, -.12], [-.22, -.48], [.22, -.48], [.58, -.12]]) { x.beginPath(); x.ellipse(X + a * r, Y + b * r, r * .17, r * .23, a * .5, 0, 7); x.fill(); } }

/** Đặt hệ toạ độ lên tường: X chạy dọc tường từ góc trong ra, Y âm là lên cao. */
const wall = (x, side, f) => { x.save(); x.transform(side, .5, 0, 1, CX + side * FL, YB); f(LEN); x.restore(); };
const mid = (x, f) => { x.save(); x.translate(CX - FL, YB); f(FL * 2); x.restore(); };
/** Chữ trên tường không bị lật ở dãy bên trái. (X, Y) tính theo hệ toạ độ tường. */
function words(x, side, X, Y, text, size, col, font = '800') { x.save(); x.translate(CX + side * (FL + X), YB + X * .5 + Y); x.transform(1, side * .5, 0, 1, 0, 0); x.font = `${font} ${size}px "Baloo 2"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(text, 0, 0); x.restore(); }

const TONE = { market: ['#FFF7EC', '#F6E3D6', '#EE9DB0', '#9CC7A4'], food: ['#FFF6E8', '#FBE0C6', '#F0A070', '#F3C76B'], fashion: ['#FFF5F8', '#F8DDE8', '#E58FB2', '#C7A6E6'], fun: ['#F8F5FF', '#E3DBFA', '#A58BE8', '#7CC9D8'] };

// ---------- mặt tiền một tiệm đang mở, gồm lớp sau (tường, sàn) và lớp trước (quầy, mái hiên, biển) ----------
const OX = 60, OY = 460, BW = 460, BH = 690, B = 1.5;
const DX = 112, DY = -56; // lòng tiệm lùi vào trong bao xa
const shops = new Map();
/** Trả về [lớp sau, lớp trước] hoặc null nếu hình chưa tải xong. */
export function shopArt(id, need) {
  if (shops.has(id)) return shops.get(id);
  const w = need('w_' + id), ct = need('c_' + id), isl = need('d_' + id), sg = need('g_' + id); if (!w || !ct || !isl || !sg) return null;
  const col = D.ROOMS[id].apron, soft = mix(col, '#FFFFFF', .38), pale = mix(col, '#FFFFFF', .7), deep = mix(col, '#4A2A2A', .3);
  const make = f => { const c = document.createElement('canvas'); c.width = BW * B; c.height = BH * B; const x = c.getContext('2d'); x.scale(B, B); x.translate(OX, OY); x.imageSmoothingQuality = 'high'; f(x); return c; };
  const skew = (x, f) => { x.save(); x.transform(1, .5, 0, 1, 0, 0); f(); x.restore(); };
  const back = make(x => {
    poly(x, [[8, 4], [SX - 8, SY - 4], [SX - 8, SY - 4 - OPEN], [8, 4 - OPEN]]); x.clip();
    x.save(); x.transform(SX / 420, SY / 420, -DX / 119, -DY / 119, DX, DY); x.drawImage(w, 0, 281, 420, 119, 0, 0, 420, 119); x.restore(); // sàn
    x.save(); x.transform(DX / 100, DY / 100, 0, 1, 0, 0); x.fillStyle = grad(x, -OPEN, 0, soft, pale); x.fillRect(0, -OPEN - 4, 101, OPEN + 4); box(x, 0, -58, 101, 58, mix(col, '#FFFFFF', .2)); box(x, 0, -62, 101, 6, '#FFF6E6'); x.restore(); // vách bên
    x.save(); x.transform(1, .5, 0, 1, DX, DY); x.drawImage(w, 34, 0, 352, 281, 0, -OPEN + 34, SX - DX + 4, OPEN - 34); x.restore(); // tường sau
    x.save(); x.transform(1, .5, 0, 1, 0, 0); x.fillStyle = grad(x, -OPEN, -90, 'rgba(255,226,150,.5)', 'rgba(255,226,150,0)'); x.fillRect(0, -OPEN, SX, OPEN); x.restore();
  });
  const front = make(x => {
    const cw = 178, ch = cw * ct.height / ct.width, ix = 66, iw = 98, ih = iw * isl.height / isl.width;
    x.fillStyle = 'rgba(90,50,60,.2)'; x.beginPath(); x.ellipse(ix + 6, ix * .5 + 4, iw * .52, 13, .3, 0, 7); x.fill();
    x.save(); x.transform(1, .5, 0, 1, 50, -25); poly(x, [[112, 0], [112 + cw, 0], [112 + cw - 14, 15], [98, 15]]); x.fillStyle = 'rgba(90,50,60,.22)'; x.fill(); x.drawImage(ct, 112, -ch + 2, cw, ch); x.restore();
    x.drawImage(isl, ix - iw / 2, ix * .5 + 10 - ih, iw, ih);
    skew(x, () => {
      // cột hai bên, dùng chung mép với tiệm bên cạnh
      for (const [a, b] of [[0, 1], [SX - 11, 0]]) { box(x, a, -OPEN - 4, 11, OPEN + 4, b ? mix(col, '#FFFFFF', .5) : soft); box(x, a, -26, 11, 26, '#FFF3E2'); }
      // mặt bảng hiệu
      x.fillStyle = grad(x, -SH, -OPEN, soft, col); x.fillRect(0, -SH, SX, SH - OPEN); box(x, 0, -SH, SX, 13, mix(col, '#FFFFFF', .66)); box(x, 0, -SH + 13, SX, 3, deep);
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.roundRect(14, -SH + 26, SX - 28, 92, 12); x.stroke();
      // mái hiên sọc
      const m = 9, s = SX / m; for (let i = 0; i < m; i++) {
        const c = i % 2 ? '#FFFBF3' : col, a = i * s, y0 = -OPEN - 22, y1 = -OPEN + 40; x.fillStyle = c; poly(x, [[a, y0], [a + s + .6, y0], [a + s - 21, y1], [a - 22, y1]]); x.fill(); x.beginPath(); x.ellipse(a - 21.5 + s / 2, y1, s / 2 + .3, 11, 0, 0, 3.1416); x.fill();
      }
      x.fillStyle = grad(x, -OPEN - 22, -OPEN + 52, 'rgba(255,255,255,.28)', 'rgba(120,60,60,.14)'); poly(x, [[0, -OPEN - 22], [SX, -OPEN - 22], [SX - 22, -OPEN + 48], [-22, -OPEN + 48]]); x.fill();
      const gw = 168, gh = gw * sg.height / sg.width; x.fillStyle = 'rgba(80,40,50,.25)'; x.beginPath(); x.roundRect(SX / 2 - gw / 2 - 3, -OPEN - 20 - gh + 14, gw, gh - 12, 18); x.fill(); x.drawImage(sg, SX / 2 - gw / 2, -OPEN - 26 - gh + 12, gw, gh);
    });
  });
  const r = [back, front]; if (shops.size >= 14) shops.delete(shops.keys().next().value); shops.set(id, r); return r; // giữ tối đa 14 tiệm cho nhẹ máy
}
/** Vẽ một lớp của tiệm vào đúng ô, dãy trái thì lật gương. */
export function putShop(x, q, layer) { x.save(); x.translate(q.x - q.side * SX / 2, q.y - SY / 2); x.scale(q.side, 1); x.drawImage(layer, -OX, -OY, BW, BH); x.restore(); }
/** Chỗ đứng trong lòng tiệm (dùng để vẽ người): u dọc theo tiệm 0..1, v sâu vào trong 0..1. */
export const spotIn = (q, u, v) => [q.x + q.side * ((u - .5) * SX + v * DX), q.y + (u - .5) * SY + v * DY];

// ---------- tiệm đóng cửa ----------
function closed(x, side, k) {
  const X = k * SX, a = X + 11, w = SX - 22;
  wall(x, side, () => {
    box(x, X, -SH, SX, SH, '#F6E9DC'); x.fillStyle = grad(x, -SH, -OPEN, '#FFF8EE', '#F1DFD0'); x.fillRect(X, -SH, SX, SH - OPEN); box(x, X, -SH, SX, 13, '#FFFDF8'); box(x, X, -SH + 13, SX, 3, '#D9BFAE');
    rnd(x, X + 66, -OPEN - 106, SX - 132, 76, 20, '#EAD5C6'); rnd(x, X + 72, -OPEN - 100, SX - 144, 64, 16, '#F9EFE4'); paw(x, X + SX / 2, -OPEN - 68, 26, '#E2C8B8');
    x.fillStyle = grad(x, -OPEN, 0, '#D8CBD3', '#EFE6EA', '#DDD0D8'); x.fillRect(a, -OPEN, w, OPEN); // cửa cuốn
    for (let y = -OPEN + 26; y < -8; y += 13) { box(x, a, y, w, 2.4, 'rgba(120,90,110,.28)'); box(x, a, y + 2.4, w, 2.4, 'rgba(255,255,255,.7)'); }
    rnd(x, X + 3, -OPEN - 12, SX - 6, 30, 8, '#C9B7C3'); box(x, X + 6, -OPEN - 9, SX - 12, 5, 'rgba(255,255,255,.5)');
    box(x, a, -12, w, 12, '#B9A5B3'); rnd(x, X + SX / 2 - 22, -22, 44, 8, 4, '#A08B9A');
    for (const p of [X, X + SX - 11]) { box(x, p, -OPEN - 2, 11, OPEN + 2, '#FFF3E4'); box(x, p + 8, -OPEN, 3, OPEN, 'rgba(150,110,100,.18)'); }
    rnd(x, X + 42, -186, SX - 84, 104, 14, 'rgba(110,70,90,.2)'); rnd(x, X + 40, -192, SX - 80, 104, 14, '#F08FA6'); rnd(x, X + 46, -186, SX - 92, 92, 10, '#FFF4F1');
    paw(x, X + 78, -140, 23, '#F3A9BA'); paw(x, X + SX - 78, -140, 23, '#F3A9BA');
  });
  words(x, side, X + SX / 2, -152, 'SẮP KHAI', 25, '#C74C6C'); words(x, side, X + SX / 2, -122, 'TRƯƠNG', 25, '#C74C6C');
}

// ---------- các tầng nhìn thấy phía trên ----------
/** units: danh sách tiệm của tầng đó theo từng ô trên đoạn tường này, lit: tầng đã mở. */
function tier(x, L, h, units, lit, img, tone) {
  box(x, 0, -h - TIER, L, TIER, lit ? '#FFE6BF' : '#FBE7D3');
  units.forEach((id, k) => { // mặt tiền thu nhỏ phía sau lan can
    const X = k * SX + 9, w = Math.min(SX, L) - 18, y = -h - 262, c = id ? D.ROOMS[id].apron : '#D9C9C6';
    if (!lit) { box(x, X, y, w, 216, '#FFF1E2'); rnd(x, X + 16, y + 40, w - 32, 176, 8, '#EAD9DC'); for (let i = 0; i < 12; i++) box(x, X + 16, y + 52 + i * 14, w - 32, 2.4, 'rgba(255,255,255,.75)'); paw(x, X + w / 2, y + 22, 15, '#EFC9B8'); return; }
    box(x, X, y, w, 216, id ? mix(c, '#FFFFFF', .25) : '#EFE0D8'); box(x, X + 14, y + 74, w - 28, 142, id ? '#FFF1C9' : '#DCCFD6');
    if (id) { x.fillStyle = grad(x, y + 74, y + 216, '#FFE08A', '#FFF5DC'); x.fillRect(X + 14, y + 74, w - 28, 142); const im = img['w_' + id]; if (im) { x.globalAlpha = .8; x.drawImage(im, 0, 40, 420, 230, X + 14, y + 74, w - 28, 142); x.globalAlpha = 1; } const g = img['g_' + id]; if (g) x.drawImage(g, X + w / 2 - 54, y + 4, 108, 108 * g.height / g.width); }
    else { for (let i = 0; i < 10; i++) box(x, X + 14, y + 82 + i * 13, w - 28, 2.4, 'rgba(255,255,255,.75)'); paw(x, X + w / 2, y + 38, 20, '#DCC4B8'); }
  });
  x.fillStyle = grad(x, -h - TIER, -h - TIER + 90, lit ? 'rgba(150,90,60,.34)' : 'rgba(190,130,110,.3)', 'rgba(150,90,60,0)'); x.fillRect(0, -h - TIER, L, 90);
  for (let X = 40; X < L; X += 80) { x.fillStyle = 'rgba(255,246,205,.4)'; x.beginPath(); x.ellipse(X, -h - TIER + 9, 24, 13, 0, 0, 7); x.fill(); x.fillStyle = '#FFFDF0'; x.beginPath(); x.ellipse(X, -h - TIER + 5, 10, 4.5, 0, 0, 7); x.fill(); }
  // sàn tầng: dải trắng cong nhẹ có đường đèn
  x.fillStyle = grad(x, -h - 50, -h + 4, '#FFFFFF', '#F8EDE4', '#E9D6CA'); x.fillRect(0, -h - 50, L, 54); box(x, 0, -h - 34, L, 9, lit ? tone[2] : '#CDBFC0'); box(x, 0, -h - 31, L, 2.6, 'rgba(255,255,255,.75)');
  for (let X = 0; X < L; X += 40) box(x, X, -h - 20, 1.6, 20, 'rgba(170,130,120,.22)');
  // lan can kính
  x.fillStyle = grad(x, -h - 138, -h - 50, 'rgba(206,238,244,.62)', 'rgba(232,248,250,.42)'); x.fillRect(0, -h - 138, L, 88);
  for (let X = 0; X < L; X += 80) { x.fillStyle = 'rgba(255,255,255,.36)'; poly(x, [[X + 18, -h - 136], [X + 34, -h - 136], [X + 16, -h - 52], [X + 2, -h - 52]]); x.fill(); box(x, X - 1.5, -h - 138, 4, 88, 'rgba(255,255,255,.95)'); }
  box(x, 0, -h - 146, L, 10, '#E8B98C'); box(x, 0, -h - 146, L, 3.4, '#FBE3C4');
}
function cornice(x, L, h, tone) { x.fillStyle = grad(x, -h - 66, -h, '#FFFDF8', '#F3E2D4'); x.fillRect(0, -h - 66, L, 68); box(x, 0, -h - 78, L, 18, tone[2]); box(x, 0, -h - 78, L, 5, mix(tone[2], '#FFFFFF', .5)); for (let X = 40; X < L; X += 80) paw(x, X, -h - 30, 13, mix(tone[2], '#FFFFFF', .55)); }

// ---------- sàn ----------
const FLOOR = [[CX - FL, YB], [CX + FL, YB], [CX + FL + LEN, YB + SY * N], [CX + FW, YB + FR], [CX - FW, YB + FR], [CX - FL - LEN, YB + SY * N]];
const VOID = [[-110, 420], [110, 420], [560, 640], [560, 700], [110, 925], [-110, 925], [-560, 700], [-560, 640]].map(([x, y]) => [CX + x, YB + y]);
function tiles(x, s, a, b, line) { x.save(); x.transform(1, .5, -1, .5, CX, YB); for (let i = Math.floor(-2000 / s); i < 3200 / s; i++) for (let j = Math.floor(-2000 / s); j < 3200 / s; j++) { const X = i * s, Y = j * s; if (X - Y < -2000 || X - Y > 2000 || X + Y < -200 || X + Y > 3900) continue; x.fillStyle = (i + j) & 1 ? a : b; x.fillRect(X, Y, s + .7, s + .7); } x.strokeStyle = line; x.lineWidth = 1.6; x.beginPath(); for (let i = -30; i < 44; i++) { x.moveTo(i * s, -2400); x.lineTo(i * s, 3700); x.moveTo(-2400, i * s); x.lineTo(3700, i * s); } x.stroke(); x.restore(); }

/** Vẽ toàn bộ phần tĩnh của tầng fl. floors: trạng thái các tầng, để tầng trên hiện đúng tiệm đang có. */
export function buildFloor(c, k, fl, floors, img) {
  const f = floors[fl], tone = TONE[f.theme] || TONE.market, { w, h } = D.WORLD, x = c.getContext('2d'); c.width = w * k; c.height = h * k; x.setTransform(k, 0, 0, k, 0, 0); x.imageSmoothingQuality = 'high';
  // bên ngoài: trời, rồi sân lát đá (tầng trệt) hoặc mây (tầng trên)
  x.fillStyle = grad(x, 0, YB + 700, '#A9DDF2', '#DDF1F2', '#FFF1E2'); x.fillRect(0, 0, w, h);
  const cloud = (X, Y, r, a = .75) => { x.fillStyle = `rgba(255,255,255,${a})`; for (const [p, q, z] of [[0, 0, 1], [-.95, .22, .7], [.95, .2, .75], [-1.7, .42, .45], [1.75, .42, .45]]) { x.beginPath(); x.ellipse(X + p * r, Y + q * r, r * z, r * z * .72, 0, 0, 7); x.fill(); } };
  for (const [X, Y, r] of [[260, 330, 90], [820, 150, 70], [3480, 300, 95], [2960, 130, 66], [120, 900, 70], [3700, 860, 74]]) cloud(X, Y, r);
  if (fl) { x.fillStyle = grad(x, YB + 700, h, '#FFF1E2', '#CFEBF2', '#B9E2F0'); x.fillRect(0, YB + 700, w, h); for (const [X, Y, r] of [[420, 2350, 120], [980, 2760, 150], [2750, 2740, 150], [3380, 2380, 130], [1900, 2850, 130]]) cloud(X, Y, r, .8); }
  else {
    x.save(); poly(x, [[0, YB + 740], [w, YB + 740], [w, h], [0, h]]); x.clip(); tiles(x, 62, '#E3D3CB', '#D9C7C1', 'rgba(255,255,255,.45)'); x.restore();
    x.fillStyle = grad(x, YB + 700, YB + 900, '#FFF1E2', 'rgba(255,241,226,0)'); x.fillRect(0, YB + 690, w, 210);
  }
  // sàn sảnh bóng
  x.save(); poly(x, FLOOR); x.clip(); tiles(x, 80, tone[0], tone[1], 'rgba(255,255,255,.8)');
  for (const s of [-1, 1]) wall(x, s, L => { x.fillStyle = grad(x, 0, 330, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)'); x.fillRect(0, 0, L, 330); for (let i = 0; i < N * 2; i++) { x.fillStyle = grad(x, 0, 420, 'rgba(255,214,190,.34)', 'rgba(255,214,190,0)'); x.fillRect(i * SX / 2 + 34, 0, 92, 420); } x.fillStyle = grad(x, 0, 26, 'rgba(120,70,70,.3)', 'rgba(120,70,70,0)'); x.fillRect(0, 0, L, 26); });
  mid(x, L => { x.fillStyle = grad(x, 0, 330, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)'); x.fillRect(0, 0, L, 330); });
  for (const [a, b, r] of [[-900, 720, 210], [900, 720, 210], [0, 1230, 260]]) { x.save(); x.translate(CX + a, YB + b); x.scale(1, .45); const g = x.createRadialGradient(0, 0, 10, 0, 0, r * 1.6); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-r * 2, -r * 2, r * 4, r * 4); x.restore(); }
  if (!fl) { x.save(); x.translate(CX, YB + 730); x.scale(1, .5); for (const [r, c2, lw] of [[400, tone[2], 16], [368, '#FFFFFF', 8], [345, tone[3], 26]]) { x.strokeStyle = c2; x.globalAlpha = .55; x.lineWidth = lw; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.globalAlpha = 1; x.restore(); }
  x.restore();
  if (fl) atrium(x, tone, img);
  // tường: tiệm, rồi các tầng trên
  const ups = Math.min(2, Math.max(1, D.FLOORS.length - 1 - fl)), idOf = (F, side, i) => F?.units[i * 2 + (side > 0 ? 1 : 0)]?.id || null;
  mid(x, L => { x.fillStyle = grad(x, -SH, 0, '#FFF9F0', '#F5E4D6'); x.fillRect(0, -SH, L, SH); box(x, 0, -SH, L, 13, '#FFFDF8'); for (const X of [0, L - 40]) { box(x, X, -SH + 16, 40, SH - 16, mix(tone[3], '#FFFFFF', .25)); box(x, X + 6, -SH + 16, 6, SH - 16, 'rgba(255,255,255,.4)'); } box(x, 0, -22, L, 22, '#E9D2C2'); });
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) closed(x, s, i);
  for (let t = 0; t < ups; t++) { const F = floors[fl + 1 + t], lit = F?.state === 'open', y = SH + t * TIER; mid(x, L => tier(x, L, y, [null], lit, img, tone)); for (const s of [-1, 1]) wall(x, s, L => tier(x, L, y, Array.from({ length: N }, (_, i) => idOf(F, s, i)), lit, img, tone)); }
  const top = SH + ups * TIER; mid(x, L => cornice(x, L, top, tone)); for (const s of [-1, 1]) wall(x, s, L => cornice(x, L, top, tone));
  for (const s of [-1, 1]) { const X = CX + s * (FL + LEN), Y = YB + SY * N; x.fillStyle = grad(x, Y - top, Y, '#FFF6EA', '#EBD3C3'); x.fillRect(s > 0 ? X : X - 24, Y - top - 78, 24, top + 90); } // cột cuối dãy
}
/** Giếng trời ở tầng trên: nhìn xuống sảnh trệt, có lan can kính bao quanh. */
function atrium(x, tone, img) {
  x.save(); poly(x, VOID); x.clip(); x.save(); x.translate(CX, YB + 60); x.scale(.55, .55); x.translate(-CX, -YB); tiles(x, 80, '#FFF3E8', '#F1DCD0', 'rgba(255,255,255,.7)'); x.restore();
  const F = img.luckyfount, B2 = img.blossom; if (F) x.drawImage(F, CX - 150, YB + 560, 300, 300 * F.height / F.width); if (B2) for (const [a, b] of [[-290, 560], [290, 560], [-230, 690], [230, 690]]) x.drawImage(B2, CX + a - 32, YB + b, 64, 64 * B2.height / B2.width);
  x.fillStyle = 'rgba(120,96,170,.24)'; x.fillRect(CX - 700, YB + 300, 1400, 800); x.restore();
  const rail = (a, b, inner) => { const [ax, ay] = a, [bx, by] = b; if (inner) { poly(x, [a, b, [bx, by + 34], [ax, ay + 34]]); x.fillStyle = '#F6E6DA'; x.fill(); poly(x, [[ax, ay + 12], [bx, by + 12], [bx, by + 20], [ax, ay + 20]]); x.fillStyle = tone[2]; x.fill(); }
    poly(x, [[ax, ay], [bx, by], [bx, by - 66], [ax, ay - 66]]); x.fillStyle = 'rgba(214,240,246,.5)'; x.fill(); const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 78)); for (let i = 0; i <= n; i++) { const X = ax + (bx - ax) * i / n, Y = ay + (by - ay) * i / n; box(x, X - 2, Y - 66, 4, 68, '#FFFFFF'); }
    x.strokeStyle = '#E8B98C'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(ax, ay - 66); x.lineTo(bx, by - 66); x.stroke(); x.strokeStyle = '#FBE3C4'; x.lineWidth = 3; x.stroke(); };
  const n = VOID.length, e = VOID.map((p, i) => [p, VOID[(i + 1) % n]]); [7, 6, 0, 1, 2].forEach(i => rail(...e[i], i !== 6 && i !== 2)); [5, 3, 4].forEach(i => rail(...e[i]));
}
/** Tường thấp phía trước sảnh, vẽ đè lên người đứng sau nó. */
export function parapet(x, fl) {
  for (const s of [-1, 1]) {
    const [ax, ay] = [CX + s * (FL + LEN + 24), YB + SY * N - 6], [bx, by] = [CX + s * FW, YB + FR]; x.fillStyle = '#EBD2C2'; poly(x, [[ax, ay], [bx, by], [bx, by + 30], [ax, ay + 30]]); x.fill();
    x.fillStyle = fl ? 'rgba(214,240,246,.6)' : '#FFF6EA'; poly(x, [[ax, ay], [bx, by], [bx, by - 44], [ax, ay - 44]]); x.fill(); x.strokeStyle = '#EE9DB0'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.moveTo(ax, ay - 44); x.lineTo(bx, by - 44); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.stroke();
  }
  if (fl) { x.fillStyle = 'rgba(214,240,246,.6)'; x.fillRect(CX - FW, YB + FR - 44, FW * 2, 44); x.fillStyle = '#EBD2C2'; x.fillRect(CX - FW, YB + FR, FW * 2, 30); x.fillStyle = '#EE9DB0'; x.fillRect(CX - FW, YB + FR - 50, FW * 2, 11); }
}
// vật ngoài mép trước: vẽ sau cùng vì ở gần người xem nhất
export const FRONT = fl => fl ? [] : [['aoen', 0, 1530, 660, 1], ...[-1, 1].flatMap(s => [['planter', s * 1010, 1235, 200, -s], ['planter', s * 1340, 1070, 190, -s], ['cherry', s * 1690, 1290, 400, s], ['cherry', s * 1200, 1560, 440, -s], ['cherry', s * 660, 1790, 470, s]])].map(([k, x, y, w, d]) => ({ k, x: CX + x, y: YB + y, w, flip: d < 0 }));
