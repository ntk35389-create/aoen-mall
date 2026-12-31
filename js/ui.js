// Toàn bộ bảng, nút và chữ. Trạng thái lấy từ sim.js, mỗi lần đổi thì vẽ lại chuỗi HTML.
import * as D from './data.js';
import * as M from './sim.js';
import * as W from './world.js';
import { DIR, DIR_AT } from './choices.js';
import * as K from './market.js';
import { DISH, DISHES, KIND, FIT, FITS } from './menu.js';
import { play, setSound } from './sound.js';
const { S, fmt, clamp } = M;
const $ = q => document.querySelector(q);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pic = n => `assets/img/${n}.webp`;
const front = id => pic('g_' + id);
const C = '<span class="coin"></span>';
const T = i => `T${i + 1}`;
const left = sec => { const s = Math.ceil(sec); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

let view = null, arg = {}, busy = false, down = false, toastT, big = false, drag = null;
export const isOpen = () => !!view;
/** Thế giới đứng yên khi đang mở bảng, nên không ai bị phạt vì đọc chậm. */
export const holding = () => !!view;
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
const TALL = ['shop', 'build', 'open', 'shops', 'book', 'branch', 'cash', 'ask', 'invest', 'dish', 'floors', 'journey'];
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
  if (view === 'journey' && was !== view) p.querySelector('.me2')?.scrollIntoView({ block: 'center' });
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
const big$ = n => n >= 1e6 ? `${String(Math.round(n / 1e5) / 10).replace('.', ',')} triệu` : fmt(n);
const face = r => W.guestPortrait({ id: `ask${r.cat}${r.hat}`, cat: r.cat, hat: r.hat });
const climbed = () => { const g = S.s.goal; return g ? clamp(100 * (M.value() - g.from) / Math.max(1, g.need - g.from), 2, 100) : 100; };
/** Thẻ định hướng, luôn ở một chỗ: đang leo hạng nào, và một việc nên làm ngay. */
function climbCard() {
  const s = S.s, r = M.rival(), g = s.goal, n = M.nextStep(), days = g ? g.day - s.day + 1 : 0;
  const top = r ? `<img src="${face(r)}" alt=""><span class="m"><b>Hạng ${M.rank()} · Vượt ${r.name}</b>${bar(climbed(), 'g')}<small>Còn thiếu ${big$(Math.max(0, g.need - M.value()))}<em class="${days < 4 ? 'neg' : ''}">${days > 1 ? `Hẹn ${days} ngày` : 'Hẹn tối nay'}</em></small></span>` : `<span class="big1">👑</span><span class="m"><b>Số 1 ${M.city()}</b><small>Bạn đã vượt cả 9 đối thủ</small></span>`;
  const note = !n ? '' : n.miss ? `Để dành thêm ${fmt(n.miss)} xu` : n.buy ? (n.pay ? `Hoàn vốn sau ${Math.max(1, Math.round(n.pay))} ngày` : '') : n.coins ? `${n.n > 1 ? `${n.have}/${n.n} · ` : ''}Thưởng ${fmt(n.coins)} xu` : '';
  return `<section class="climb"><button class="c1" data-a="journey" aria-label="Xem bảng xếp hạng">${top}<i aria-hidden="true">›</i></button>${n ? `<button class="c2 ${n.done ? 'got' : n.miss ? 'wait' : ''}" data-a="${n.done ? 'claimJob' : 'doNext'}" ${n.done ? `data-id="${n.id}"` : ''}><span class="m"><b>${n.t}</b>${n.done ? '' : `<small>${note}</small>`}</span>${n.done ? `<span class="go">Nhận ${C}${fmt(n.coins)}</span>` : n.miss ? '' : '<span class="go">Làm ngay</span>'}</button>` : ''}</section>`;
}
const METER = [['happy', '😺', 'Khách vui'], ['q', '📦', 'Chất lượng hàng', 'Chất lượng'], ['mood', '👷', 'Nhân viên']];
const tone = v => v < 30 ? 'r' : v < 48 ? '' : 'g';
let gained = 0, flashed = {}; // chỉ số vừa đổi vì lựa chọn: hiện mũi tên trong vài giây
const meters = s => METER.map(([k, , n, short]) => { const f = flashed[k], v = Math.round(s[k]); return `<span class="met ${tone(v)}"><span class="ml">${short || n}<b class="${f ? f > 0 ? 'up' : 'dn' : ''}">${f ? f > 0 ? '▲' : '▼' : ''}${v}</b></span>${bar(v, tone(v))}</span>`; }).join('');
function hud(force) {
  const s = S.s, el = $('#hud'); if (!s || el.hidden || (down && !force)) return;
  if (S.room) return roomHud(s, el);
  const f = s.floors[s.floor];
  const tab = (a, i, t, n = '') => `<button data-a="${a}" class="${view === a || (a === 'build' && view === 'floors') ? 'on' : ''}"><img src="${pic(i)}" alt="">${n}<span class="tag">${t}</span></button>`;
  const h = `${topCard(s)}
  ${f.state === 'open' ? climbCard() : ''}
  ${f.state === 'none' ? lot(s.floor) : f.state === 'build' ? progress(s.floor, f) : ''}
  <nav class="menu">${tab('build', 'i_build', 'Xây dựng')}${tab('shops', 'i_shop', 'Cửa hàng')}${M.has('invest') ? tab('invest', 'i_report', 'Đầu tư', s.mk.news && s.seenNews !== s.day ? '<em class="nw" aria-label="Có tin mới">!</em>' : '') : ''}${M.has('cat') ? tab('book', 'cat0', 'Sổ mèo') : ''}${s.floors[1].state === 'none' ? '' : tab('lift', 'i_lift', 'Thang máy', `<em>${T(s.floor)}</em>`)}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
/** Thẻ trên đầu gom mọi thứ cần theo dõi: tiền và khoản phải trả tối nay, ngày và tốc độ, rồi ba chỉ số có tên. Chạm vào tiền hoặc chỉ số thì mở sổ thu chi. */
function topCard(s) {
  const b = M.bills(), miss = Math.ceil(-M.forecast().end / 100) * 100, bad = miss > 0, p = Math.round(s.clock / D.DAY * 50) * 2;
  return `<section class="hudcard"><div class="r1"><button class="me" data-a="settings" aria-label="Cài đặt"><i style="background-image:url(${pic('mgr' + s.mgr)})"></i>${COG}</button>
  <button class="cashb" data-a="cash" aria-label="Sổ thu chi"><span class="mny">${C}${fmt(s.money)}</span>${gained ? `<small class="gain ${gained > 0 ? 'pos' : 'neg'}">Lãi mỗi ngày ${gained > 0 ? '▲ +' : '▼ −'}${fmt(Math.abs(gained))}</small>` : `<small class="${bad ? 'neg' : ''}">${bad ? `Tối nay thiếu ${fmt(miss)}` : `Tối nay trả ${fmt(b.total)}`}</small>`}</button>
  <span class="time"><b>Ngày ${s.day}</b>${s.mk.season ? `<em>${s.mk.season.dir > 0 ? '🎉' : '🌧️'}</em>` : ''}${bar(p)}</span><button class="speed" data-a="speed" aria-label="Tốc độ gấp ${s.speed}, chạm để đổi"><i></i>×${s.speed}</button></div>
  <button class="r2" data-a="cash" aria-label="Ba chỉ số, chạm để xem sổ">${meters(s)}</button></section>`;
}
function lot(i) { const w = M.floorLock(i); return `<div class="card"><h2>Tầng ${i + 1} đang bỏ trống</h2>${w ? `<p class="mut">${w}</p>${btn('build', 'Xem cần gì')}` : btn('buildAt', `Xây tầng ${i + 1}`, '', `data-i="${i}"`)}</div>`; }
function progress(i, f) { const p = 100 * (1 - f.left / f.total); return `<div class="card"><h2>Đang xây tầng ${i + 1}</h2>${bar(p)}<div class="line mut"><span>${Math.round(p)}% hoàn thành</span><span>${left(f.left)}</span></div></div>`; }
/** Tiệm này đang hợp ai, hoặc nên đặt cạnh ai. */
function pairNote(fl, i) {
  const units = S.s.floors[fl].units, u = units[i], mates = M.partners(fl, i), extra = Math.round(M.pairBonus() * 100);
  const text = mates.length ? `<b class="t">♥ Đang hợp với ${mates.map(k => D.SHOP[units[k].id].name).join(' và ')}</b>Bán đắt hơn ${extra * mates.length}%.` : `<b class="t">♥ Hợp với ${D.likes(u.id).map(x => D.SHOP[x].name).join(', ')}</b>Đặt sát nhau thì bán đắt hơn ${extra}%.`;
  return `<div class="chip b"><span class="m">${text}</span>${btn('arrange', 'Xếp tiệm', 's w', `data-i="${i}"`)}</div>`;
}
/** Tầng kế tiếp cần gì. */
function goalOf(s) {
  const i = s.floors.findIndex(f => f.state === 'none'); if (i < 0) return { v: M.shopCount(), goal: D.UNITS * 5, text: 'Đã có đủ 5 tầng' };
  const n = M.shopCount(i - 1); return { v: Math.min(n, D.SHOPS_NEXT), goal: D.SHOPS_NEXT, text: n >= D.SHOPS_NEXT ? `Xây được tầng ${i + 1} rồi!` : `Mở đủ ${D.SHOPS_NEXT} tiệm ở tầng ${i} để xây tầng ${i + 1}` };
}
const COG = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#C9B8A8">' + [0, 45, 90, 135].map(a => `<rect x="16" y="4" width="8" height="32" rx="3" transform="rotate(${a} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="11.5"/></g><circle cx="20" cy="20" r="5" fill="#FBF8F0"/></svg>';
const DOOR = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M8 5h13a2 2 0 012 2v20a2 2 0 01-2 2H8z" fill="#D7ECF6" stroke="#488EB1" stroke-width="2.6"/><path d="M31 17H17m6-6l-6 6 6 6" fill="none" stroke="#E8475A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Trong tiệm: hôm nay bán được bao nhiêu, và lối vào nâng cấp, tuyển người. */
function roomHud(s, el) {
  const i = S.room.unit, u = s.floors[s.floor].units[i]; if (!u) return; const d = D.SHOP[u.id];
  const h = `<div class="top"><button class="me out" data-a="out" aria-label="Ra sảnh">${DOOR}</button>
  <div class="pill name"><span>${d.name}</span><div>${u.crew} người · mỗi món ${fmt(M.price(u, s.floor))}</div></div>
  <div class="pill">${C}${fmt(s.money)}</div></div>
  <section class="ready"><div class="stats"><div><b class="pos">+${fmt(u.today)}</b>Hôm nay bán</div><div><b class="neg">−${fmt(u.crew * M.wage(u, s.floor))}</b>Lương mỗi ngày</div><div><b>${u.lost || 0}</b>Khách bỏ về</div></div>
  ${btn('upgrades', 'Nâng cấp và tuyển người', '', `data-i="${i}"`)}</section>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}

// ---------- hậu quả của một lựa chọn, sinh từ đúng số liệu sẽ áp dụng ----------
const pct = v => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`, pts = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
function chips(e) {
  const l = [], add = (good, t) => l.push(`<i class="${good ? 'up' : 'dn'}">${t}</i>`);
  if (e.m) add(e.m > 0, `${e.m > 0 ? '+' : '−'}${fmt(Math.abs(M.worth(e.m)))} xu`);
  const miss = M.lack(e); if (miss) add(false, `Vay thêm ${fmt(miss)}, ${D.LOAN.days} ngày nữa trả ${fmt(M.debt(miss))}`);
  if (e.bet) { const b = e.bet; add(false, `Góp ${fmt(b.n)}`); l.push(`<i>Cơ hội ${Math.round(b.win * 100)}%</i>`); add(true, `Thắng nhận ${fmt(b.n * b.up)}`); add(false, `Thua còn ${fmt(b.n * b.dn)}`); l.push(`<i>Sau ${b.days} ngày</i>`); }
  if (e.buy) l.push(`<i>Mua ${fmt(Math.min(e.buy.n, S.s.money))} xu ${K.CO[e.buy.k].name}</i>`);
  if (e.off) add(true, `+${fmt(M.held(e.off.k) * e.off.part * (1 - K.FEE))} xu`); if (e.dump) add(true, `+${fmt(e.dump)} xu`);
  if (e.rest > 1) add(false, `Vẫn thiếu ${fmt(e.rest)}, vay tới ${D.RESCUE.days} ngày nữa trả`);
  if (e.clear) add(true, 'Xoá hết nợ');
  if (e.loan) { const n = M.worth(e.loan); add(true, `+${fmt(n)} xu`); add(false, `${D.LOAN.days} ngày nữa trả ${fmt(Math.round(n * D.LOAN.rate / 50) * 50)}`); }
  if (e.owe) add(false, `Mai trả ${fmt(e.owe)}`);
  if (e.back) add(false, `${D.RESCUE.days} ngày nữa trả ${fmt(e.back)}`);
  if (e.sell) { add(true, `+${fmt(e.sell.v)} xu`); add(false, 'Mất tiệm này'); }
  if (e.t) add(e.t > 0, `Lượng khách ${pct(e.t)}`); if (e.p) add(e.p > 0, `Giá bán ${pct(e.p)}`);
  if (e.s) add(e.s < 0, `Tiền nhập hàng ${pct(e.s)}`); if (e.g) add(e.g < 0, `Tiền lương ${pct(e.g)}`);
  if (e.h) add(e.h > 0, `😺 Khách vui ${pts(e.h)}`); if (e.q) add(e.q > 0, `📦 Chất lượng ${pts(e.q)}`); if (e.w) add(e.w > 0, `👷 Nhân viên ${pts(e.w)}`);
  if (e.r) add(e.r < 0, `Mặt bằng ${pct(e.r)}`); if (e.crew) add(true, 'Thêm 1 người'); if (e.perm) l.push('<i>Mãi mãi</i>'); if (e.days) l.push(`<i>Trong ${e.days} ngày</i>`); if (e.later) l.push('<i>Chờ xem sao…</i>');
  if (e.d) l.push(`<i class="d" style="--c:${DIR[e.d[0]].ink}">${DIR[e.d[0]].icon} ${DIR[e.d[0]].name} +${e.d[1]}</i>`);
  return l.join('') || '<i>Giữ nguyên mọi thứ</i>';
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
  /** Tình huống: 3 hoặc 4 lựa chọn, chạm là chọn. Không có nút đóng vì trung tâm đang chờ quyết định. */
  ask() {
    const k = M.card(); if (!k) return ''; const [cat, hat] = k.who;
    return sheet(k.t, `<div class="who"><img src="${W.guestPortrait({ id: `ask${cat}${hat}`, cat, hat })}" alt=""><p>${k.d}</p></div>${k.part ? `<div class="chip p"><span class="big1">${k.part.icon}</span><span class="m"><b class="t">Mở thêm: ${k.part.name}</b>${k.part.t}</span></div>` : ''}${k.o.map((x, i) => `<button class="opt" data-a="pick" data-i="${i}"><b>${x.t}</b><span class="fx">${chips(x.e)}</span></button>`).join('')}`, { shut: false });
  },
  /** Sổ thu chi: tối nay trả gì, còn lại bao nhiêu, và vì sao khách với nhân viên vui hay buồn. */
  cash() {
    const s = S.s, b = M.forecast(), n = M.taxLeft(), l = M.lead(), max = Math.max(1, ...s.hist.map(Math.abs)), t = M.targets(), lost = Math.round(Math.max(M.lostShare(), s.lostShare || 0) * 100);
    const line = (a, v, c = '') => `<div class="line ${c}"><span>${a}</span><b>${v}</b></div>`, go = (k, to) => to - s[k] > 4 ? '<em class="up">▲ đang tăng</em>' : s[k] - to > 4 ? '<em class="dn">▼ đang giảm</em>' : '<em>giữ nguyên</em>';
    const why = { happy: lost > 12 ? `${lost} trên 100 khách bỏ về vì đông, cần thêm người` : M.rate('p') > 1.15 ? 'Giá đang cao so với hàng' : s.q < 40 ? 'Hàng chưa đủ tốt' : 'Khách vui thì tới đông hơn', q: 'Hàng tốt bán được giá, nhưng nhập đắt hơn', mood: M.rate('g') < .97 ? 'Lương đang thấp' : 'Nhân viên vui thì bán nhanh hơn' };
    return sheet('Sổ thu chi', `<div class="led">${line('Đang có', fmt(s.money))}${line('Từ giờ tới tối bán thêm khoảng', '+' + fmt(b.more), 'pos')}${line('Nhập hàng', '−' + fmt(b.goods + b.more * D.GOODS), 'neg')}${line(`Lương ${M.crewCount()} người`, '−' + fmt(b.wages), 'neg')}${line('Mặt bằng, điện nước', '−' + fmt(b.land), 'neg')}${n ? '' : line('Thuế', '−' + fmt(b.tax), 'neg')}${b.loans ? line('Trả nợ', '−' + fmt(b.loans), 'neg') : ''}${line('Sau tối nay còn khoảng', fmt(Math.max(0, b.end)), 'big ' + (b.end < 0 ? 'neg' : ''))}</div>
    ${b.end < 0 ? '<div class="chip bad"><span class="m"><b class="t">Tối nay có thể thiếu tiền</b>Khoan mở tiệm hay nâng cấp cho tới sáng mai.</span></div>' : ''}
    ${n || s.loans.length ? `<div class="chip b"><span class="m">${n ? `<span class="line"><span>${n} ngày nữa đóng thuế</span><b>khoảng ${fmt(b.tax)}</b></span>` : ''}${s.loans.map(x => `<span class="line"><span>${x.due > s.day ? `${x.due - s.day} ngày nữa trả nợ` : 'Tối nay trả nợ'}</span><b>${fmt(x.n)}</b></span>`).join('')}</span></div>` : ''}
    ${s.hist.length ? `<div class="chart" role="img" aria-label="Lãi các ngày qua: ${s.hist.map(fmt).join(', ')}">${s.hist.map((v, i) => `<span><small>${v > 9999 || v < -9999 ? Math.round(v / 1000) + 'k' : fmt(v)}</small><i class="${v < 0 ? 'r' : ''}" style="height:${Math.max(4, Math.abs(v) / max * 54)}px"></i><small>Ngày ${s.day - s.hist.length + i}</small></span>`).join('')}</div>` : ''}
    ${METER.map(([k, i, name]) => `<div class="row"><span class="big1">${i}</span><div class="m"><b>${name} ${Math.round(s[k])}</b>${bar(s[k], tone(s[k]))}<small>${why[k]}</small></div>${k === 'q' ? '' : go(k, t[k])}</div>`).join('')}
    <h3>Trung tâm đang đi theo hướng</h3><div class="dirs">${Object.entries(DIR).map(([k, d]) => { const v = s.dir[k], lv = DIR_AT.filter(x => v >= x).length, next = DIR_AT[lv]; return `<div class="${l.lvl && l.id === k ? 'on' : ''}" style="--c:${d.col[0]}"><b>${d.icon} ${d.name}</b>${bar(next ? v / next * 100 : 100)}<small>${l.id === k && l.lvl ? `Cấp ${lv}: ${d.perk(lv)}` : next ? `${v}/${next} điểm` : 'Đủ cấp'}</small></div>`; }).join('')}</div>
    ${s.temp.length ? `<p class="c mut">Đang có hiệu lực: ${s.temp.map(e => Object.entries(e.e).map(([k, v]) => `${{ p: 'giá bán', t: 'lượng khách', s: 'tiền hàng', g: 'lương' }[k]} ${pct(v)}`).join(', ') + ` (còn ${e.left} ngày)`).join('; ')}</p>` : ''}`, { num: `Ngày ${s.day}` });
  },
  /** Bảng xếp hạng 10 trung tâm trong thành phố: đích của cả game, và cũng là màn giới thiệu lúc mới vào. */
  journey() {
    const s = S.s, b = s.beat, need = s.goal?.need, v = M.value(), r = M.rival(), days = s.goal ? s.goal.day - s.day + 1 : 0;
    const row = i => { const x = D.RIVALS[i], done = i < b, next = i === b, p = x.open && D.PARTS[x.open]; return `<div class="rung ${done ? 'past' : next ? 'next' : ''}"><b class="no">${D.RIVALS.length - i + (done ? 1 : 0)}</b><img src="${face(x)}" alt=""><span class="m"><b>${x.name}</b><small>${done ? 'Đã vượt' : next ? `“${x.say}”` : p && !M.has(x.open) ? `${p.icon} Vượt qua thì mở ${p.name}` : ''}</small></span><span class="n">${done ? '✓' : big$(M.rivalValue(i))}</span></div>`; };
    const me = `<div class="rung me2"><b class="no">${M.rank()}</b><img src="${pic('mgr' + s.mgr)}" alt=""><span class="m"><b>${esc(s.name)}</b>${r ? `${bar(climbed(), 'g')}<small>Còn thiếu ${big$(Math.max(0, need - v))} để vượt</small>` : '<small>Không còn ai ở trên bạn</small>'}</span><span class="n">${big$(v)}</span></div>`;
    const say = !r ? `Bạn là số 1 ${M.city()}. Mở chi nhánh để chinh phục thành phố tiếp theo.` : arg.intro ? `${M.city()} có 10 trung tâm thương mại. Bạn đang đứng thứ ${M.rank()}. <b>Leo lên số 1!</b>` : `Cổ đông hẹn bạn vượt ${r.name} ${days > 1 ? `trong ${days} ngày nữa` : 'tối nay'}.`;
    return sheet(arg.intro ? 'Mục tiêu của bạn' : `Xếp hạng ${M.city()}`, `<p class="c lead">${say}</p><div class="ladder">${D.RIVALS.map((_, i) => i).filter(i => i >= b).reverse().map(row).join('')}${me}${D.RIVALS.map((_, i) => i).filter(i => i < b).reverse().map(row).join('')}</div><p class="c mut">Xếp theo giá trị công ty: tiền mặt cộng với tiệm, tầng và mọi thứ bạn đã mua.</p>`, { foot: arg.intro ? btn('close', r ? `Bắt đầu, vượt ${r.name}` : 'Vào chơi') : !r ? btn('askBranch', 'Chọn thành phố mới') : '' });
  },
  /** Mèo vàng đãi món mới: chọn một trong ba. */
  dish() {
    const l = S.s.luck.pick; if (!l) return '';
    return sheet('Chọn một món mới', `<p class="c mut">Mèo vàng gom đủ lượt mua rồi. Món được giữ mãi, kể cả khi sang chi nhánh.</p>${l.map(([id, k], i) => { const g = Math.round(M.dishGain(id, k)); return `<button class="opt dsh" data-a="takeDish" data-i="${i}"><img src="${front(id)}" alt=""><span><b>${DISH[id][k]}</b><small>${D.SHOP[id].name}</small><span class="fx"><i class="up">${KIND[k].icon} ${KIND[k].t}</i>${g >= 5 ? `<i>Lãi thêm khoảng ${fmt(g)}/ngày</i>` : ''}</span></span></button>`; }).join('')}`);
  },
  floors() {
    const s = S.s, g = goalOf(s), tabs = !M.has('fit') ? '' : `<div class="tabs two2"><button class="${arg.tab ? '' : 'on'}" data-a="fitTab" data-v="">Xây tầng</button><button class="${arg.tab ? 'on' : ''}" data-a="fitTab" data-v="1">Sửa sang sảnh</button></div>`;
    if (arg.tab) {
      const open = s.floors.map((f, i) => i).filter(i => s.floors[i].state === 'open'), fl = open.includes(arg.f) ? arg.f : open.includes(s.floor) ? s.floor : 0, f = s.floors[fl];
      return sheet('Xây dựng', `${tabs}${open.length > 1 ? `<div class="tabs">${open.map(i => `<button class="${i === fl ? 'on' : ''}" data-a="fitFloor" data-i="${i}">Tầng ${i + 1}</button>`).join('')}</div>` : ''}${FITS.map(k => { const c = M.fitCost(fl, k), has = f.fit[k]; return `<div class="row"><img class="fit" src="${pic(FIT[k].img)}" alt=""><div class="m"><b>${FIT[k].name}</b><small>${FIT[k].t}${has ? '' : `. ${payback(c, M.fitGain(fl, k))}`}</small></div>${has ? '<span class="n pos">✓ Đã có</span>' : btn('buyFit', cost(c), 's ' + can(c), `data-id="${k}" data-f="${fl}" aria-label="Sắm ${FIT[k].name}"`)}</div>`; }).join('')}`, { num: T(fl) });
    }
    return sheet('Xây dựng', `${tabs}<div class="chip p"><span class="m"><b class="t">${g.v}/${g.goal} tiệm · ${g.text}</b>${bar(100 * g.v / g.goal)}</span></div>` + s.floors.map((f, i) => {
      const n = f.units.filter(Boolean).length, w = f.state === 'none' ? M.floorLock(i) : '';
      return `<div class="row ${f.state === 'none' && w ? 'off' : f.state === 'build' || (f.state === 'none' && !w) ? 'hot' : ''}"><span class="tnum big">${T(i)}</span><div class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${f.state === 'open' ? `${n}/${D.UNITS} tiệm đang mở` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || 'Sẵn sàng xây'}</small>${f.state === 'build' ? bar(100 * (1 - f.left / f.total)) : ''}</div>${f.state === 'open' ? n < D.UNITS ? btn('seeEmpty', 'Mở tiệm', 's w', `data-f="${i}"`) : '<span class="n pos">Kín tiệm</span>' : f.state === 'build' ? `<span class="n">${left(f.left)}</span>` : w ? `<span class="n">${cost(D.FLOORS[i].cost)}</span>` : btn('buildAt', cost(D.FLOORS[i].cost), 's ' + can(D.FLOORS[i].cost), `data-i="${i}" aria-label="Xây tầng ${i + 1}"`)}</div>`;
    }).reverse().join(''), { foot: M.branchReady() ? btn('askBranch', 'Chọn thành phố mới') : '' });
  },
  build() {
    const i = arg.i, d = D.FLOORS[i], sel = arg.theme;
    return sheet('Xây tầng mới', `<div class="grid">${Object.entries(D.THEMES).filter(([k]) => k !== 'market').map(([k, t]) => `<button class="tile ${k === sel ? 'sel' : ''}" data-a="theme" data-t="${k}" aria-pressed="${k === sel}"><div class="pic"><img src="${front(t.shops[0].id)}" alt=""></div><span class="t">${t.name}</span><small class="mut">${t.perk}</small></button>`).join('')}</div><p class="c">🕒 Xây trong ${d.time} giây · ${D.UNITS} mặt bằng quanh giếng trời</p>${warn(d.cost)}`, { num: T(i), back: arg.from, foot: btn('doBuild', `${C} Xây ngay · ${fmt(d.cost)}`, can(d.cost)) });
  },
  open() {
    const fl = S.s.floor, f = S.s.floors[fl], tab = arg.t || f.theme, sel = D.SHOP[arg.id];
    return sheet('Mở cửa hàng', `<div class="tabs">${Object.entries(D.THEMES).sort(([a], [b]) => (b === f.theme) - (a === f.theme)).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-a="shopTab" data-t="${k}">${t.name} ${M.has('invest') ? trend(M.heat(k)) : ''}</button>`).join('')}</div><p class="c mut">${D.THEMES[tab].perk}. Tiệm hợp hàng xóm thì cả hai bán đắt hơn.</p>
    <div class="grid">${D.THEMES[tab].shops.map(d => { const has = f.units.some(u => u && u.id === d.id), c = M.shopCost(fl, d.id), fit = [arg.i - 2, arg.i + 2].some(k => f.units[k] && D.likes(d.id).includes(f.units[k].id)), hot = D.CITY[S.s.cityId].hot?.includes(d.id); return `<button class="tile ${has ? 'lock' : ''} ${fit && !has ? 'fit' : ''} ${arg.id === d.id ? 'sel' : ''}" data-a="pickShop" data-id="${d.id}" ${has ? 'data-off="Tầng này đã có tiệm đó"' : ''}><div class="pic"><img src="${front(d.id)}" alt="">${fit && !has ? '<em>♥ Hợp hàng xóm</em>' : hot && !has ? '<em>★ Đang chuộng</em>' : ''}</div><span class="t">${d.name}</span><small class="mut">${has ? '' : `Lãi khoảng ${fmt(M.planNet(fl, d.id))} một ngày`}</small><span class="n">${has ? 'Đã mở' : cost(c)}</span></button>`; }).join('')}</div>`, { num: T(fl), foot: sel ? `<p class="c">${payback(M.shopCost(fl, sel.id), M.planNet(fl, sel.id))} Hợp với ${D.likes(sel.id).map(x => D.SHOP[x].name).join(', ')}.</p>` + warn(M.shopCost(fl, sel.id)) + btn('doOpen', `${C} Mở ${sel.name} · ${fmt(M.shopCost(fl, sel.id))}`, can(M.shopCost(fl, sel.id))) : '<p class="c mut">Chọn một tiệm để mở</p>' });
  },
  shop() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const d = D.SHOP[u.id], R = D.ROOMS[u.id], c = M.crewCost(u, fl), next = R.crew[u.crew], w = M.wage(u, fl), p = M.price(u, fl), g = M.goods(u, fl);
    return sheet(d.name, `<div class="stats"><div><b>${fmt(p)}</b>Giá mỗi món</div><div><b>${fmt(g)}</b>Tiền nhập lại</div><div><b class="${u.last && u.last * (1 - g / p) < u.crew * w ? 'neg' : 'pos'}">${u.last ? fmt(u.last * (1 - g / p) - u.crew * w) : '…'}</b>Lãi hôm qua</div></div>
    <div class="row"><img class="pf big" src="${W.portrait(u.id, Math.min(u.crew, 2))}" alt=""><div class="m"><b>${u.crew} người đang làm</b><small>Mỗi người lương ${fmt(w)} một ngày.${next ? ` Thêm người thì bán nhanh hơn, ít khách bỏ về.` : ' Tiệm đã đủ người.'}</small>${u.crew > 1 ? '<button class="txt" data-a="fire">Cho một người nghỉ</button>' : ''}</div>${next ? btn('hireCrew', cost(c), 's ' + can(c), `aria-label="Tuyển ${next.title}"`) : ''}</div>
    ${D.UPGRADES.map(g => { const k = u.up[g.id], c = M.upCost(u, g.id, fl), max = k >= D.UP_MAX; return `<div class="row"><img src="${pic(g.icon)}" alt=""><div class="m"><b>${g.name}</b><small>${g.desc}</small><div class="seg">${Array.from({ length: D.UP_MAX }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div></div>${btn('up', max ? 'Tối đa' : cost(c), 's ' + (max ? 'no' : can(c)), `data-id="${g.id}" aria-label="Nâng cấp ${g.name}"`)}</div>`; }).join('')}
    ${S.s.menu[u.id]?.length ? `<div class="chip"><span class="m"><b class="t">Món mới</b>${S.s.menu[u.id].map(k => `${KIND[k].icon} ${DISH[u.id][k]}`).join(', ')}</span></div>` : ''}${pairNote(fl, arg.i)}
    <div class="row"><div class="m"><b>Bán lại tiệm này</b><small>${M.has('invest') ? `${D.THEMES[d.theme].name} đang ${heatWord(M.heat(d.theme))}. ` : ''}Mở mới ở đây tốn ${fmt(M.shopCost(fl, u.id))}.</small></div>${btn('ask', cost(M.resale(u, fl)), 's w', `aria-label="Bán lại ${d.name}"`)}</div>`, { num: T(fl) }) + (arg.sure ? ask(`Bán lại ${d.name}?`, `Bạn nhận ${fmt(M.resale(u, fl))} xu. Nâng cấp và người của tiệm này sẽ mất theo.`, 'Bán lại', 'sellShop') : '');
  },
  shops() {
    const s = S.s, fl = arg.f ?? (s.floors[s.floor].state === 'open' ? s.floor : 0), f = s.floors[fl], sel = f.units[arg.sel] ? arg.sel : null, u = sel === null ? null : f.units[sel], mates = u ? D.likes(u.id) : [], extra = Math.round(M.pairBonus() * 100);
    const cell = i => { const x = f.units[i]; return `<button class="slot ${i === sel ? 'sel' : ''} ${x ? '' : 'empty'} ${x && mates.includes(x.id) ? 'fit' : ''}" data-a="cell" data-i="${i}" data-f="${fl}" aria-label="${x ? D.SHOP[x.id].name : 'Ô trống'}">${x ? `<img src="${front(x.id)}" alt=""><span>${D.SHOP[x.id].name}<small class="net ${M.shopNet(x, fl) < 0 ? 'neg' : 'pos'}">${signed(M.shopNet(x, fl))}/ngày</small></span>` : '<b aria-hidden="true">+</b><span>Trống</span>'}</button>`; };
    const col = side => `<div class="col"><h3>${side ? 'Dãy phải' : 'Dãy trái'}</h3>${Array.from({ length: D.UNITS / 2 }, (_, k) => { const i = k * 2 + side; return cell(i) + (k < D.UNITS / 2 - 1 ? `<i class="link ${M.partners(fl, i).includes(i + 2) ? 'on' : ''}" aria-hidden="true">♥</i>` : ''); }).join('')}</div>`;
    return sheet('Cửa hàng', `<div class="tabs">${s.floors.map((x, i) => x.state === 'open' ? `<button class="${i === fl ? 'on' : ''}" data-a="mapFloor" data-i="${i}">Tầng ${i + 1}</button>` : '').join('')}</div>
    <div class="chip p"><span class="m">${u ? `<b class="t">${D.SHOP[u.id].name} hợp với ${mates.map(x => D.SHOP[x].name).join(', ')}</b>Chạm ô khác để đổi chỗ, không mất tiền.` : `<b class="t">${M.pairsOn(fl).length} cặp đang hợp nhau</b>Hai tiệm hợp nhau đứng sát nhau thì cả hai bán đắt hơn ${extra}%. Chạm một tiệm để đổi chỗ, chạm ô trống để mở tiệm.`}</span></div>
    <div class="map">${col(0)}${col(1)}</div>`, { num: T(fl), foot: u ? btn('seeShop', `Vào ${D.SHOP[u.id].name}`, '', `data-f="${fl}" data-i="${sel}"`) : '' });
  },
  /** Đầu tư: công ty đáng giá bao nhiêu so với mục tiêu, thị trường đang ra sao, và tiền đang nằm ở đâu. */
  invest() {
    const s = S.s, v = M.value(), r = M.rival(), n = s.mk.news, mine = M.stocks(), put = s.mk.bets.reduce((a, b) => a + b.n, 0); s.seenNews = s.day;
    return sheet('Đầu tư', `<div class="led"><div class="line"><span>Giá trị công ty</span><b>Hạng ${M.rank()}</b></div><b class="val">${fmt(v)}</b>${bar(climbed(), 'g')}${r ? `<div class="line"><span>Vượt ${r.name}</span><b>${big$(s.goal.need)}</b></div>` : ''}</div>
    ${s.mk.season ? `<div class="chip ${s.mk.season.dir > 0 ? 'p' : 'bad'}"><span class="m"><b class="t">${s.mk.season.dir > 0 ? '🎉 Mùa lễ, giá bán cao hơn' : '🌧️ Mùa ế, giá bán thấp hơn'}</b>Còn ${s.mk.season.left} ngày.</span></div>` : ''}
    ${n ? `<div class="chip ${n.dir > 0 ? 'p' : 'bad'}"><span class="m"><b class="t">📰 ${K.CO[n.k].of} có thể ${n.dir > 0 ? 'lên giá ▲' : 'xuống giá ▼'}</b>${n.t}.</span></div>` : ''}
    <h3>Cổ phiếu</h3>${K.KEYS.map(k => { const c = K.CO[k], h = s.mk.co[k].hist, q = M.quote(k), was = h.at(-2) || q, d = Math.round((q / was - 1) * 100), own = s.mk.hold[k], w = M.held(k), lot = M.lotSize(k), gain = own ? Math.round((w / own.cost - 1) * 100) : 0;
      return `<div class="stk"><span class="big1">${c.icon}</span><div class="m"><b>${c.name}</b><small>${own ? `Đang giữ ${fmt(w)} <b class="${gain < 0 ? 'neg' : 'pos'}">${gain < 0 ? 'lỗ' : 'lời'} ${Math.abs(gain)}%</b>` : c.of}</small></div>${spark(h)}<span class="q"><b>${String(q).replace('.', ',')}</b><small class="${d < 0 ? 'neg' : d ? 'pos' : ''}">${d < 0 ? '▼' : d ? '▲' : ''} ${Math.abs(d)}%</small></span><div class="two">${own ? btn('sellStk', 'Bán hết', 's w', `data-k="${k}"`) : ''}${btn('buyStk', lot ? `Mua ${fmt(lot)}` : 'Mua', `s ${n?.k === k && n.dir > 0 ? '' : 'w'} ${lot ? '' : 'no'}`, `data-k="${k}" aria-label="Mua ${c.name}"`)}</div></div>`; }).join('')}
    <p class="c mut">Giá đổi sau mỗi tối. ${mine > 0 ? `Tối nay nhận khoảng ${fmt(mine * K.DIVIDEND)} xu cổ tức.` : 'Giữ cổ phiếu thì mỗi tối nhận một ít cổ tức.'} Phí mua và bán ${Math.round(K.FEE * 100)}%.</p>
    ${put ? `<h3>Đang hùn vốn</h3>${s.mk.bets.map(b => `<div class="row"><span class="m"><b>${K.DEALS[b.id].t}</b><small>Góp ${fmt(b.n)}, thắng nhận ${fmt(b.n * b.up)} · ${b.due > s.day ? `còn ${b.due - s.day + 1} ngày` : 'tối nay biết kết quả'}</small></span></div>`).join('')}` : ''}`, { num: `Ngày ${s.day}` });
  },
  book() {
    const tabs = `<div class="tabs two2"><button class="${arg.tab ? '' : 'on'}" data-a="fitTab" data-v="">Khách quý</button><button class="${arg.tab ? 'on' : ''}" data-a="fitTab" data-v="1">Món mới ${M.dishCount()}/${DISHES}</button></div>`;
    if (arg.tab) return sheet('Sổ mèo', `${tabs}<p class="c mut">${M.luckReady() ? 'Mèo vàng ở tầng 1 đang có món mới cho bạn.' : `Còn ${S.s.luck.need - S.s.luck.n} lượt mua nữa thì mèo vàng cho món mới.`}</p>${Object.entries(DISH).sort(([a], [b]) => (S.s.menu[b]?.length || 0) - (S.s.menu[a]?.length || 0)).map(([id, l]) => `<div class="row"><img src="${front(id)}" alt=""><div class="m"><b>${D.SHOP[id].name}</b><small>${l.map((t, k) => M.knows(id, k) ? `<span class="has">${KIND[k].icon} ${t}</span>` : '<span class="hid">???</span>').join(' ')}</small></div></div>`).join('')}`, { num: `${M.dishCount()}/${DISHES}` });
    const s = S.s, n = M.bookCount(), pct = Math.round((M.bookBonus() - 1) * 100);
    return sheet('Sổ mèo', `${tabs}<div class="chip p"><span class="m"><b class="t">${n}/${D.GUESTS.length} khách quý · bán đắt hơn ${pct}%</b>Mở đúng tiệm họ thích thì cuối ngày khách quý tự ghé. Khách càng vui thì họ càng dễ tới. Ô viền vàng là mèo có thể ghé tầng này.</span></div>
    <div class="book">${D.GUESTS.map(g => { const h = s.book[g.id] || 0, want = g.need.map(x => D.SHOP[x].name).join(' + '), where = g.city === undefined ? '' : `<small class="city">Chỉ ở ${D.CITY[g.city].name}</small>`; return `<div class="card2 ${h ? '' : 'no'} ${!h && M.guestSpot(s.floor, g) >= 0 ? 'near' : ''}"><img src="${W.guestPortrait(g)}" alt=""><b>${h ? g.name : '???'}</b><small>${g.need.length > 1 ? '♥ ' : ''}${want}</small>${where}${h ? `<span class="hearts">${'♥'.repeat(h)}${'♡'.repeat(D.GUEST_HEARTS - h)}</span>` : ''}</div>`; }).join('')}</div>`, { num: `${n}/${D.GUESTS.length}` });
  },
  branch() {
    const s = S.s;
    return sheet('Chi nhánh tiếp theo ở đâu?', `<p class="c mut">Mall mới xây từ tầng 1, khách trả giá cao hơn. Sổ mèo đi theo bạn.</p>${D.CITY.map((c, i) => { if (i === s.cityId) return ''; const cats = D.GUESTS.filter(g => g.city === i), got = cats.filter(g => s.book[g.id]).length; return `<button class="row" data-a="pickCity" data-i="${i}"><span class="m"><b>${c.name}</b><small>${c.perk}</small>${cats.length ? `<small class="faces">${cats.map(g => `<img class="${s.book[g.id] ? '' : 'no'}" src="${W.guestPortrait(g)}" alt="">`).join('')} ${got}/${cats.length} mèo riêng</small>` : ''}</span><span class="n" aria-hidden="true">›</span></button>`; }).join('')}`, { back: true }) + (arg.sure ? ask(`Mở chi nhánh ở ${D.CITY[arg.city].name}?`, 'Mall hiện tại sẽ đóng lại. Tiền, tầng, tiệm và cổ phiếu làm lại từ đầu.', 'Mở chi nhánh', 'branch') : '');
  },
  gift() {
    const n = M.giftDay();
    return sheet('Quà hôm nay', `<div class="days">${[1, 2, 3, 4, 5, 6, 7].map(k => `<div class="day ${k < n ? 'got' : k === n ? 'now' : ''}"><b>Ngày ${k}</b><img src="${pic(k === 7 ? 'cat7' : 'i_gift')}" alt=""><small>${k < n ? '✓' : k === 7 ? 'Mèo quà' : fmt(M.giftCoins(k))}</small></div>`).join('')}</div><p class="c mut">Vào mỗi ngày thì quà lớn dần. Ngày thứ 7 có thêm một khách quý mới vào sổ.</p>`, { foot: btn('claim', `Nhận ${C} ${fmt(M.giftCoins(n))}`) });
  },
  settings() {
    const s = S.s, sw = (k, t, d) => `<label class="row"><span class="m"><b>${t}</b><small>${d}</small></span><input type="checkbox" switch role="switch" data-a="${k}" data-on="${k}"></label>`;
    return sheet('Cài đặt', `${sw('sound', 'Âm thanh', 'Nhạc bạn đang nghe vẫn phát tiếp')}${sw('calm', 'Giảm chuyển động', 'Bớt trượt, lắc và nhún trên màn hình')}
    <div class="row wrap"><span class="m"><b>Cỡ chữ</b></span><div class="tabs">${TEXT.map(([v, t]) => `<button class="${(s.text || 0) === v ? 'on' : ''}" data-a="text" data-v="${v}" aria-pressed="${(s.text || 0) === v}">${t}</button>`).join('')}</div></div>
    <button class="row" data-a="help"><span class="m"><b>Cách chơi</b><small>Xem lại các thao tác và mục tiêu</small></span><span class="n" aria-hidden="true">›</span></button>
    <div class="row"><span class="m"><b>Thêm vào màn hình chính</b><small>Trong Safari, bấm Chia sẻ rồi chọn “Thêm vào MH chính”.</small></span></div>${btn('ask', 'Chơi lại từ đầu', 'w d')}<p class="c mut">Chi nhánh ${s.branch} · ${M.city()}. Bản thử 1.4. Game tự lưu trên máy này.</p>`) + (arg.sure ? ask('Xoá toàn bộ tiến trình?', `Bạn sẽ mất ${esc(s.name)} với ${M.shopCount()} tiệm. Không lấy lại được.`, 'Xoá', 'wipe') : '');
  },
  help() {
    const l = [['cat7', 'Leo lên hạng 1', 'Thành phố có 10 trung tâm. Giá trị công ty của bạn cao hơn ai thì vượt người đó. Lên hạng 1 thì mở chi nhánh ở thành phố khác.'], ['i_task', 'Xem thẻ ở cuối màn hình', 'Dòng trên là đối thủ cần vượt. Dòng dưới là việc nên làm ngay.'], ['i_mall', 'Trung tâm tự chạy', 'Khách tự vào mua, tiền tự về ví. Bạn dùng tiền đó mở tiệm, tuyển người và xây tầng.'], ['i_report', 'Ra quyết định', 'Thỉnh thoảng có tình huống với 3 hoặc 4 lựa chọn. Thiếu tiền thì vẫn chọn được, phần thiếu thành khoản vay.'], ['goods', 'Giữ dòng tiền', `Mỗi tối trả lương, tiền nhập hàng và mặt bằng, ${D.TAX_EVERY} ngày đóng thuế một lần. Để yên không mở thêm thì sẽ lỗ dần.`], ['i_gift', 'Lên hạng thì có thêm trò', 'Hạng 9 có mèo vàng và Sổ mèo, hạng 8 được sửa sang sảnh, hạng 7 được mua cổ phiếu.'], ['i_lift', 'Đi lại', 'Kéo để đi quanh tầng, chụm hai ngón hoặc chạm đúp để phóng. Nút ×1 ở trên để tua nhanh.']];
    return sheet('Cách chơi', l.map(([i, t, d]) => `<div class="row"><img src="${pic(i)}" alt=""><div class="m"><b>${t}</b><small>${d}</small></div></div>`).join('') + '<p class="c mut">Khi mở bảng, mall đứng yên chờ bạn.</p>', { back: true, foot: btn('journey', 'Xem bảng xếp hạng') });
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

// ---------- chữ và hình cho phần đầu tư ----------
const signed = n => `${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}`;
const trend = v => v > 1.06 ? '<b class="pos">▲</b>' : v < .94 ? '<b class="neg">▼</b>' : '';
const heatWord = v => v > 1.06 ? 'được chuộng nên bán được giá' : v < .94 ? 'ế nên bán không được giá' : 'ở mức thường';
const payback = (n, net) => net > 0 ? `Hoàn vốn sau khoảng ${fmt(Math.ceil(n / net))} ngày.` : 'Lúc này mở ra là lỗ.';
/** Biểu đồ nhỏ giá những ngày qua. */
function spark(h) { const a = Math.min(...h), b = Math.max(...h), pt = h.map((v, i) => [h.length > 1 ? 3 + i * 58 / (h.length - 1) : 32, 29 - (b > a ? (v - a) / (b - a) : .5) * 26]), up = h.at(-1) >= h[0], c = up ? '#0A7557' : '#C22F45', e = pt.at(-1); return `<svg class="spark" viewBox="0 0 64 32" aria-hidden="true"><polyline points="${pt.map(p => p.map(x => x.toFixed(1)).join()).join(' ')}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="3" fill="${c}"/></svg>`; }
/** Nhắc khi mua xong thì tối nay không đủ trả hoá đơn. */
function warn(n) { const s = S.s, b = M.forecast(); return s.money >= n && b.end - n < 0 ? `<p class="c neg">Mua xong thì tối nay thiếu khoảng ${fmt(n - b.end)} xu.</p>` : ''; }
// ---------- xử lý bấm nút ----------
function act(r, good) { if (!r.ok) { play('bad'); toast(r.msg); return false; } play(good || 'good'); return true; }
const A = {
  close, home() { close(); W.home(); }, out() { goOut(); }, upgrades(d) { open('shop', { i: +d.i }); }, cash() { open('cash'); }, speed() { S.s.speed = S.s.speed % 3 + 1; M.save(); }, pick(d) { if (performance.now() - askedAt < 450) return; pickOne(+d.i); }, fire() { if (act(M.fireCrew(S.s.floor, arg.i), 'tap')) toast('Đã cho một người nghỉ. Nhân viên khác hơi buồn.'); }, hireCrew() { const u = S.s.floors[S.s.floor].units[arg.i], t = D.ROOMS[u.id].crew[u.crew]?.title; if (act(M.hireCrew(S.s.floor, arg.i))) { toast(`${t} bắt đầu làm việc!`); } }, shopTab(d) { arg.t = d.t; arg.id = null; }, journey() { open('journey'); }, claimJob(d) { const r = M.claimJob(d.id); if (act(r, 'coin')) { toast(`Nhận thưởng ${fmt(r.coins)} xu`); } },
  /** Đưa thẳng tới chỗ làm được việc đang ghi trên thẻ định hướng. */
  async doNext() {
    const s = S.s, n = M.nextStep(); if (!n) return; const fl = n.fl ?? [s.floor, ...s.floors.keys()].find(i => s.floors[i].state === 'open' && s.floors[i].units.includes(null));
    if (n.go === 'open') { if (fl !== s.floor) await ride(fl); W.focusUnit(n.i); return open('open', { i: n.i, id: n.id, t: D.SHOP[n.id].theme }); }
    if (n.go === 'up') return A.seeShop({ f: fl, i: n.i, up: 1 });
    if (n.go === 'crew') { const l = s.floors.flatMap((f, k) => f.units.map((u, i) => ({ k, i, u }))).filter(x => x.u && x.u.crew < 3).sort((a, b) => (b.u.lost || 0) - (a.u.lost || 0))[0]; return l ? A.seeShop({ f: l.k, i: l.i, up: 1 }) : open('shops'); }
    if (n.go === 'shop') return fl === undefined ? open('floors') : A.seeEmpty({ f: fl });
    if (n.go === 'fit') return open('floors', { tab: 1, f: n.fl }); if (n.go === 'build') return open('floors'); if (n.go === 'pair') return open('shops', { f: fl, sel: n.i }); if (n.go === 'branch') return A.askBranch();
    if (n.go !== 'cat') return open(n.go); if (s.floor) await ride(0); W.home(); onWorldTap('cat');
  },
  fitTab(d) { arg.tab = d.v; }, fitFloor(d) { arg.f = +d.i; }, async buyFit(d) { const f = +d.f; if (!act(M.buyFit(f, d.id))) return; close(); if (f !== S.s.floor) await ride(f); if (S.fresh) S.fresh.t = 0; W.home(); },
  takeDish(d) { const r = M.takeDish(+d.i); if (!act(r)) return; close(); toast(`${D.SHOP[r.id].name} có món mới: ${r.name}`); }, help() { open('help', { from: 'settings' }); }, grab() { big = !big; $('#panel .sheet').classList.toggle('big', big); lastHtml = ''; },
  lift() { open('lift'); }, goto(d) { ride(+d.i); }, settings() { open('settings'); }, shops() { open('shops'); }, askBranch() { open('branch', { from: 'floors' }); }, pickCity(d) { arg.city = +d.i; arg.sure = true; },
  book() { open('book'); }, invest() { open('invest'); },
  buyStk(d) { const r = M.buyStock(d.k); act(r, 'coin'); },
  sellStk(d) { const r = M.sellStock(d.k); if (act(r, 'coin')) toast(`Bán ${K.CO[d.k].name} được ${fmt(r.n)}, ${r.gain < 0 ? 'lỗ' : 'lời'} ${fmt(Math.abs(r.gain))} xu`); },
  async sellShop() { const f = S.s.floor, i = arg.i, u = S.s.floors[f].units[i]; if (M.shopCount() < 3) { arg.sure = false; play('bad'); return toast('Cần giữ lại ít nhất 2 tiệm'); } await goOut(); const r = M.sellShop(f, i); if (act(r, 'coin')) toast(`Đã bán lại ${D.SHOP[u.id].name}, nhận ${fmt(r.n)} xu`); }, mapFloor(d) { arg.f = +d.i; arg.sel = null; },
  cell(d) { // chạm một ô trên sơ đồ: chọn, đổi chỗ, hoặc mở tiệm vào ô trống
    const f = +d.f, i = +d.i, units = S.s.floors[f].units, from = units[arg.sel] ? arg.sel : null;
    if (from === null) { if (units[i]) { arg.f = f; arg.sel = i; } else A.seeEmpty({ f, i }); return; }
    if (from !== i) { const before = M.pairsOn(f).length; if (act(M.swap(f, from, i))) { const gain = M.pairsOn(f).length - before; if (gain > 0) toast(`Thêm ${gain} cặp hợp nhau!`); } } arg.sel = null; },
  async arrange(d) { const f = S.s.floor, i = +d.i; await goOut(); open('shops', { f, sel: i }); },
  claim() { const r = M.claimGift(); if (!r.ok) return close(); play('coin'); close(); toast(`Nhận ${fmt(r.coins)} xu quà ngày ${r.n}`); if (r.guest) greetNew(r.guest); },
  branch() { if (M.newBranch(arg.city).ok) { M.warm(); close(true); queue.length = 0; W.home(); play('good'); toast(`Chào mừng đến ${M.city()}! Chi nhánh ${S.s.branch} khai trương.`); M.save(); open('journey', { intro: 1 }); } },
  build() { open('floors'); },
  buildAt(d) { const i = +d.i, w = M.floorLock(i); if (w) { play('bad'); return toast(w); } const used = S.s.floors.map(f => f.theme); open('build', { i, from: view === 'floors' && 'floors', theme: Object.keys(D.THEMES).find(k => k !== 'market' && !used.includes(k)) || 'food' }); },
  theme(d) { arg.theme = d.t; }, doBuild() { const i = arg.i; if (act(M.buildFloor(i, arg.theme))) { i === S.s.floor ? close() : ride(i); } },
  pickShop(d) { if (d.off) { play('bad'); return toast(d.off); } arg.id = d.id; },
  doOpen() { const { i, id } = arg; if (act(M.openShop(S.s.floor, i, id))) { if (view === 'open') close(); W.focusUnit(i); toast(`${D.SHOP[id].name} đã khai trương!`); } },
  up(d) { act(M.upgrade(S.s.floor, arg.i, d.id)); },
  async seeShop(d) { const f = +d.f, i = +d.i; close(); if (f !== S.s.floor) await ride(f); await visit(i); if (d.up && S.room) open('shop', { i }); },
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
  for (const id of ['#hud', '#panel']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || busy || performance.now() - slidAt < 60 || (e.detail && from !== id.slice(1))) return; const a = b.dataset.a; if (!['doOpen', 'doBuild', 'up', 'pick'].includes(a)) play('tap'); A[a]({ ...b.dataset }); hud(true); put(true); });
  addEventListener('keydown', e => { if (view === 'ask' && '1234'.includes(e.key)) return $(`#panel .opt[data-i="${e.key - 1}"]`)?.click(); if (e.key === 'Escape' && view && view !== 'ask') { if (arg.sure) { arg.sure = false; put(true); } else close(); } });
  for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault());
  app.addEventListener('contextmenu', e => e.preventDefault());
}
export function onWorldTap(kind, i) {
  if (kind === 'shop') return visit(i); else if (kind === 'out') return goOut(); else if (kind === 'crew') { play('tap'); open('shop', { i: S.room.unit }); }
  else if (kind === 'empty') { play('tap'); open('open', { i }); }
  else if (kind === 'lift') { play('tap'); open('lift'); }
  else if (kind === 'cat') { play('tap'); const l = S.s.luck; if (!M.has('cat')) toast('Lên hạng 9 thì mèo vàng sẽ cho bạn món mới'); else if (l.pick) open('dish'); else toast(`Còn ${l.need - l.n} lượt mua nữa thì mèo vàng cho món mới`); }
  else if (kind === 'guest') { const c = S.crowd[S.s.floor].cats.find(c => c.id === i); if (c) { play('tap'); S.talk = { id: i, fl: S.s.floor, t: 0, text: M.thought(c) }; } }
  hud(true);
}
function greetNew(g) { play('good'); queue.push({ src: W.guestPortrait(g), t: `Mèo mới: ${g.name}!`, d: `Đã ghi vào Sổ mèo. Cả mall bán đắt hơn thêm ${Math.round(D.BOOK_NEW * 100)}%.` }); }
// ---------- ra quyết định ----------
let askedAt = 0, flashT = null;
function pickOne(i) {
  const s = S.s, was = { happy: s.happy, q: s.q, mood: s.mood }, r = M.decide(i); if (!r.ok) { play('bad'); return toast(r.msg); } play(r.up ? 'good' : 'coin'); gained = Math.abs(r.gain) >= 10 ? r.gain : 0; close();
  flashed = {}; for (const k in was) if (Math.abs(s[k] - was[k]) > .5) flashed[k] = s[k] - was[k]; clearTimeout(flashT); flashT = setTimeout(() => { flashed = {}; gained = 0; }, 4500);
  if (r.id === 'rankup') { const n = M.rival(); play('coin'); queue.push(n ? { emo: '🏆', t: `Hạng ${M.rank()} rồi! Tiếp theo: ${n.name}`, d: `Cần giá trị ${big$(s.goal.need)}. Cổ đông hẹn ${n.days} ngày.` } : { emo: '👑', t: `Số 1 ${M.city()}!`, d: 'Mở chi nhánh ở thành phố khác lúc nào cũng được.' }); }
  if (r.up) { const d = DIR[r.up.id]; queue.unshift({ emo: d.icon, t: r.up.lvl > 1 ? `${d.name} lên cấp ${r.up.lvl}!` : `Trung tâm thành “${d.name}”!`, d: `Sảnh vừa thay đổi. ${d.perk(r.up.lvl)}.` }); }
}
// tin vui hiện thành thẻ nhỏ ở trên, không chặn tay người chơi; mỗi lần một thẻ, chờ khi không mở bảng nào
const queue = []; let bannerT = null;
export function notify(type, data) {
  const s = S.s;
  if (type === 'floor') { play('good'); queue.push({ img: 'g_' + D.THEMES[s.floors[data].theme].shops[0].id, t: `Tầng ${data + 1} khánh thành!`, d: `${D.UNITS} mặt bằng đang chờ bạn khai trương.`, go: data }); }
  else if (type === 'day') { // cuối ngày chỉ báo khi có chuyện đáng nói
    if (data.guest) { if (data.guest.isNew) greetNew(data.guest.def); }
    if (data.season) queue.push(data.season > 0 ? { emo: '🎉', t: 'Mùa lễ bắt đầu!', d: `Cả khu bán được giá hơn trong ${K.SEASON.days} ngày.` } : { emo: '🌧️', t: 'Mùa ế bắt đầu', d: `Cả khu bán rẻ hơn trong ${K.SEASON.days} ngày. Giữ tiền trả hoá đơn nhé.` });
    for (const b of data.done) queue.push(b.win ? { emo: '🎉', t: `Hùn vốn thành công, nhận ${fmt(b.got)} xu`, d: `Lời ${fmt(b.got - b.n)} xu từ vụ “${K.DEALS[b.id].t}”.` } : { emo: '💸', t: `Hùn vốn thất bại, còn lại ${fmt(b.got)} xu`, d: `Mất ${fmt(b.n - b.got)} xu ở vụ “${K.DEALS[b.id].t}”.` });
    if (s.goal && s.goal.day - s.day === 2 && M.value() < s.goal.need) queue.push({ emo: '📊', t: `Còn 3 ngày để vượt ${M.rival().name}`, d: `Còn thiếu ${big$(s.goal.need - M.value())}.` });
    if (data.quit) queue.push({ emo: '👷', t: 'Một nhân viên nghỉ việc', d: `Người ở tiệm ${D.SHOP[data.quit.id].name} chán quá nên bỏ đi.` });
    else if (data.net < 0 && !(s.day - 1 < 3)) queue.push({ emo: '📉', t: `Ngày ${data.day} lỗ ${fmt(-data.net)} xu`, d: 'Chạm thẻ Ngày để xem tiền đi đâu.' });
  }
  else if (type === 'away') queue.push({ img: 'i_gift', t: 'Mừng bạn quay lại!', d: `Lúc bạn đi vắng, các tiệm kiếm được ${fmt(data)} xu.` });
}
function banner(q) {
  const b = $('#banner'), off = () => { clearTimeout(bannerT); bannerT = null; b.classList.remove('on'); b.inert = true; }; b.inert = false;
  b.innerHTML = `<button class="in" aria-label="Đóng thông báo">${q.emo ? `<span class="big1">${q.emo}</span>` : `<img src="${q.src || pic(q.img)}" alt="">`}<span class="m"><b class="t">${q.t}</b><small>${q.d}</small></span></button>${q.go > 0 && q.go !== S.s.floor ? '<button class="btn s">Lên xem</button>' : ''}`;
  b.querySelector('.in').onclick = off; const g = b.querySelector('.btn'); if (g) g.onclick = () => { off(); ride(q.go); }; b.classList.add('on'); bannerT = setTimeout(off, 7000);
}
/** Khi rảnh tay thì mở tình huống đang chờ, rồi tới các tin vui. */
export function flush() {
  if (view || busy || down) return; const s = S.s;
  if (s.ask) { if (!M.card()) { s.ask = null; return; } askedAt = performance.now(); $('#toast').classList.remove('on'); play('ready'); return open('ask'); }
  if (!bannerT && queue.length) banner(queue.shift());
}

// ---------- màn mở đầu ----------
export function splash(saved, start) {
  const c = $('#cover'); let mgr = 0, name = 'AOEN Mall';
  const first = () => {
    c.innerHTML = `<div class="splash"><h1 class="sign">AOEN Mall</h1><p class="slogan">Leo từ hạng 10 lên số 1 thành phố</p><div class="art"><img src="${pic('cherry')}" alt="" style="width:46%;left:-14%;bottom:6%"><img src="${pic('cherry')}" alt="" style="width:46%;right:-14%;bottom:6%;transform:scaleX(-1)"><img src="${pic('aoen')}" alt="" style="width:88%;left:6%"><img src="${pic('cat0')}" alt="" style="height:36%;left:6%;bottom:-5%"><img src="${pic('cat7')}" alt="" style="height:36%;right:6%;bottom:-5%;transform:scaleX(-1)"></div><button class="btn" id="go">Bắt đầu</button></div>`;
    $('#go').onclick = () => { play('good'); make(); };
  };
  const make = () => {
    c.style.background = 'var(--bg)'; const P = [['An', 'Quản lý khéo tay'], ['Bình', 'Quản lý cẩn thận']];
    c.innerHTML = `<form class="make"><h2>Bạn muốn vào vai ai?</h2><div class="grid">${P.map(([n, t], i) => `<button type="button" class="pick ${i ? '' : 'sel'}" data-m="${i}" aria-pressed="${!i}"><img src="${pic('mgr' + i)}" alt=""><span class="t">${n}</span><small class="mut">${t}</small></button>`).join('')}</div><label for="nm"><b class="t">Tên trung tâm thương mại</b></label><input id="nm" maxlength="16" value="${name}" autocomplete="off" enterkeyhint="done"><div class="chip"><img src="${pic('i_gift')}" alt=""><span class="m t">Vốn khởi nghiệp</span><span class="n" style="font-size:20px">${cost(D.START_MONEY)}</span></div><button class="btn">Khai trương</button></form>`;
    c.querySelectorAll('.pick').forEach(b => { b.onclick = () => { mgr = +b.dataset.m; c.querySelectorAll('.pick').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); }); play('tap'); }; });
    c.querySelector('form').onsubmit = e => { e.preventDefault(); name = $('#nm').value.trim() || 'AOEN Mall'; document.activeElement.blur(); M.newGame(mgr, name); M.warm(); M.save(); play('good'); done(); };
  };
  const done = () => { c.remove(); $('#hud').hidden = false; setSound(S.s.sound); look(); start(); hud(true); };
  saved ? done() : first(); // đã có mall thì vào thẳng chỗ đang chơi
}
