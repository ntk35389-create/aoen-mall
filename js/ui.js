// Toàn bộ bảng, nút và chữ. Trạng thái lấy từ sim.js, mỗi lần đổi thì vẽ lại chuỗi HTML.
import * as D from './data.js';
import * as M from './sim.js';
import * as W from './world.js';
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
const TALL = ['shop', 'build', 'open', 'stars'];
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
const COACH = ['Chạm vào một tiệm để vào xem bên trong.', 'Chạm bong bóng tiền phía trên tiệm để thu tiền.', 'Tiệm đang kéo cửa cuốn thì chạm vào để khai trương.', 'Bấm thẻ sao ở trên để xem mục tiêu của tầng.', 'Tầng này đủ 2 sao rồi! Bấm Xây dựng để xây tầng 2.'];
const AT = ['shop', 'cash', 'empty', 'stars', 'build']; // mỗi lời nhắc chỉ vào đúng một chỗ
export function coachDone(i) { if (S.s && S.s.coach === i) { S.s.coach++; hud(true); } }
function hud(force) {
  const s = S.s, el = $('#hud'); if (!s || el.hidden || (down && !force)) return;
  if (S.room) { W.point(null); return roomHud(s, el); }
  const f = s.floors[s.floor], e = s.event && D.EVENTS.find(x => x.id === s.event.id), coach = s.coach < COACH.length && (s.coach !== 4 || M.floorStars(0) >= D.STARS_NEXT) && f.state === 'open' && !e && !paused, at = coach && AT[s.coach], till = M.cashOn(s.floor); W.point(s.coach < 3 && coach && !view ? at : null);
  const tab = (a, i, t) => `<button data-a="${a}" class="${view === a || (a === 'build' && view === 'floors') ? 'on' : ''} ${at === a ? 'hint' : ''}"><img src="${pic(i)}" alt=""><span class="tag">${t}</span></button>`;
  const h = `<div class="top"><button class="me" data-a="settings" aria-label="Cài đặt"><i style="background-image:url(${pic('mgr' + s.mgr)})"></i></button>
  <div class="pill">${C}${fmt(s.money)}</div><button class="gear" data-a="settings" aria-label="Cài đặt">${COG}</button></div>
  ${goalCard(s, f, at === 'stars')}
  <button class="side a" style="left:4px;top:calc(var(--st) + 100px)" data-a="ad"><img src="${pic('i_ads')}" alt=""><span class="tag">${s.ad > 0 ? `x2 khách ${Math.ceil(s.ad)}s` : s.adCd > 0 ? `Chờ ${Math.ceil(s.adCd)}s` : 'Quảng cáo'}</span></button>
  ${coach ? `<div class="coach"><span>${COACH[s.coach]}</span><button data-a="coach">Bỏ qua</button></div>` : ''}
  ${pauseBtn()}
  ${till > 0 && f.state === 'open' ? `<button class="btn all" data-a="all">Thu hết ${cost(till)}</button>` : ''}
  ${fixBtn(e)}
  ${f.state === 'none' ? lot(s.floor) : f.state === 'build' ? progress(s.floor, f) : ''}
  <button class="side lift" data-a="lift"><img src="${pic('i_lift')}" alt=""><span class="tag">Thang máy</span></button>
  <nav class="menu">${tab('build', 'i_build', 'Xây dựng')}${tab('staff', 'i_staff', 'Nhân viên')}${tab('shops', 'i_shop', 'Cửa hàng')}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
const pauseBtn = () => `<button class="gear pause ${paused ? 'on' : ''}" data-a="pause" aria-label="${paused ? 'Chơi tiếp' : 'Tạm dừng'}"><svg viewBox="0 0 24 24" aria-hidden="true">${paused ? '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' : '<path d="M8.5 6v12M15.5 6v12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'}</svg></button>${paused ? '<button class="card stop" data-a="pause"><h2>Đang tạm dừng</h2><span class="btn">Chơi tiếp</span></button>' : ''}`;
const starRow = (n, of = 3) => `<span class="stars3" role="img" aria-label="${n} trên ${of} sao">${'★'.repeat(n)}${'☆'.repeat(of - n)}</span>`;
/** Thẻ sao luôn nằm trên đầu: đang ở tầng nào và việc tiếp theo là gì. */
function goalCard(s, f, hint) {
  const n = M.floorStars(s.floor), g = f.state === 'open' && M.goals(s.floor).find(x => x.v < x.goal);
  const next = f.state !== 'open' ? (f.state === 'build' ? 'Đang thi công' : 'Chưa xây') : g ? `${g.text} · ${g.v}/${g.goal}` : 'Đã đủ 3 sao';
  return `<button class="goal ${hint ? 'hint' : ''}" data-a="stars"><span class="tnum">${T(s.floor)}</span><span class="m">${starRow(n)}<small>${next}</small></span><span aria-hidden="true">›</span></button>`;
}
const fixBtn = e => e ? `<button class="alert" data-a="solve">🔧 ${e.short} Chạm để sửa</button>` : '';
const COG = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#C9B8A8">' + [0, 45, 90, 135].map(a => `<rect x="16" y="4" width="8" height="32" rx="3" transform="rotate(${a} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="11.5"/></g><circle cx="20" cy="20" r="5" fill="#FFF8EC"/></svg>';
const DOOR = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M8 5h13a2 2 0 012 2v20a2 2 0 01-2 2H8z" fill="#FAD3DB" stroke="#B8506C" stroke-width="2.6"/><path d="M31 17H17m6-6l-6 6 6 6" fill="none" stroke="#E8475A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Thanh nút khi đang ở trong một tiệm. */
function roomHud(s, el) {
  const i = S.room.unit, u = s.floors[s.floor].units[i]; if (!u) return; const d = D.SHOP[u.id], tab = (a, ic, t, extra = '') => `<button data-a="${a}" data-i="${i}">${extra}${ic}<span class="tag">${t}</span></button>`, im = n => `<img src="${pic(n)}" alt="">`;
  const h = `<div class="top"><button class="me out" data-a="out" aria-label="Ra sảnh">${DOOR}</button>
  <div class="pill name"><span>${d.name}</span><div>Tiệm cấp ${M.shopLevel(u)} · ${T(s.floor)}</div></div>
  <div class="pill">${C}${fmt(s.money)}</div></div>
  <div class="sub"><div class="pill">👥 ${M.inside(s.floor, i)} khách</div><div class="pill">🧾 ${u.served} đã mua</div><div class="pill">${C}${fmt(u.today)} đã bán</div></div>
  ${pauseBtn()}${s.coach === 1 && u.cash ? '<div class="coach"><span>Bấm nút Thu ở dưới để lấy tiền trong két.</span><button data-a="coach">Bỏ qua</button></div>' : ''}
  ${fixBtn(s.event && D.EVENTS.find(x => x.id === s.event.id))}
  <nav class="menu">${tab('out', `<span class="ic">${DOOR}</span>`, 'Ra sảnh')}${tab('collect', im('i_report'), u.cash ? `Thu ${fmt(u.cash)}` : 'Két trống')}${tab('upgrades', im('i_build'), 'Nâng cấp')}${tab('crew', im('i_staff'), `Nhân viên ${u.crew}/3`, u.crew < 3 && s.money >= M.crewCost(u) ? '<span class="dot">+</span>' : '')}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
function lot(i) { const w = M.floorLock(i); return `<div class="card"><h2>Tầng ${i + 1} đang bỏ trống</h2>${w ? `<p class="mut">${w}</p>${btn('build', 'Xem cách mở tầng')}` : btn('buildAt', `Xây tầng ${i + 1}`, '', `data-i="${i}"`)}</div>`; }
function progress(i, f) { const p = 100 * (1 - f.left / f.total); return `<div class="card"><h2>Đang xây tầng ${i + 1}</h2>${bar(p)}<div class="line mut"><span>${Math.round(p)}% hoàn thành</span><span>${left(f.left)}</span></div></div>`; }

// ---------- các bảng ----------
const VIEWS = {
  lift() {
    const s = S.s, rows = s.floors.map((f, i) => {
      const here = i === s.floor, n = f.units.filter(Boolean).length, w = f.state === 'none' ? M.floorLock(i) : '';
      return `<button class="row ${here ? 'hot' : w ? 'off' : ''}" data-a="goto" data-i="${i}"><span class="tnum f" style="font-size:21px;padding:8px 10px;${here ? '' : `color:#fff;background:${w ? '#7D675C' : 'var(--blue)'}`}">${T(i)}</span><span class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${here ? 'Bạn đang ở đây' : f.state === 'open' ? `${n} tiệm mở, ${D.UNITS - n} đang đóng cửa` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || `Xây với ${fmt(D.FLOORS[i].cost)} xu`}</small></span></button>`;
    }).reverse().join('');
    return sheet('Đi đến tầng nào?', rows);
  },
  floors() {
    const s = S.s, need = s.floors.findIndex(f => f.state === 'none'), w = need > 0 && s.floors[need - 1].state === 'open' ? M.floorLock(need) : '';
    return sheet('Xây dựng', (w ? `<div class="chip"><span class="m">${w}.</span>${btn('stars', 'Xem sao', 's', `data-f="${need - 1}"`)}</div>` : '') + s.floors.map((f, i) => {
      const n = f.units.filter(Boolean).length, w = f.state === 'none' ? M.floorLock(i) : '';
      return `<div class="row ${f.state === 'none' && w ? 'off' : f.state === 'build' ? 'hot' : ''}"><span class="tnum big">${T(i)}</span><div class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${f.state === 'open' ? `${'★'.repeat(M.floorStars(i))}${'☆'.repeat(3 - M.floorStars(i))} · ${n}/${D.UNITS} tiệm đã mở` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || 'Sẵn sàng xây'}</small>${f.state === 'build' ? bar(100 * (1 - f.left / f.total)) : ''}</div>${f.state === 'open' ? n < D.UNITS ? btn('seeEmpty', 'Mở tiệm', 's w', `data-f="${i}"`) : '<span class="n pos">Đã đủ</span>' : f.state === 'build' ? `<span class="n">${left(f.left)}</span>` : w ? `<span class="n">${cost(D.FLOORS[i].cost)}</span>` : btn('buildAt', cost(D.FLOORS[i].cost), 's ' + can(D.FLOORS[i].cost), `data-i="${i}" aria-label="Xây tầng ${i + 1}"`)}</div>`;
    }).reverse().join(''));
  },
  build() {
    const i = arg.i, d = D.FLOORS[i], used = S.s.floors.map(f => f.theme), sel = arg.theme;
    return sheet('Xây tầng mới', `<div class="grid">${Object.entries(D.THEMES).filter(([k]) => k !== 'market').map(([k, t]) => `<button class="tile ${k === sel ? 'sel' : ''}" data-a="theme" data-t="${k}" aria-pressed="${k === sel}"><div class="pic"><img src="${front(t.shops[0].id)}" alt=""></div><span class="t">${t.name}</span><small class="mut">${used.includes(k) ? 'Đã có, xây thêm vẫn được' : t.perk}</small></button>`).join('')}</div><p class="c">🕒 Xây trong ${d.time} giây · ${D.UNITS} mặt bằng quanh giếng trời</p>`, { num: T(i), back: arg.from, foot: btn('doBuild', `${C} Xây ngay · ${fmt(d.cost)}`, can(d.cost)) });
  },
  open() {
    const fl = S.s.floor, f = S.s.floors[fl], tab = arg.t || f.theme, sel = D.SHOP[arg.id];
    return sheet('Mở cửa hàng', `<div class="tabs">${Object.entries(D.THEMES).sort(([a], [b]) => (b === f.theme) - (a === f.theme)).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-a="shopTab" data-t="${k}">${t.name}</button>`).join('')}</div><p class="c mut">${tab === f.theme ? 'Hợp chủ đề của tầng: giá bán cao hơn 10%' : 'Mở được ở tầng này, nhưng không có thưởng chủ đề'}</p>
    <div class="grid">${D.THEMES[tab].shops.map(d => { const has = f.units.some(u => u && u.id === d.id); return `<button class="tile ${has ? 'lock' : ''} ${arg.id === d.id ? 'sel' : ''}" data-a="pickShop" data-id="${d.id}" ${has ? 'data-off="Tầng này đã có tiệm đó"' : ''}><div class="pic"><img src="${front(d.id)}" alt=""></div><span class="t">${d.name}</span><small class="mut">Khoảng ${fmt(d.rate)} xu/giờ</small><span class="n">${has ? 'Đã mở' : cost(d.cost)}</span></button>`; }).join('')}</div>`, { num: T(fl), foot: sel ? btn('doOpen', `${C} Mở ${sel.name} · ${fmt(sel.cost)}`, can(sel.cost)) : '<p class="c mut">Chọn một tiệm để mở</p>' });
  },
  crew() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const R = D.ROOMS[u.id], c = M.crewCost(u);
    return sheet(`Nhân viên ${D.SHOP[u.id].name.toLowerCase()}`, R.crew.map((p, k) => { const on = k < u.crew, next = k === u.crew; return `<div class="row ${on ? '' : next ? 'hot' : 'off'}"><img class="pf big" src="${W.portrait(u.id, k)}" alt="" ${on ? '' : 'style="filter:grayscale(.8);opacity:.75"'}><div class="m"><b>${p.title}</b><small>${D.CREW_PERK[k]}</small><small>${k ? 'Thuê một lần' : 'Chủ tiệm'}</small></div>${on ? '<span class="n pos">Đang làm</span>' : next ? btn('hireCrew', cost(c), 's ' + can(c), `aria-label="Tuyển ${p.title}"`) : '<span class="n">Tuyển sau</span>'}</div>`; }).join('') + '<p class="mut c">Đây là người của riêng tiệm này. Thu ngân, pha chế, thợ bánh cho cả tầng thì thuê ở mục Nhân viên ngoài sảnh.</p>', { num: `${u.crew}/3` });
  },
  shop() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const d = D.SHOP[u.id], q = S.crowd[fl].q[arg.i].length;
    return sheet(d.name, `<div class="hero"><img src="${front(u.id)}" alt="Tiệm ${d.name}"></div><p class="c mut">Quán cấp ${M.shopLevel(u)} · Giá bán ${fmt(M.price(u, fl))} xu · Phục vụ ${M.serveTime(u, fl).toFixed(1).replace('.', ',')} giây</p>
    <div class="stats"><div><b>${fmt(u.today)}</b>Doanh thu</div><div><b>${u.served}</b>Khách đã mua</div><div><b>${q}/${M.queueMax(u)}</b>Đang chờ</div></div>
    ${btn('collect', u.cash ? `Thu ${C} ${fmt(u.cash)}` : 'Két đang trống', u.cash ? 'g' : 'no', `data-i="${arg.i}"`)}<small class="mut c">Két chứa tối đa ${fmt(M.tillMax(u))} xu</small>
    ${D.UPGRADES.map(g => { const k = u.up[g.id], c = M.upCost(u, g.id), max = k >= D.UP_MAX; return `<div class="row"><img src="${pic(g.icon)}" alt=""><div class="m"><b>${g.name}</b><small>${g.desc}</small><div class="seg">${Array.from({ length: D.UP_MAX }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div></div>${btn('up', max ? 'Tối đa' : cost(c), 's ' + (max ? 'no' : can(c)), `data-id="${g.id}" aria-label="Nâng cấp ${g.name}"`)}</div>`; }).join('')}`, { num: T(fl) });
  },
  shops() {
    const s = S.s; return sheet('Cửa hàng của bạn', s.floors.map((f, i) => f.state !== 'open' ? '' : `<h3>${T(i)} · ${D.THEMES[f.theme].name}</h3>` + f.units.map((u, k) => u ? `<button class="row" data-a="seeShop" data-f="${i}" data-i="${k}"><img src="${front(u.id)}" alt=""><span class="m"><b>${D.SHOP[u.id].name}</b><small>Quán cấp ${M.shopLevel(u)} · ${u.served} khách đã mua</small></span><span class="n">${cost(u.today)}</span></button>` : '').join('') + (f.units.includes(null) ? `<button class="row off" data-a="seeEmpty" data-f="${i}"><span class="m"><b>+ Mở thêm tiệm</b><small>${f.units.filter(u => !u).length} mặt bằng đang đóng cửa</small></span></button>` : '')).join(''));
  },
  staff() {
    const s = S.s, fl = arg.f ?? (s.floors[s.floor].state === 'open' ? s.floor : 0);
    return sheet('Nhân viên cả tầng', `<div class="tabs">${s.floors.map((f, i) => f.state === 'open' ? `<button class="${i === fl ? 'on' : ''}" data-a="staffFloor" data-i="${i}">Tầng ${i + 1}</button>` : '').join('')}</div>
    ${Object.entries(D.ROLES).map(([k, r]) => { const p = M.staffOn(fl, k), c = M.roleCost(fl, k); return `<div class="row ${p ? '' : 'hot'}"><img class="pf big" src="${pic('staff' + r.face)}" alt=""><div class="m"><b>${r.name}</b><small>${r.perk}</small></div>${p ? `<span class="n pos">${p.name}<br>đang làm</span>` : btn('hire', cost(c), 's ' + can(c), `data-role="${k}" aria-label="Thuê ${r.name.toLowerCase()}"`)}</div>`; }).join('')}<p class="c mut">Thuê một lần, làm mãi, không phải trả lương.</p>`, { num: T(fl) });
  },
  stars() {
    const s = S.s, fl = arg.f ?? s.floor, f = s.floors[fl], n = M.floorStars(fl), total = M.totalStars(), next = fl + 1, plain = f.units.findIndex(u => u && !Object.values(u.up).some(x => x > 0));
    if (f.state !== 'open') return sheet(`Sao tầng ${fl + 1}`, `<div class="chip"><span class="m">${f.state === 'build' ? 'Tầng đang xây, chờ một chút.' : (M.floorLock(fl) || 'Xây tầng này để bắt đầu lấy sao') + '.'}</span></div>`, { num: `${total}/${M.MAX_STARS}` });
    const rows = M.goals(fl).map((g, k) => `<div class="row ${g.v >= g.goal && n > k ? '' : n === k ? 'hot' : ''}">${starRow(k + 1, k + 1)}<div class="m"><b>${g.text}</b><small>${n > k ? 'Đã đạt ✓' : `${g.v}/${g.goal}`}</small>${bar(100 * g.v / g.goal, 'g')}</div></div>`).join('');
    const foot = total >= M.MAX_STARS ? btn('askBranch', 'Mở chi nhánh mới') : f.units.includes(null) ? btn('seeEmpty', 'Mở tiệm tiếp theo', '', `data-f="${fl}"`) : next < D.FLOORS.length && s.floors[next].state === 'none' && !M.floorLock(next) ? btn('buildAt', `Xây tầng ${next + 1} · ${cost(D.FLOORS[next].cost)}`, can(D.FLOORS[next].cost), `data-i="${next}"`) : n < 3 && fl === s.floor ? btn('upNext', 'Nâng cấp tiệm chưa nâng', '', `data-i="${plain}"`) : '';
    return sheet(`Sao tầng ${fl + 1}`, `<div class="chip p"><span class="m"><b class="t">Cả mall: ${total}/${M.MAX_STARS} sao</b>Đủ 2 sao thì xây được tầng tiếp theo. Đủ ${M.MAX_STARS} sao thì mở chi nhánh ở thành phố khác.</span></div>${rows}`, { num: `${n}/3`, foot }) + (arg.sure ? ask(`Mở chi nhánh ở ${M.city(s.branch + 1)}?`, 'Bạn xây mall mới từ tầng 1. Khách ở đó trả giá cao hơn. Mall hiện tại sẽ đóng lại.', 'Mở chi nhánh', 'branch') : '');
  },
  settings() {
    const s = S.s, sw = (k, t, d) => `<label class="row"><span class="m"><b>${t}</b><small>${d}</small></span><input type="checkbox" switch role="switch" data-a="${k}" data-on="${k}"></label>`;
    return sheet('Cài đặt', `${sw('sound', 'Âm thanh', 'Nhạc bạn đang nghe vẫn phát tiếp')}${sw('calm', 'Giảm chuyển động', 'Bớt trượt, lắc và nhún trên màn hình')}
    <div class="row wrap"><span class="m"><b>Cỡ chữ</b></span><div class="tabs">${TEXT.map(([v, t]) => `<button class="${(s.text || 0) === v ? 'on' : ''}" data-a="text" data-v="${v}" aria-pressed="${(s.text || 0) === v}">${t}</button>`).join('')}</div></div>
    <button class="row" data-a="help"><span class="m"><b>Cách chơi</b><small>Xem lại các thao tác và mục tiêu</small></span><span class="n" aria-hidden="true">›</span></button>
    <div class="row"><span class="m"><b>Thêm vào màn hình chính</b><small>Trong Safari, bấm Chia sẻ rồi chọn “Thêm vào MH chính”.</small></span></div>${btn('ask', 'Chơi lại từ đầu', 'w d')}<p class="c mut">Chi nhánh ${s.branch} · ${M.city()}. Bản thử 0.6. Game tự lưu trên máy này.</p>`) + (arg.sure ? ask('Xoá toàn bộ tiến trình?', `Bạn sẽ mất ${esc(s.name)} với ${M.totalStars()} sao. Không lấy lại được.`, 'Xoá', 'wipe') : '');
  },
  help() {
    const l = [['i_shop', 'Thu tiền', 'Khách tự vào mua. Chạm bong bóng tiền, hoặc bấm Thu hết.'], ['i_build', 'Mở và nâng tiệm', 'Chạm tiệm đang kéo cửa cuốn để khai trương. Vào trong tiệm để nâng cấp.'], ['i_mall', 'Lấy sao', 'Mỗi tầng có 3 sao. Đủ 2 sao thì xây tầng tiếp. Đủ 15 sao thì mở chi nhánh mới.'], ['i_staff', 'Thuê người', 'Đỡ phải tự làm. Mèo thu ngân gom tiền cho cả tầng.'], ['i_lift', 'Đi lại', 'Kéo để đi quanh tầng, chụm hai ngón hoặc chạm đúp để phóng. Đổi tầng bằng thang máy.']];
    return sheet('Cách chơi', l.map(([i, t, d]) => `<div class="row"><img src="${pic(i)}" alt=""><div class="m"><b>${t}</b><small>${d}</small></div></div>`).join('') + '<p class="c mut">Khi mở bảng hoặc bấm nút tạm dừng, mall đứng yên chờ bạn.</p>', { back: true, foot: btn('recoach', 'Chỉ lại từng bước') });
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
  if (M.enter(i)) { W.home(); coachDone(0); lastHud = ''; hud(true); } d.classList.remove('on'); busy = false;
}
export async function goOut() {
  if (busy || !S.room) return; busy = true; close(); const d = $('#fade'), i = S.room.unit; d.classList.add('on'); await new Promise(r => setTimeout(r, 190));
  M.exitRoom(); W.home(); W.place(i); lastHud = ''; hud(true); d.classList.remove('on'); busy = false;
}

// ---------- xử lý bấm nút ----------
function act(r, good) { if (!r.ok) { play('bad'); toast(r.msg); return false; } play(good || 'good'); return true; }
const A = {
  close, home() { close(); W.home(); }, out() { goOut(); }, upgrades(d) { open('shop', { i: +d.i }); }, crew(d) { open('crew', { i: +d.i }); }, hireCrew() { const u = S.s.floors[S.s.floor].units[arg.i], t = D.ROOMS[u.id].crew[u.crew]?.title; if (act(M.hireCrew(S.s.floor, arg.i))) toast(`${t} bắt đầu làm việc!`); }, shopTab(d) { arg.t = d.t; arg.id = null; }, coach() { S.s.coach = COACH.length; toast('Đã tắt chỉ dẫn. Xem lại ở Cài đặt, mục Cách chơi.'); }, recoach() { S.s.coach = 0; close(); }, help() { open('help', { from: 'settings' }); }, pause() { paused = !paused; }, grab() { big = !big; $('#panel .sheet').classList.toggle('big', big); lastHtml = ''; },
  all() { const n = M.collectAll(S.s.floor); if (n) { play('coin'); coachDone(1); toast(`Đã thu ${fmt(n)} xu`); } },
  lift() { open('lift'); }, goto(d) { ride(+d.i); }, settings() { open('settings'); }, shops() { open('shops'); }, staff() { open('staff'); }, staffFloor(d) { arg.f = +d.i; }, stars(d) { coachDone(3); open('stars', d.f ? { f: +d.f } : {}); }, upNext(d) { open('shop', { i: +d.i }); }, askBranch() { arg.sure = true; },
  branch() { if (M.newBranch().ok) { close(true); queue.length = 0; W.home(); play('good'); toast(`Chào mừng đến ${M.city()}! Chi nhánh ${S.s.branch} khai trương.`); M.save(); } },
  build() { open('floors'); },
  buildAt(d) { const i = +d.i, w = M.floorLock(i); if (w) { play('bad'); return toast(w); } const used = S.s.floors.map(f => f.theme); open('build', { i, from: view === 'floors' && 'floors', theme: Object.keys(D.THEMES).find(k => k !== 'market' && !used.includes(k)) || 'food' }); },
  theme(d) { arg.theme = d.t; }, doBuild() { const i = arg.i; if (act(M.buildFloor(i, arg.theme))) { coachDone(4); i === S.s.floor ? close() : ride(i); } },
  pickShop(d) { if (d.off) { play('bad'); return toast(d.off); } arg.id = d.id; },
  doOpen() { const { i, id } = arg; if (act(M.openShop(S.s.floor, i, id))) { coachDone(2); if (view === 'open') close(); W.focusUnit(i); toast(`${D.SHOP[id].name} đã mở cửa! Chạm vào tiệm để xem bên trong.`); } },
  collect(d) { const n = M.collect(S.s.floor, +d.i); if (n) { play('coin'); coachDone(1); } else toast('Két đang trống, chờ khách mua thêm nhé.'); },
  up(d) { act(M.upgrade(S.s.floor, arg.i, d.id)); },
  async seeShop(d) { const f = +d.f, i = +d.i; close(); if (f !== S.s.floor) await ride(f); await visit(i); },
  async seeEmpty(d) { const f = +d.f; if (f !== S.s.floor) await ride(f); const i = S.s.floors[f].units.indexOf(null); W.focusUnit(i); open('open', { i }); },
  back() { open(arg.from || 'staff'); }, ask() { arg.sure = true; }, unask() { arg.sure = false; },
  hire(d) { const fl = arg.f ?? (S.s.floors[S.s.floor].state === 'open' ? S.s.floor : 0); if (act(M.hire(fl, d.role))) toast(`${M.staffOn(fl, d.role).name} đã vào làm ở tầng ${fl + 1}`); },
  ad() { if (act(M.advert())) toast('Khách tới gấp đôi trong 45 giây!'); },
  solve() { const r = M.solve(); if (r.ok) { play('coin'); toast(r.msg); } },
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
  for (const id of ['#hud', '#panel']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || busy || performance.now() - slidAt < 60 || (e.detail && from !== id.slice(1))) return; const a = b.dataset.a; if (!['collect', 'doOpen', 'doBuild', 'hire', 'up', 'ad', 'solve'].includes(a)) play('tap'); A[a]({ ...b.dataset }); hud(true); put(true); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && view) { if (arg.sure) { arg.sure = false; put(true); } else close(); } });
  for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault());
  app.addEventListener('contextmenu', e => e.preventDefault());
}
export function onWorldTap(kind, i) {
  if (paused) { paused = false; }
  if (kind === 'cash') { if (M.collect(S.s.floor, i)) { play('coin'); coachDone(1); } }
  else if (kind === 'shop') return visit(i); else if (kind === 'out') return goOut(); else if (kind === 'crew') { play('tap'); open('crew', { i: S.room.unit }); }
  else if (kind === 'empty') { play('tap'); open('open', { i }); }
  else if (kind === 'lift') { play('tap'); open('lift'); }
  hud(true);
}
// tin vui hiện thành thẻ nhỏ ở trên, không chặn tay người chơi; mỗi lần một thẻ, chờ khi không mở bảng nào
const queue = []; let bannerT = null;
export function notify(type, data) {
  const s = S.s;
  if (type === 'star') { play('good'); const { floor: fl, n } = data; queue.push({ img: 'i_mall', t: `Tầng ${fl + 1} được ${n} sao!`, d: M.totalStars() >= M.MAX_STARS ? 'Đủ sao cả mall. Bấm thẻ sao để mở chi nhánh mới.' : n === 1 ? `Mở đủ ${D.UNITS} tiệm để được sao thứ hai.` : n === 2 ? (fl + 1 < D.FLOORS.length ? `Giờ xây được tầng ${fl + 2}.` : 'Nâng cấp mọi tiệm để được sao thứ ba.') : 'Tầng này đã đủ sao.' }); }
  else if (type === 'floor') { play('good'); queue.push({ img: 'g_' + D.THEMES[s.floors[data].theme].shops[0].id, t: `Tầng ${data + 1} khánh thành!`, d: `${D.UNITS} mặt bằng đang chờ bạn khai trương.`, go: data }); }
  else if (type === 'away') queue.push({ img: 'i_gift', t: 'Mừng bạn quay lại!', d: `Lúc bạn đi vắng, các tiệm kiếm được ${fmt(data)} xu.` });
  else if (type === 'event') { play('bad'); toast('Có chuyện ngoài sảnh! Chạm nút đỏ để sửa và nhận thưởng.'); }
}
function banner(q) {
  const b = $('#banner'), off = () => { clearTimeout(bannerT); bannerT = null; b.classList.remove('on'); b.inert = true; }; b.inert = false;
  b.innerHTML = `<button class="in" aria-label="Đóng thông báo"><img src="${pic(q.img)}" alt=""><span class="m"><b class="t">${q.t}</b><small>${q.d}</small></span></button>${q.go > 0 && q.go !== S.s.floor ? '<button class="btn s">Lên xem</button>' : ''}`;
  b.querySelector('.in').onclick = off; const g = b.querySelector('.btn'); if (g) g.onclick = () => { off(); ride(q.go); }; b.classList.add('on'); bannerT = setTimeout(off, 7000);
}
export function flush() { if (!view && !busy && !down && !bannerT && queue.length) banner(queue.shift()); }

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
