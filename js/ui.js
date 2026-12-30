// Toàn bộ bảng, nút và chữ. Trạng thái lấy từ sim.js, mỗi lần đổi thì vẽ lại chuỗi HTML.
import * as D from './data.js';
import * as M from './sim.js';
import * as W from './world.js';
import * as H from './shift.js';
import { play, setSound } from './sound.js';
const { S, fmt, clamp } = M;
const $ = q => document.querySelector(q);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pic = n => `assets/img/${n}.webp`;
const front = id => pic('g_' + id);
const C = '<span class="coin"></span>';
const T = i => `T${i + 1}`;
const left = sec => { const s = Math.ceil(sec); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

let view = null, arg = {}, busy = false, down = false, toastT, big = false, drag = null, paused = false;
export const isOpen = () => !!view;
/** Thế giới đứng yên khi tạm dừng hoặc khi đang mở bảng, nên không ai bị phạt vì đọc chậm. */
export const holding = () => paused || !!view;
const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-a="${act}" ${data}>${label}</button>`;
const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(v, 0, 100).toFixed(1)}%"></i></div>`;
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>', BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Bảng kéo từ dưới lên. Góc trái là Đóng, hoặc Quay lại khi đang ở bước con; nút chính nằm ở chân bảng, gần ngón cái. */
const sheet = (title, body, { num, foot, back, shut = true } = {}) => `<button class="veil" ${shut ? 'data-a="close"' : ''} aria-label="Đóng bảng" tabindex="-1"></button><section class="sheet ${big ? 'big' : ''}" role="dialog" aria-modal="true" aria-label="${title.replace(/<[^>]*>/g, ' ')}" tabindex="-1"><div class="head">${`<button class="grab" data-a="grab" aria-label="Kéo cao hoặc thu gọn bảng"></button>`}${back ? `<button class="x back" data-a="back" aria-label="Quay lại">${BACK}</button>` : shut ? `<button class="x" data-a="close" aria-label="Đóng">${X}</button>` : '<span></span>'}<h2>${title}</h2><span class="r">${num ? `<span class="tnum">${num}</span>` : ''}</span></div><div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</section>`;
/** Hộp hỏi lại, chỉ dùng cho việc không làm lại được. */
const ask = (title, text, label, act) => `<div class="askbox"><section role="alertdialog" aria-modal="true" aria-label="${title}" tabindex="-1"><h2>${title}</h2><p>${text}</p><div class="two">${btn('unask', 'Huỷ', 'w')}${btn(act, label, 'r')}</div></section></div>`;
const cost = n => `${C} ${fmt(n)}`, can = n => S.s.money >= n ? '' : 'no';

export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), Math.max(4000, msg.length * 90)); }
// bảng nhiều nội dung mở cao ngay, bảng ngắn mở nửa màn để vẫn thấy mall
const TALL = ['shop', 'build', 'open', 'shops', 'book', 'branch'];
let lastFocus = null;
export function open(v, a = {}) { if (!view) lastFocus = document.activeElement?.closest?.('#hud [data-a]')?.dataset.a; if (v !== view) big = TALL.includes(v); view = v; arg = a; $('#hud').inert = true; put(true); hud(true); }
export function close(slid) {
  if (!view) return; const p = $('#panel'), sh = p.querySelector('.sheet');
  if (sh && slid !== true && !W.opt.calm) { sh.classList.add('bye'); sh.inert = true; $('#app').append(sh); setTimeout(() => sh.remove(), 190); }
  view = null; arg = {}; drag = null; p.innerHTML = ''; p.dataset.v = ''; lastHtml = ''; $('#hud').inert = false; hud(true); if (lastFocus) $(`#hud [data-a="${lastFocus}"]`)?.focus({ preventScroll: true });
}
let lastHtml = '', lastHud = '';
const same = e => e && [...e.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-off').map(a => `[${a.name}="${a.value}"]`).join('');
function put(force) {
  if (!view || drag) return; if (down && !force) return;
  const h = VIEWS[view](); if (h === lastHtml) return; lastHtml = h;
  const p = $('#panel'), old = p.querySelector('.body')?.scrollTop || 0, was = p.dataset.v, f = same(document.activeElement?.closest?.('#panel [data-a]'));
  p.innerHTML = h; p.dataset.v = view; const b = p.querySelector('.body'), sh = p.querySelector('.sheet'); if (b && was === view) b.scrollTop = old; if (was) sh.style.animation = 'none';
  p.querySelectorAll('input[data-on]').forEach(i => { i.checked = SWITCH[i.dataset.on](); });
  const box = p.querySelector('.askbox section'); if (box) { sh.inert = true; box.querySelector('.btn').focus({ preventScroll: true }); } else ((f && p.querySelector(f)) || sh).focus({ preventScroll: true });
  p.querySelector('.grab').hidden = !big && b.scrollHeight <= b.clientHeight + 2 && !p.querySelector('[data-a=close].veil');
}
export function refresh() { hud(); put(); }

// ---------- kéo bảng bằng ngón tay ----------
function grabStart(y, t) { const sh = t.closest?.('.sheet'); if (!sh || !view || sh.classList.contains('bye')) return; drag = null; pend = { sh, y, y0: y, t0: performance.now(), top: !!t.closest('.head'), body: sh.querySelector('.body'), h: sh.offsetHeight }; }
let pend = null;
function grabMove(y) {
  const g = pend; if (!g) return false; const dy = y - g.y0;
  if (!drag) { if (Math.abs(dy) < 6) return false; if (!g.top && !(dy > 0 && g.body.scrollTop <= 0)) { pend = null; return false; } drag = g; g.sh.style.transition = 'none'; g.sh.style.animation = 'none'; }
  const shut = !!$('#panel .veil[data-a]'), max = $('#app').offsetHeight - 24, d = shut ? dy : dy * .25; g.y = y;
  if (dy < 0) { const more = !big && g.body.scrollHeight > g.body.clientHeight + 2; g.sh.style.transform = ''; g.sh.style.maxHeight = 'none'; g.sh.style.height = Math.min(max, g.h - (more ? dy : dy * .12)) + 'px'; } else { g.sh.style.height = g.sh.style.maxHeight = ''; g.sh.style.transform = `translateY(${d}px)`; }
  return true;
}
function grabEnd() {
  const g = drag; pend = null; if (!g) return; const dy = g.y - g.y0, v = dy / Math.max(1, performance.now() - g.t0), shut = !!$('#panel .veil[data-a]'), sh = g.sh, more = g.body.scrollHeight > g.body.clientHeight + 2; sh.style.transition = '';
  if (shut && (dy > Math.min(150, g.h * .3) || (dy > 30 && v > .6))) { sh.style.transform = 'translateY(105%)'; play('tap'); setTimeout(() => close(true), W.opt.calm ? 0 : 190); return; }
  if (dy < -40 && more) big = true;
  sh.classList.toggle('big', big); sh.style.transform = sh.style.height = sh.style.maxHeight = ''; drag = null; lastHtml = '';
}

// ---------- màn chính ----------
const COACH = ['Chạm vào một tiệm để đứng quầy bán hàng.', 'Có xu rồi! Chạm tiệm đang đóng cửa để khai trương.', 'Đủ sao rồi! Bấm Xây tầng để mở tầng 2.'];
const AT = ['shop', 'empty', 'build']; // mỗi lời nhắc chỉ vào đúng một chỗ
export function coachDone(i) { if (S.s && S.s.coach === i) { S.s.coach++; hud(true); } }
/** Lời nhắc chỉ hiện khi việc đó làm được ngay. */
const coachNow = (s, f) => s.floor === 0 && f.state === 'open' && (s.coach === 0 || (s.coach === 1 && f.units.includes(null) && s.money >= Math.min(...Object.values(D.SHOP).filter(d => !f.units.some(u => u?.id === d.id)).map(d => M.shopCost(0, d.id)))) || (s.coach === 2 && s.floors[1].state === 'none' && !M.floorLock(1)));
function hud(force) {
  const s = S.s, el = $('#hud'); if (!s || el.hidden || S.shift || (down && !force)) return;
  if (S.room) { W.point(null); return roomHud(s, el); }
  const f = s.floors[s.floor], coach = coachNow(s, f), at = coach && AT[s.coach]; W.point(coach && !view ? at : null);
  const tab = (a, i, t, n = '') => `<button data-a="${a}" class="${view === a || (a === 'build' && view === 'floors') ? 'on' : ''} ${at === a ? 'hint' : ''}"><img src="${pic(i)}" alt="">${n}<span class="tag">${t}</span></button>`;
  const h = `<div class="top"><button class="me" data-a="settings" aria-label="Cài đặt"><i style="background-image:url(${pic('mgr' + s.mgr)})"></i>${COG}</button>
  <div class="pill">${C}${fmt(s.money)}</div></div>
  ${goalCard(s)}
  ${coach ? `<div class="coach"><span>${COACH[s.coach]}</span><button data-a="coach">Bỏ qua</button></div>` : ''}
  ${f.state === 'none' ? lot(s.floor) : f.state === 'build' ? progress(s.floor, f) : ''}
  <nav class="menu">${tab('build', 'i_build', 'Xây tầng')}${tab('shops', 'i_shop', 'Xếp tiệm')}${tab('book', 'cat0', 'Sổ mèo')}${tab('lift', 'i_lift', 'Thang máy', `<em>${T(s.floor)}</em>`)}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
function lot(i) { const w = M.floorLock(i); return `<div class="card"><h2>Tầng ${i + 1} đang bỏ trống</h2>${w ? `<p class="mut">${w}</p>${btn('build', 'Xem cần mấy sao')}` : btn('buildAt', `Xây tầng ${i + 1}`, '', `data-i="${i}"`)}</div>`; }
function progress(i, f) { const p = 100 * (1 - f.left / f.total); return `<div class="card"><h2>Đang xây tầng ${i + 1}</h2>${bar(p)}<div class="line mut"><span>${Math.round(p)}% hoàn thành</span><span>${left(f.left)}</span></div></div>`; }
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6v12M15.5 6v12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
/** Tiệm này đang hợp ai, hoặc nên đặt cạnh ai. */
function pairNote(fl, i) {
  const units = S.s.floors[fl].units, u = units[i], mates = M.partners(fl, i), extra = Math.round(M.pairBonus() * 100);
  const text = mates.length ? `<b class="t">♥ Đang hợp với ${mates.map(k => D.SHOP[units[k].id].name).join(' và ')}</b>Bán đắt hơn ${extra * mates.length}%.` : `<b class="t">♥ Hợp với ${D.likes(u.id).map(x => D.SHOP[x].name).join(', ')}</b>Đặt sát nhau thì bán đắt hơn ${extra}%.`;
  return `<div class="chip b"><span class="m">${text}</span>${btn('arrange', 'Xếp tiệm', 's w', `data-i="${i}"`)}</div>`;
}
const starRow = (n, of = 3) => `<span class="stars3" role="img" aria-label="${n} trên ${of} sao">${'★'.repeat(n)}${'☆'.repeat(of - n)}</span>`;
/** Mục tiêu kế tiếp của cả mall, dùng cho thẻ trên đầu và bảng Xây tầng. */
function goalOf(s) {
  const i = s.floors.findIndex(f => f.state === 'none');
  if (i < 0) { const n = M.totalStars(); return n >= D.STARS_BRANCH ? { v: n, goal: D.STARS_BRANCH, text: 'Mở chi nhánh mới được rồi!' } : { v: n, goal: D.STARS_BRANCH, text: `Đủ ${D.STARS_BRANCH} sao thì mở chi nhánh` }; }
  const n = M.floorStars(i - 1); return n >= D.STARS_NEXT ? { v: n, goal: D.STARS_NEXT, text: `Xây được tầng ${i + 1} rồi!` } : { v: n, goal: D.STARS_NEXT, text: `Lấy sao ở tầng ${i} để xây tầng ${i + 1}` };
}
function goalCard(s) {
  const g = goalOf(s);
  return `<button class="goal" data-a="build"><span class="tnum sao">★</span><span class="m"><b class="stars3">${g.v}/${g.goal} sao</b><small>${g.text}</small></span><span aria-hidden="true">›</span></button>`;
}
const COG = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#C9B8A8">' + [0, 45, 90, 135].map(a => `<rect x="16" y="4" width="8" height="32" rx="3" transform="rotate(${a} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="11.5"/></g><circle cx="20" cy="20" r="5" fill="#FBF8F0"/></svg>';
const DOOR = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M8 5h13a2 2 0 012 2v20a2 2 0 01-2 2H8z" fill="#D7ECF6" stroke="#488EB1" stroke-width="2.6"/><path d="M31 17H17m6-6l-6 6 6 6" fill="none" stroke="#E8475A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Trong tiệm: thẻ mời vào ca, nâng cấp và tuyển người. */
function roomHud(s, el) {
  const i = S.room.unit, u = s.floors[s.floor].units[i]; if (!u) return; const d = D.SHOP[u.id], L = M.shiftInfo(u, s.floor), cheap = D.UPGRADES.some(g => u.up[g.id] < D.UP_MAX && s.money >= M.upCost(u, g.id, s.floor));
  const h = `<div class="top"><button class="me out" data-a="out" aria-label="Ra sảnh">${DOOR}</button>
  <div class="pill name"><span>${d.name}</span><div>${starRow(u.stars)}</div></div>
  <div class="pill">${C}${fmt(s.money)}</div></div>
  <section class="ready"><div class="line"><b class="t">${L.name} · ${L.kind.name}</b>${L.x2 ? '<em>Đông khách ×2 xu</em>' : ''}</div>
  <p>${L.kind.how}</p>
  <div class="aim"><span>👥 ${L.goal} khách</span><span>⏱ ${L.time} giây</span><span>${u.stars < D.SHOP_STARS ? 'Thắng được <i>★</i>' : `${L.bonus ? `Xu thêm ${L.bonus}%` : `Kỷ lục ${fmt(u.best)} xu`}`}</span></div>
  <div class="two">${btn('upgrades', `Nâng cấp${cheap ? ' <i class="dot2"></i>' : ''}`, 'w', `data-i="${i}"`)}${btn('begin', 'Vào ca', s.stats.shifts ? '' : 'hint')}</div></section>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}

// ---------- đứng ca ----------
let bits = null, shown = {};
const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
function begin() {
  if (!S.room || S.shift) return; const r = M.startShift(S.s.floor, S.room.unit); if (!r.ok) return; const sh = r.shift; close(true); S.fx = []; play('good'); W.home(); paused = false; shown = {};
  const el = $('#hud'); lastHud = ''; W.point(null);
  el.innerHTML = `<div class="shtop"><button class="gear" data-a="pause" aria-label="Tạm dừng">${PAUSE}</button><div class="clock" role="timer"><b></b></div><div class="aimbar"><span></span><div class="bar g"><i></i></div></div><div class="pill coins">${C}<b></b></div></div>
  <div class="combo" aria-live="off"></div>
  <div class="tray ${sh.kind}">${sh.kind === 'food' ? `<div class="pots">${sh.pots.map((p, i) => `<button class="pot" data-pot="${i}" aria-label="Nồi ${i + 1}"><i></i><span></span><kbd>${'QWE'[i]}</kbd></button>`).join('')}</div>` : ''}
  <div class="goods">${sh.items.map((k, i) => `<button class="good" data-k="${k}" aria-label="Món ${i + 1}">${k}<kbd>${i + 1}</kbd></button>`).join('')}</div>
  ${sh.papers.length ? `<div class="papers">${sh.papers.map(([id, col, name], i) => `<button class="paper" data-paper="${id}" style="--c:${col}" aria-label="Giấy ${name.toLowerCase()}"><kbd>${'QWER'[i]}</kbd></button>`).join('')}</div>` : ''}</div>
  <div class="stopbox" hidden><section class="card stop"><h2>Đang tạm dừng</h2><div class="two">${btn('quit', 'Bỏ ca', 'w')}${btn('pause', 'Chơi tiếp')}</div></section></div>`;
  bits = { clock: el.querySelector('.clock'), sec: el.querySelector('.clock b'), aim: el.querySelector('.aimbar span'), bar: el.querySelector('.aimbar i'), coins: el.querySelector('.coins b'), combo: el.querySelector('.combo'), pots: [...el.querySelectorAll('.pot')], goods: [...el.querySelectorAll('.good')], papers: [...el.querySelectorAll('.paper')], stop: el.querySelector('.stopbox'), tray: el.querySelector('.tray') };
}
/** Chạy mỗi khung hình khi đang đứng ca: chỉ sửa đúng chỗ thay đổi để nút không bị vẽ lại dưới ngón tay. */
export function shiftFrame() {
  const sh = S.shift; if (!sh || !bits) return; const b = bits;
  for (const e of sh.ev.splice(0)) {
    if (e.t === 'ok') { play('serve', sh.combo); W.popSeat(e.seat, `+${fmt(e.n)}`); }
    else if (e.t === 'done') { play('served', sh.combo); W.popSeat(e.seat, `${e.vip ? '♥ ' : ''}+${fmt(e.n)}`); }
    else if (e.t === 'wrong') { play('bad'); shake(b.tray); }
    else if (e.t === 'lost') { play('lost'); W.popSeat(e.seat, 'Lâu quá!', 'sad'); }
    else if (e.t === 'burn') { play('lost'); }
    else if (e.t === 'goal') { play('good'); flash('Đủ khách, thắng rồi! Bán thêm lấy xu'); }
    else if (e.t === 'gold') { play('good'); flash('Giờ vàng: xu nhân đôi!'); }
    else if (e.t === 'full') { play('bad'); shake(sh.kind === 'food' ? b.tray.querySelector('.pots') : b.tray.querySelector('.goods')); }
    else play(e.t);
  }
  set('sec', Math.ceil(sh.t), v => { b.sec.textContent = v; b.clock.classList.toggle('gold', H.gold(sh)); }); b.clock.style.setProperty('--p', (sh.t / sh.dur * 100).toFixed(1) + '%');
  set('aim', sh.served, v => { b.aim.textContent = `${v}/${sh.goal} khách`; b.bar.style.width = clamp(v / sh.goal * 100, 0, 100) + '%'; });
  set('coins', sh.coins, v => { b.coins.textContent = fmt(v); });
  set('combo', sh.combo, v => { if (v > 1) { b.combo.textContent = `Liền tay ×${v}`; b.combo.className = 'combo on'; void b.combo.offsetWidth; b.combo.classList.add('pop'); } else b.combo.className = 'combo'; });
  set('sel', sh.sel, v => { b.goods.forEach(g => g.classList.toggle('sel', g.dataset.k === v)); b.papers.forEach(g => g.classList.toggle('wait', v === null)); });
  b.pots.forEach((el, i) => { const p = sh.pots[i], st = !p ? 'empty' : p.t < D.COOK ? 'cook' : H.cooked(p) ? (p.t > D.COOK + D.BURN - 2 ? 'done hot' : 'done') : 'burnt'; set('pot' + i, st + (p?.k || ''), () => { el.className = 'pot ' + st; el.querySelector('span').textContent = p ? (st === 'burnt' ? '💨' : p.k) : ''; }); if (p) el.style.setProperty('--p', clamp(p.t / D.COOK * 100, 0, 100).toFixed(0) + '%'); });
  if (sh.easy) guide(sh, b);
  set('stop', paused, v => { b.stop.hidden = !v; b.tray.inert = v; });
  if (sh.over && !busy) finish();
}
/** Ca đầu tiên: mũi tên chỉ đúng nút cần chạm cho tới khi đưa được bốn món. */
function guide(sh, b) { const k = sh.given < 4 ? H.hint(sh) : null; set('guide', k, v => b.goods.forEach(g => g.classList.toggle('hint', g.dataset.k === v))); }
function shake(el) { if (!el || W.opt.calm) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function flash(text) { const t = document.createElement('div'); t.className = 'flash'; t.textContent = text; $('#hud').append(t); setTimeout(() => t.remove(), 1700); }
function finish() { const r = M.endShift(); bits = null; if (!r) return; if (S.s.coach === 0) S.s.coach = 1; W.home(); play(r.win ? 'good' : 'lost'); lastHud = ''; open('result', { r }); }
/** Chạm khay phải ăn ngay khi đặt ngón tay, không chờ nhấc lên. */
function press(t) {
  const sh = S.shift, b = t?.closest?.('[data-k],[data-pot],[data-paper]'); if (!sh || !b || paused || view) return false; const d = b.dataset;
  if (d.k) H.tap(sh, d.k); else if (d.pot) H.serve(sh, +d.pot); else H.wrap(sh, d.paper); shiftFrame(); return true;
}

// ---------- các bảng ----------
const VIEWS = {
  lift() {
    const s = S.s, rows = s.floors.map((f, i) => {
      const here = i === s.floor, n = f.units.filter(Boolean).length, w = f.state === 'none' ? M.floorLock(i) : '';
      return `<button class="row ${here ? 'hot' : w ? 'off' : ''}" data-a="goto" data-i="${i}"><span class="tnum f" style="font-size:21px;padding:8px 10px;${here ? '' : `color:#fff;background:${w ? '#656F78' : 'var(--blue)'}`}">${T(i)}</span><span class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${here ? 'Bạn đang ở đây' : f.state === 'open' ? `${n} tiệm mở, ${D.UNITS - n} đang đóng cửa` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || `Xây với ${fmt(D.FLOORS[i].cost)} xu`}</small></span></button>`;
    }).reverse().join('');
    return sheet('Đi đến tầng nào?', rows);
  },
  floors() {
    const s = S.s, g = goalOf(s), done = s.floors.every(f => f.state === 'open');
    return sheet('Xây tầng', `<div class="chip p"><span class="m"><b class="t">★ ${g.v}/${g.goal} · ${g.text}</b>Mỗi ca thắng được một sao, mỗi tiệm có 3 sao.${bar(100 * g.v / g.goal)}</span></div>` + s.floors.map((f, i) => {
      const n = f.units.filter(Boolean).length, w = f.state === 'none' ? M.floorLock(i) : '';
      return `<div class="row ${f.state === 'none' && w ? 'off' : f.state === 'build' || (f.state === 'none' && !w) ? 'hot' : ''}"><span class="tnum big">${T(i)}</span><div class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${f.state === 'open' ? `<span class="stars3">★</span> ${M.floorStars(i)}/${D.UNITS * D.SHOP_STARS} · ${n} tiệm` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || 'Sẵn sàng xây'}</small>${f.state === 'build' ? bar(100 * (1 - f.left / f.total)) : ''}</div>${f.state === 'open' ? n < D.UNITS ? btn('seeEmpty', 'Mở tiệm', 's w', `data-f="${i}"`) : '<span class="n pos">Kín tiệm</span>' : f.state === 'build' ? `<span class="n">${left(f.left)}</span>` : w ? `<span class="n">${cost(D.FLOORS[i].cost)}</span>` : btn('buildAt', cost(D.FLOORS[i].cost), 's ' + can(D.FLOORS[i].cost), `data-i="${i}" aria-label="Xây tầng ${i + 1}"`)}</div>`;
    }).reverse().join(''), { foot: done && M.branchReady() ? btn('askBranch', 'Chọn thành phố mới') : '' });
  },
  build() {
    const i = arg.i, d = D.FLOORS[i], sel = arg.theme;
    return sheet('Xây tầng mới', `<div class="grid">${Object.entries(D.THEMES).filter(([k]) => k !== 'market').map(([k, t]) => `<button class="tile ${k === sel ? 'sel' : ''}" data-a="theme" data-t="${k}" aria-pressed="${k === sel}"><div class="pic"><img src="${front(t.shops[0].id)}" alt=""></div><span class="t">${t.name}</span><small class="mut">Kiểu chơi: ${D.KINDS[k].name}</small></button>`).join('')}</div><p class="c">🕒 Xây trong ${d.time} giây · ${D.UNITS} mặt bằng quanh giếng trời</p>`, { num: T(i), back: arg.from, foot: btn('doBuild', `${C} Xây ngay · ${fmt(d.cost)}`, can(d.cost)) });
  },
  open() {
    const fl = S.s.floor, f = S.s.floors[fl], tab = arg.t || f.theme, sel = D.SHOP[arg.id];
    return sheet('Mở cửa hàng', `<div class="tabs">${Object.entries(D.THEMES).sort(([a], [b]) => (b === f.theme) - (a === f.theme)).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-a="shopTab" data-t="${k}">${t.name}</button>`).join('')}</div><p class="c mut"><b>${D.KINDS[tab].name}:</b> ${D.KINDS[tab].how}</p>
    <div class="grid">${D.THEMES[tab].shops.map(d => { const has = f.units.some(u => u && u.id === d.id), c = M.shopCost(fl, d.id), fit = [arg.i - 2, arg.i + 2].some(k => f.units[k] && D.likes(d.id).includes(f.units[k].id)), hot = D.CITY[S.s.cityId].hot?.includes(d.id); return `<button class="tile ${has ? 'lock' : ''} ${fit && !has ? 'fit' : ''} ${arg.id === d.id ? 'sel' : ''}" data-a="pickShop" data-id="${d.id}" ${has ? 'data-off="Tầng này đã có tiệm đó"' : ''}><div class="pic"><img src="${front(d.id)}" alt="">${fit && !has ? '<em>♥ Hợp hàng xóm</em>' : hot && !has ? '<em>★ Đang chuộng</em>' : ''}</div><span class="t">${d.name}</span><small class="mut">Hợp: ${D.likes(d.id).map(x => D.SHOP[x].name).join(', ')}</small><span class="n">${has ? 'Đã mở' : cost(c)}</span></button>`; }).join('')}</div>`, { num: T(fl), foot: sel ? btn('doOpen', `${C} Mở ${sel.name} · ${fmt(M.shopCost(fl, sel.id))}`, can(M.shopCost(fl, sel.id))) : '<p class="c mut">Chọn một tiệm để mở</p>' });
  },
  shop() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const d = D.SHOP[u.id], R = D.ROOMS[u.id], c = M.crewCost(u, fl), next = R.crew[u.crew];
    return sheet(`Nâng cấp ${d.name.toLowerCase()}`, `<p class="c mut">Mỗi món bán ${fmt(M.price(u, fl))} xu · đã phục vụ ${fmt(u.served)} khách</p>
    ${D.UPGRADES.map(g => { const k = u.up[g.id], c = M.upCost(u, g.id, fl), max = k >= D.UP_MAX; return `<div class="row"><img src="${pic(g.icon)}" alt=""><div class="m"><b>${g.name}</b><small>${g.desc}</small><div class="seg">${Array.from({ length: D.UP_MAX }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div></div>${btn('up', max ? 'Tối đa' : cost(c), 's ' + (max ? 'no' : can(c)), `data-id="${g.id}" aria-label="Nâng cấp ${g.name}"`)}</div>`; }).join('')}
    ${next ? `<div class="row"><img class="pf big" src="${W.portrait(u.id, u.crew)}" alt=""><div class="m"><b>Tuyển ${next.title.toLowerCase()}</b><small>${D.CREW_PERK[u.crew]}</small></div>${btn('hireCrew', cost(c), 's ' + can(c), `aria-label="Tuyển ${next.title}"`)}</div>` : '<div class="row off"><span class="m"><b>Đã đủ người phụ</b></span></div>'}
    ${pairNote(fl, arg.i)}`, { num: T(fl) });
  },
  shops() {
    const s = S.s, fl = arg.f ?? (s.floors[s.floor].state === 'open' ? s.floor : 0), f = s.floors[fl], sel = f.units[arg.sel] ? arg.sel : null, u = sel === null ? null : f.units[sel], mates = u ? D.likes(u.id) : [], extra = Math.round(M.pairBonus() * 100);
    const cell = i => { const x = f.units[i]; return `<button class="slot ${i === sel ? 'sel' : ''} ${x ? '' : 'empty'} ${x && mates.includes(x.id) ? 'fit' : ''}" data-a="cell" data-i="${i}" data-f="${fl}" aria-label="${x ? D.SHOP[x.id].name : 'Ô trống'}">${x ? `<img src="${front(x.id)}" alt=""><span>${D.SHOP[x.id].name}<small class="stars3">${'★'.repeat(x.stars)}${'☆'.repeat(3 - x.stars)}</small></span>` : '<b aria-hidden="true">+</b><span>Trống</span>'}</button>`; };
    const col = side => `<div class="col"><h3>${side ? 'Dãy phải' : 'Dãy trái'}</h3>${Array.from({ length: D.UNITS / 2 }, (_, k) => { const i = k * 2 + side; return cell(i) + (k < D.UNITS / 2 - 1 ? `<i class="link ${M.partners(fl, i).includes(i + 2) ? 'on' : ''}" aria-hidden="true">♥</i>` : ''); }).join('')}</div>`;
    return sheet('Xếp tiệm', `<div class="tabs">${s.floors.map((x, i) => x.state === 'open' ? `<button class="${i === fl ? 'on' : ''}" data-a="mapFloor" data-i="${i}">Tầng ${i + 1}</button>` : '').join('')}</div>
    <div class="chip p"><span class="m">${u ? `<b class="t">${D.SHOP[u.id].name} hợp với ${mates.map(x => D.SHOP[x].name).join(', ')}</b>Chạm ô khác để đổi chỗ, không mất tiền.` : `<b class="t">${M.pairsOn(fl).length} cặp đang hợp nhau</b>Hai tiệm hợp nhau đứng sát nhau thì cả hai bán đắt hơn ${extra}%. Chạm một tiệm để đổi chỗ.`}</span></div>
    <div class="map">${col(0)}${col(1)}</div>`, { num: T(fl), foot: u ? btn('seeShop', `Vào ${D.SHOP[u.id].name}`, '', `data-f="${fl}" data-i="${sel}"`) : '' });
  },
  book() {
    const s = S.s, n = M.bookCount(), pct = Math.round((M.bookBonus() - 1) * 100);
    return sheet('Sổ mèo', `<div class="chip p"><span class="m"><b class="t">${n}/${D.GUESTS.length} khách quý · bán đắt hơn ${pct}%</b>Đứng ca ở đúng tiệm họ thích, khách quý sẽ ghé quầy. Phục vụ xong thì có tên trong sổ. Ô viền vàng là mèo có thể ghé tầng này.</span></div>
    <div class="book">${D.GUESTS.map(g => { const h = s.book[g.id] || 0, want = g.need.map(x => D.SHOP[x].name).join(' + '), where = g.city === undefined ? '' : `<small class="city">Chỉ ở ${D.CITY[g.city].name}</small>`; return `<div class="card2 ${h ? '' : 'no'} ${!h && M.guestSpot(s.floor, g) >= 0 ? 'near' : ''}"><img src="${W.guestPortrait(g)}" alt=""><b>${h ? g.name : '???'}</b><small>${g.need.length > 1 ? '♥ ' : ''}${want}</small>${where}${h ? `<span class="hearts">${'♥'.repeat(h)}${'♡'.repeat(D.GUEST_HEARTS - h)}</span>` : ''}</div>`; }).join('')}</div>`, { num: `${n}/${D.GUESTS.length}` });
  },
  branch() {
    const s = S.s;
    return sheet('Chi nhánh tiếp theo ở đâu?', `<p class="c mut">Mall mới xây từ tầng 1, khách trả giá cao hơn. Sổ mèo đi theo bạn.</p>${D.CITY.map((c, i) => { if (i === s.cityId) return ''; const cats = D.GUESTS.filter(g => g.city === i), got = cats.filter(g => s.book[g.id]).length; return `<button class="row" data-a="pickCity" data-i="${i}"><span class="m"><b>${c.name}</b><small>${c.perk}</small>${cats.length ? `<small class="faces">${cats.map(g => `<img class="${s.book[g.id] ? '' : 'no'}" src="${W.guestPortrait(g)}" alt="">`).join('')} ${got}/${cats.length} mèo riêng</small>` : ''}</span><span class="n" aria-hidden="true">›</span></button>`; }).join('')}`, { back: true }) + (arg.sure ? ask(`Mở chi nhánh ở ${D.CITY[arg.city].name}?`, 'Mall hiện tại sẽ đóng lại. Tiền, tầng và tiệm làm lại từ đầu.', 'Mở chi nhánh', 'branch') : '');
  },
  gift() {
    const n = M.giftDay();
    return sheet('Quà hôm nay', `<div class="days">${[1, 2, 3, 4, 5, 6, 7].map(k => `<div class="day ${k < n ? 'got' : k === n ? 'now' : ''}"><b>Ngày ${k}</b><img src="${pic(k === 7 ? 'cat7' : 'i_gift')}" alt=""><small>${k < n ? '✓' : k === 7 ? 'Mèo quà' : fmt(M.giftCoins(k))}</small></div>`).join('')}</div><p class="c mut">Vào mỗi ngày thì quà lớn dần. Ngày thứ 7 có thêm một khách quý mới vào sổ.</p>`, { foot: btn('claim', `Nhận ${C} ${fmt(M.giftCoins(n))}`) });
  },
  result() {
    const r = arg.r, s = S.s, u = s.floors[s.floor].units[r.unit], L = M.shiftInfo(u, s.floor), g = r.guest, up = D.UPGRADES.some(x => u.up[x.id] < D.UP_MAX && s.money >= M.upCost(u, x.id, s.floor));
    return sheet(r.win ? 'Thắng ca!' : 'Suýt được rồi!', `<div class="bigstars" role="img" aria-label="${r.stars} trên 3 sao">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''} ${r.star && i === r.stars - 1 ? 'new' : ''}">★</i>`).join('')}</div>
    <p class="c">${r.star ? 'Tiệm được thêm một sao.' : r.win ? 'Ca sau đông hơn một khách, xu cũng nhiều hơn.' : `Còn thiếu ${r.goal - r.served} khách. Xu bán được vẫn là của bạn, ca sau dễ hơn một chút.`}</p>
    <div class="stats"><div><b>${r.served}/${r.goal}</b>Khách</div><div><b>×${r.best}</b>Liền tay</div><div><b>+${fmt(r.coins)}</b>${r.record ? 'Kỷ lục!' : 'Xu'}</div></div>
    ${g ? `<div class="chip"><img class="pf" src="${W.guestPortrait(g.def)}" alt=""><span class="m"><b class="t">${g.isNew ? `Mèo mới: ${g.def.name}!` : `${g.def.name} lại ghé`}</b>${g.isNew ? `Đã vào Sổ mèo. Cả mall bán đắt hơn ${Math.round(D.BOOK_NEW * 100)}%.` : `${'♥'.repeat(g.hearts)}${'♡'.repeat(D.GUEST_HEARTS - g.hearts)}`}</span></div>` : ''}
    ${r.opened ? `<div class="chip p"><span class="m"><b class="t">Đủ ${D.STARS_NEXT} sao!</b>Ra sảnh, bấm Xây tầng để mở tầng ${r.opened + 1}.</span></div>` : ''}
    ${up ? `<button class="row" data-a="upgrades" data-i="${r.unit}"><img src="${pic('i_build')}" alt=""><span class="m"><b>Nâng cấp tiệm</b><small>Thêm giờ, thêm người phụ cho ca sau dễ hơn</small></span><span class="n" aria-hidden="true">›</span></button>` : ''}`,
    { shut: false, foot: `<div class="two">${btn('leave', 'Ra sảnh', 'w')}${btn('begin', r.win ? L.name : 'Thử lại')}</div>` });
  },
  settings() {
    const s = S.s, sw = (k, t, d) => `<label class="row"><span class="m"><b>${t}</b><small>${d}</small></span><input type="checkbox" switch role="switch" data-a="${k}" data-on="${k}"></label>`;
    return sheet('Cài đặt', `${sw('sound', 'Âm thanh', 'Nhạc bạn đang nghe vẫn phát tiếp')}${sw('calm', 'Giảm chuyển động', 'Bớt trượt, lắc và nhún trên màn hình')}
    <div class="row wrap"><span class="m"><b>Cỡ chữ</b></span><div class="tabs">${TEXT.map(([v, t]) => `<button class="${(s.text || 0) === v ? 'on' : ''}" data-a="text" data-v="${v}" aria-pressed="${(s.text || 0) === v}">${t}</button>`).join('')}</div></div>
    <button class="row" data-a="help"><span class="m"><b>Cách chơi</b><small>Xem lại các thao tác và mục tiêu</small></span><span class="n" aria-hidden="true">›</span></button>
    <div class="row"><span class="m"><b>Thêm vào màn hình chính</b><small>Trong Safari, bấm Chia sẻ rồi chọn “Thêm vào MH chính”.</small></span></div>${btn('ask', 'Chơi lại từ đầu', 'w d')}<p class="c mut">Chi nhánh ${s.branch} · ${M.city()}. Bản thử 1.0. Game tự lưu trên máy này.</p>`) + (arg.sure ? ask('Xoá toàn bộ tiến trình?', `Bạn sẽ mất ${esc(s.name)} với ${M.totalStars()} sao. Không lấy lại được.`, 'Xoá', 'wipe') : '');
  },
  help() {
    const l = [['i_shop', 'Đứng ca', 'Vào một tiệm rồi bấm Vào ca. Đưa đúng món cho khách trước khi họ hết kiên nhẫn. Đưa đúng liên tiếp thì xu tăng dần.'], ['i_mall', 'Lấy sao, xây tầng', `Thắng ca được một sao. Đủ ${D.STARS_NEXT} sao một tầng thì xây tầng trên. Đủ ${D.STARS_BRANCH} sao cả mall thì mở chi nhánh.`], ['i_build', 'Bốn kiểu chơi', Object.values(D.KINDS).map(k => k.name).join(', ') + '. Mỗi nhóm tiệm một kiểu.'], ['i_gift', 'Cặp tiệm hợp nhau', 'Đặt sát nhau thì cả hai bán đắt hơn. Đổi chỗ ở mục Xếp tiệm.'], ['cat0', 'Khách quý', 'Mèo đứng trên vòng vàng. Phục vụ xong thì vào Sổ mèo và cả mall bán đắt hơn.'], ['i_lift', 'Đi lại', 'Kéo để đi quanh tầng, chụm hai ngón hoặc chạm đúp để phóng. Trên máy tính, trong ca bấm phím số và Q W E R.']];
    return sheet('Cách chơi', l.map(([i, t, d]) => `<div class="row"><img src="${pic(i)}" alt=""><div class="m"><b>${t}</b><small>${d}</small></div></div>`).join('') + '<p class="c mut">Khi mở bảng, mall đứng yên chờ bạn.</p>', { back: true, foot: btn('recoach', 'Chỉ lại từng bước') });
  },
};
const TEXT = [[0, 'Theo máy'], [1, 'Vừa'], [1.15, 'Lớn'], [1.3, 'Rất lớn']], SWITCH = { sound: () => S.s.sound, calm: () => W.opt.calm };
// ---------- đi thang máy ----------
export async function ride(i) {
  if (busy) return; const s = S.s; if (i === s.floor) return close();
  if (W.opt.calm) { busy = true; close(); const d = $('#fade'); d.classList.add('on'); await new Promise(r => setTimeout(r, 200)); M.exitRoom(); s.floor = i; S.fx = []; W.home(); hud(true); d.classList.remove('on'); busy = false; return M.save(); }
  busy = true; close(); const d = $('#doors'), b = d.querySelector('b'); b.textContent = T(s.floor); d.classList.add('on'); play('lift');
  const wait = t => new Promise(r => setTimeout(r, t)); await wait(370);
  const dir = Math.sign(i - s.floor); for (let k = s.floor + dir; ; k += dir) { b.textContent = T(k); await wait(170); if (k === i) break; }
  M.exitRoom(); s.floor = i; S.fx = []; W.home(); hud(true); d.classList.remove('on'); await wait(300); busy = false; M.save();
}

// ---------- vào và ra khỏi tiệm ----------
export async function visit(i) {
  if (busy) return; const u = S.s.floors[S.s.floor].units[i]; if (!u) return; busy = true; close(); play('tap'); W.focusUnit(i, 1.5); const d = $('#fade');
  const wait = t => new Promise(r => setTimeout(r, t)); const ready = Promise.race([W.preRoom(u.id).catch(() => {}), wait(4000)]); await wait(230); d.classList.add('on'); const slow = setTimeout(() => d.classList.add('slow'), 500); await Promise.all([ready, wait(190)]); clearTimeout(slow); d.classList.remove('slow');
  if (M.enter(i)) { W.home(); lastHud = ''; hud(true); } d.classList.remove('on'); busy = false;
}
export async function goOut() {
  if (busy || !S.room) return; busy = true; close(); const d = $('#fade'), i = S.room.unit; d.classList.add('on'); await new Promise(r => setTimeout(r, 190));
  M.exitRoom(); W.home(); W.place(i); lastHud = ''; hud(true); d.classList.remove('on'); busy = false;
}

// ---------- xử lý bấm nút ----------
function act(r, good) { if (!r.ok) { play('bad'); toast(r.msg); return false; } play(good || 'good'); return true; }
const A = {
  close, home() { close(); W.home(); }, out() { goOut(); }, upgrades(d) { open('shop', { i: +d.i, r: arg.r }); }, begin, leave() { goOut(); }, quit() { paused = false; bits = null; M.quitShift(); W.home(); lastHud = ''; }, hireCrew() { const u = S.s.floors[S.s.floor].units[arg.i], t = D.ROOMS[u.id].crew[u.crew]?.title; if (act(M.hireCrew(S.s.floor, arg.i))) toast(`${t} bắt đầu làm việc!`); }, shopTab(d) { arg.t = d.t; arg.id = null; }, coach() { S.s.coach = COACH.length; toast('Đã tắt chỉ dẫn. Xem lại ở Cài đặt, mục Cách chơi.'); }, recoach() { S.s.coach = 0; close(); }, help() { open('help', { from: 'settings' }); }, pause() { paused = !paused; }, grab() { big = !big; $('#panel .sheet').classList.toggle('big', big); lastHtml = ''; },
  lift() { open('lift'); }, goto(d) { ride(+d.i); }, settings() { open('settings'); }, shops() { open('shops'); }, askBranch() { open('branch', { from: 'floors' }); }, pickCity(d) { arg.city = +d.i; arg.sure = true; },
  book() { open('book'); }, mapFloor(d) { arg.f = +d.i; arg.sel = null; },
  cell(d) { // chạm một ô trên sơ đồ: chọn, đổi chỗ, hoặc mở tiệm vào ô trống
    const f = +d.f, i = +d.i, units = S.s.floors[f].units, from = units[arg.sel] ? arg.sel : null;
    if (from === null) { if (units[i]) { arg.f = f; arg.sel = i; } else A.seeEmpty({ f, i }); return; }
    if (from !== i) { const before = M.pairsOn(f).length; if (act(M.swap(f, from, i))) { const gain = M.pairsOn(f).length - before; if (gain > 0) toast(`Thêm ${gain} cặp hợp nhau!`); } } arg.sel = null; },
  async arrange(d) { const f = S.s.floor, i = +d.i; await goOut(); open('shops', { f, sel: i }); },
  claim() { const r = M.claimGift(); if (!r.ok) return close(); play('coin'); close(); toast(`Nhận ${fmt(r.coins)} xu quà ngày ${r.n}`); if (r.guest) greetNew(r.guest); },
  branch() { if (M.newBranch(arg.city).ok) { close(true); queue.length = 0; W.home(); play('good'); toast(`Chào mừng đến ${M.city()}! Chi nhánh ${S.s.branch} khai trương.`); M.save(); } },
  build() { open('floors'); },
  buildAt(d) { const i = +d.i, w = M.floorLock(i); if (w) { play('bad'); return toast(w); } const used = S.s.floors.map(f => f.theme); open('build', { i, from: view === 'floors' && 'floors', theme: Object.keys(D.THEMES).find(k => k !== 'market' && !used.includes(k)) || 'food' }); },
  theme(d) { arg.theme = d.t; }, doBuild() { const i = arg.i; if (act(M.buildFloor(i, arg.theme))) { coachDone(2); i === S.s.floor ? close() : ride(i); } },
  pickShop(d) { if (d.off) { play('bad'); return toast(d.off); } arg.id = d.id; },
  doOpen() { const { i, id } = arg; if (act(M.openShop(S.s.floor, i, id))) { coachDone(1); if (view === 'open') close(); W.focusUnit(i); toast(`${D.SHOP[id].name} đã khai trương! Chạm vào tiệm để đứng ca.`); } },
  up(d) { act(M.upgrade(S.s.floor, arg.i, d.id)); },
  async seeShop(d) { const f = +d.f, i = +d.i; close(); if (f !== S.s.floor) await ride(f); await visit(i); },
  async seeEmpty(d) { const f = +d.f; if (f !== S.s.floor) await ride(f); const i = d.i === undefined ? S.s.floors[f].units.indexOf(null) : +d.i; W.focusUnit(i); open('open', { i }); },
  back() { open(arg.from || 'floors'); }, ask() { arg.sure = true; }, unask() { arg.sure = false; },
  sound() { S.s.sound = !S.s.sound; setSound(S.s.sound); M.save(); }, calm() { S.s.calm = !W.opt.calm; look(); M.save(); }, text(d) { S.s.text = +d.v; look(); M.save(); }, wipe() { M.wipe(); location.reload(); },
};
/** Áp dụng cỡ chữ và giảm chuyển động; mặc định theo cài đặt của máy. */
function look() {
  const s = S.s, t = document.createElement('p'); t.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden'; document.body.append(t);
  const sys = CSS.supports('font', '-apple-system-body') ? parseFloat(getComputedStyle(t).fontSize) / 17 : 1; t.remove();
  W.opt.text = s?.text || clamp(sys, 1, 1.3); W.opt.calm = s?.calm ?? matchMedia('(prefers-reduced-motion:reduce)').matches;
  const r = document.documentElement; r.style.setProperty('--txt', W.opt.text); r.classList.toggle('calm', W.opt.calm); r.classList.toggle('noswitch', !('switch' in HTMLInputElement.prototype));
}
let slidAt = 0, from = ''; // from: vùng nhận cú đặt ngón tay, để cú chạm vừa mở bảng không bấm xuyên xuống bảng đó
export function bind() {
  const app = $('#app'), p = $('#panel'); look(); matchMedia('(prefers-reduced-motion:reduce)').addEventListener?.('change', look);
  p.addEventListener('touchstart', e => { e.touches.length === 1 ? grabStart(e.touches[0].clientY, e.target) : pend = null; }, { passive: true });
  p.addEventListener('touchmove', e => { if (grabMove(e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const e of ['touchend', 'touchcancel']) p.addEventListener(e, grabEnd);
  p.addEventListener('mousedown', e => { if (e.target.closest('.head')) grabStart(e.clientY, e.target); }); addEventListener('mousemove', e => { if (pend && e.buttons) grabMove(e.clientY); }); addEventListener('mouseup', () => { if (drag) { slidAt = performance.now(); } grabEnd(); });
  addEventListener('pointerdown', e => { down = true; from = e.target.closest?.('#panel,#hud')?.id; }, true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { down = false; }, 60), true);
  for (const id of ['#hud', '#panel']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || busy || performance.now() - slidAt < 60 || (e.detail && from !== id.slice(1))) return; const a = b.dataset.a; if (!['doOpen', 'doBuild', 'up', 'begin'].includes(a)) play('tap'); A[a]({ ...b.dataset }); hud(true); put(true); });
  $('#hud').addEventListener('pointerdown', e => { if (press(e.target)) e.preventDefault(); });
  $('#hud').addEventListener('click', e => { if (!e.detail) press(e.target); }); // bấm bằng bàn phím hoặc VoiceOver
  addEventListener('keydown', e => { // chơi trên máy tính: số để chọn món, Q W E R cho nồi hoặc giấy
    if (!S.shift || !bits || e.repeat || e.metaKey || e.ctrlKey) return; const n = '12345'.indexOf(e.key), q = 'qwer'.indexOf(e.key.toLowerCase()), side = bits.pots.length ? bits.pots : bits.papers;
    if (e.key === 'Escape') { paused = !paused; shiftFrame(); } else if (n >= 0) press(bits.goods[n]); else if (q >= 0) press(side[q]);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && view) { if (arg.sure) { arg.sure = false; put(true); } else close(); } });
  for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault());
  app.addEventListener('contextmenu', e => e.preventDefault());
}
export function onWorldTap(kind, i) {
  if (kind === 'seat') { if (S.shift && !paused) H.peek(S.shift, i); return; }
  if (kind === 'shop') return visit(i); else if (kind === 'out') return goOut(); else if (kind === 'crew') { play('tap'); open('shop', { i: S.room.unit }); }
  else if (kind === 'empty') { play('tap'); open('open', { i }); }
  else if (kind === 'lift') { play('tap'); open('lift'); }
  hud(true);
}
function greetNew(g) { play('good'); queue.push({ src: W.guestPortrait(g), t: `Mèo mới: ${g.name}!`, d: `Đã ghi vào Sổ mèo. Cả mall bán đắt hơn thêm ${Math.round(D.BOOK_NEW * 100)}%.` }); }
// tin vui hiện thành thẻ nhỏ ở trên, không chặn tay người chơi; mỗi lần một thẻ, chờ khi không mở bảng nào
const queue = []; let bannerT = null;
export function notify(type, data) {
  const s = S.s;
  if (type === 'floor') { play('good'); queue.push({ img: 'g_' + D.THEMES[s.floors[data].theme].shops[0].id, t: `Tầng ${data + 1} khánh thành!`, d: `${D.UNITS} mặt bằng đang chờ bạn khai trương.`, go: data }); }
  else if (type === 'away') queue.push({ img: 'i_gift', t: 'Mừng bạn quay lại!', d: `Lúc bạn đi vắng, các tiệm kiếm được ${fmt(data)} xu.` });
}
function banner(q) {
  const b = $('#banner'), off = () => { clearTimeout(bannerT); bannerT = null; b.classList.remove('on'); b.inert = true; }; b.inert = false;
  b.innerHTML = `<button class="in" aria-label="Đóng thông báo"><img src="${q.src || pic(q.img)}" alt=""><span class="m"><b class="t">${q.t}</b><small>${q.d}</small></span></button>${q.go > 0 && q.go !== S.s.floor ? '<button class="btn s">Lên xem</button>' : ''}`;
  b.querySelector('.in').onclick = off; const g = b.querySelector('.btn'); if (g) g.onclick = () => { off(); ride(q.go); }; b.classList.add('on'); bannerT = setTimeout(off, 7000);
}
export function autoPause() { if (S.shift && !S.shift.over) { paused = true; shiftFrame(); } }
export function flush() { if (S.shift) return; if (!view && !busy && !down && !bannerT && queue.length) banner(queue.shift()); }

// ---------- màn mở đầu ----------
export function splash(saved, start) {
  const c = $('#cover'); let mgr = 0, name = 'AOEN Mall';
  const first = () => {
    c.innerHTML = `<div class="splash"><h1 class="sign">AOEN Mall</h1><p class="slogan">Xây tầng, mở tiệm, làm chủ cả toà nhà</p><div class="art"><img src="${pic('cherry')}" alt="" style="width:46%;left:-14%;bottom:6%"><img src="${pic('cherry')}" alt="" style="width:46%;right:-14%;bottom:6%;transform:scaleX(-1)"><img src="${pic('aoen')}" alt="" style="width:88%;left:6%"><img src="${pic('cat0')}" alt="" style="height:36%;left:6%;bottom:-5%"><img src="${pic('cat7')}" alt="" style="height:36%;right:6%;bottom:-5%;transform:scaleX(-1)"></div><button class="btn" id="go">Bắt đầu</button></div>`;
    $('#go').onclick = () => { play('good'); make(); };
  };
  const make = () => {
    c.style.background = 'var(--bg)'; const P = [['An', 'Quản lý khéo tay'], ['Bình', 'Quản lý cẩn thận']];
    c.innerHTML = `<form class="make"><h2>Bạn muốn vào vai ai?</h2><div class="grid">${P.map(([n, t], i) => `<button type="button" class="pick ${i ? '' : 'sel'}" data-m="${i}" aria-pressed="${!i}"><img src="${pic('mgr' + i)}" alt=""><span class="t">${n}</span><small class="mut">${t}</small></button>`).join('')}</div><label for="nm"><b class="t">Tên trung tâm thương mại</b></label><input id="nm" maxlength="16" value="${name}" autocomplete="off" enterkeyhint="done"><div class="chip"><img src="${pic('i_gift')}" alt=""><span class="m t">Vốn khởi nghiệp</span><span class="n" style="font-size:20px">${cost(D.START_MONEY)}</span></div><button class="btn">Khai trương</button></form>`;
    c.querySelectorAll('.pick').forEach(b => { b.onclick = () => { mgr = +b.dataset.m; c.querySelectorAll('.pick').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); }); play('tap'); }; });
    c.querySelector('form').onsubmit = e => { e.preventDefault(); name = $('#nm').value.trim() || 'AOEN Mall'; document.activeElement.blur(); M.newGame(mgr, name); M.save(); play('good'); done(); };
  };
  const done = () => { c.remove(); $('#hud').hidden = false; setSound(S.s.sound); look(); start(); hud(true); };
  saved ? done() : first(); // đã có mall thì vào thẳng chỗ đang chơi
}
