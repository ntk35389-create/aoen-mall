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
const C = '<span class="coin"></span>', GEM = '<span class="gem"></span>';
const T = i => `T${i + 1}`;
const left = sec => { const s = Math.ceil(sec); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const LIFT = '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect x="4" y="3" width="26" height="28" rx="4" fill="#C98A4A"/><rect x="7" y="6" width="9" height="22" rx="1.5" fill="#D9EEFF"/><rect x="18" y="6" width="9" height="22" rx="1.5" fill="#D9EEFF"/><path d="M11.5 12l3 5h-6z" fill="#E8475A"/><path d="M22.5 22l3-5h-6z" fill="#0E8C6C"/></svg>';

let view = null, arg = {}, busy = false, down = false, toastT;
export const isOpen = () => !!view;
const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-a="${act}" ${data}>${label}</button>`;
const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(v, 0, 100).toFixed(1)}%"></i></div>`;
const head = (title, num) => `<div class="head">${num ? `<span class="tnum">${num}</span>` : ''}<h2>${title}</h2><button class="x" data-a="close" aria-label="Đóng">✕</button></div>`;
const sheet = (title, body, { num, cls = '' } = {}) => `<button class="veil" data-a="close" aria-label="Đóng bảng" tabindex="-1"></button><section class="sheet ${cls}" role="dialog" aria-label="${title}">${head(title, num)}<div class="body">${body}</div></section>`;
const modal = body => `<div class="veil"></div><section class="sheet mid" role="dialog"><div class="body">${body}</div></section>`;
const cost = n => `${C} ${fmt(n)}`, can = n => S.s.money >= n ? '' : 'no';

export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }
export function open(v, a = {}) { view = v; arg = a; put(true); }
export function close() { view = null; arg = {}; $('#panel').innerHTML = ''; lastHtml = ''; hud(true); }
let lastHtml = '', lastHud = '';
function put(force) {
  if (!view) return; if (down && !force) return;
  const h = VIEWS[view](); if (h === lastHtml) return; lastHtml = h;
  const p = $('#panel'), old = p.querySelector('.body')?.scrollTop || 0, same = p.dataset.v === view;
  p.innerHTML = h; p.dataset.v = view; const b = p.querySelector('.body'); if (b && same) { b.scrollTop = old; p.querySelector('.sheet').style.animation = 'none'; }
}
export function refresh() { hud(); put(); }

// ---------- màn chính ----------
const COACH = ['Kéo để đi quanh tầng. Chạm vào một tiệm để vào bên trong.', 'Chạm bong bóng tiền phía trên tiệm để thu tiền.', 'Tiệm nào đang kéo cửa cuốn thì chạm vào để khai trương.', 'Bấm Nhiệm vụ để nhận thưởng và lên cấp.', 'Đủ cấp 2 rồi! Bấm Thang máy để xây tầng 2.'];
export function coachDone(i) { if (S.s && S.s.coach === i) { S.s.coach++; hud(true); } }
function hud(force) {
  const s = S.s, el = $('#hud'); if (!s || el.hidden || (down && !force)) return;
  if (S.room) return roomHud(s, el);
  const f = s.floors[s.floor], n = M.missions().filter(m => m.done).length + (s.chest >= 4 ? 1 : 0), hh = Math.floor(s.hour), mm = Math.floor((s.hour % 1) * 6) * 10;
  const e = s.event && D.EVENTS.find(x => x.id === s.event.id), coach = s.coach < COACH.length && (s.coach !== 4 || s.lv >= 2) && f.state === 'open' && !e;
  const tab = (a, i, t, on, dot) => `<button data-a="${a}" class="${on ? 'on' : ''}">${dot ? `<span class="dot">${dot}</span>` : ''}<img src="${pic(i)}" alt=""><span class="tag">${t}</span></button>`;
  const h = `<div class="top"><button class="me" data-a="settings" aria-label="Cài đặt, cấp ${s.lv}" style="--xp:${Math.round(s.xp / M.xpNeed(s.lv) * 100)}%"><i style="background-image:url(${pic('mgr' + s.mgr)})"></i>${star(s.lv)}</button>
  <div class="pill">${C}${fmt(s.money)}</div><div class="pill">${GEM}${fmt(s.gems)}</div><button class="gear" data-a="settings" aria-label="Cài đặt">${COG}</button></div>
  <div class="sub"><div class="pill" title="Hài lòng">🙂 ${Math.round(s.mood)}%</div><div class="pill" title="Đánh giá">⭐ ${M.stars().toFixed(1).replace('.', ',')}</div><div class="pill">🕒 Ngày ${s.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</div></div>
  <button class="side a" style="left:4px;top:calc(var(--st) + 92px)" data-a="ad"><img src="${pic('i_ads')}" alt=""><span class="tag">${s.ad > 0 ? `x2 khách ${Math.ceil(s.ad)}s` : s.adCd > 0 ? `Chờ ${Math.ceil(s.adCd)}s` : 'Quảng cáo'}</span></button>
  <div class="pill sign2"><b>${T(s.floor)}</b>${f.state === 'open' ? D.THEMES[f.theme].name : f.state === 'build' ? 'Đang thi công' : 'Chưa xây'}</div>
  ${coach ? `<div class="coach"><span>${COACH[s.coach]}</span><button data-a="coach">Bỏ qua</button></div>` : ''}
  ${e ? `<button class="alert" data-a="event">🔧 ${e.short}</button>` : ''}
  ${f.state === 'none' ? lot(s.floor) : f.state === 'build' ? progress(s.floor, f) : ''}
  <div class="zoom"><button data-a="zin" aria-label="Phóng to">+</button><button data-a="zout" aria-label="Thu nhỏ">−</button></div>
  <button class="side lift" data-a="lift"><span class="ic">${LIFT}</span><span class="tag">Thang máy</span></button>
  <nav class="menu">${tab('build', 'i_build', 'Xây dựng', view === 'build')}${tab('staff', 'i_staff', 'Nhân sự', view === 'staff')}${tab('shops', 'i_shop', 'Cửa hàng', view === 'shops')}${tab('tasks', 'i_task', 'Nhiệm vụ', view === 'tasks', n)}${tab('report', 'i_report', 'Báo cáo', view === 'report')}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
const star = n => `<svg class="star" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 10.4 11.4 1.5-8.4 7.8 2.1 11.3L20 28.6 9.9 34l2.1-11.3-8.4-7.8L15 13.4z" fill="#8E63D9" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="20" y="25" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="Baloo 2">${n}</text></svg>`;
const COG = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#C9B8A8">' + [0, 45, 90, 135].map(a => `<rect x="16" y="4" width="8" height="32" rx="3" transform="rotate(${a} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="11.5"/></g><circle cx="20" cy="20" r="5" fill="#FFF8EC"/></svg>';
const DOOR = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M8 5h13a2 2 0 012 2v20a2 2 0 01-2 2H8z" fill="#FAD3DB" stroke="#B8506C" stroke-width="2.6"/><path d="M31 17H17m6-6l-6 6 6 6" fill="none" stroke="#E8475A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Thanh nút khi đang ở trong một tiệm. */
function roomHud(s, el) {
  const i = S.room.unit, u = s.floors[s.floor].units[i]; if (!u) return; const d = D.SHOP[u.id], tab = (a, ic, t, extra = '') => `<button data-a="${a}" data-i="${i}">${extra}${ic}<span class="tag">${t}</span></button>`, im = n => `<img src="${pic(n)}" alt="">`;
  const h = `<div class="top"><button class="me out" data-a="out" aria-label="Ra sảnh">${DOOR}</button>
  <div class="pill name"><span>${d.name}</span><div>Tiệm cấp ${M.shopLevel(u)} · ${T(s.floor)}</div></div>
  <div class="pill">${C}${fmt(s.money)}</div><div class="pill">${GEM}${fmt(s.gems)}</div></div>
  <div class="sub"><div class="pill">👥 ${M.inside(s.floor, i)} khách</div><div class="pill">🧾 ${u.served} đã mua</div><div class="pill">${C}${fmt(u.today)} hôm nay</div></div>
  ${s.event ? `<button class="alert" data-a="event">🔧 ${D.EVENTS.find(x => x.id === s.event.id).short}</button>` : ''}
  <nav class="menu">${tab('out', `<span class="ic">${DOOR}</span>`, 'Ra sảnh')}${tab('collect', im('i_report'), u.cash ? `Thu ${fmt(u.cash)}` : 'Két trống')}${tab('upgrades', im('i_build'), 'Nâng cấp')}${tab('crew', im('i_staff'), `Nhân viên ${u.crew}/3`, u.crew < 3 && s.money >= M.crewCost(u) ? '<span class="dot">+</span>' : '')}</nav>`;
  if (h !== lastHud) { lastHud = h; el.innerHTML = h; }
}
const lockWhy = i => S.s.floors[i - 1]?.state !== 'open' ? `Cần xây xong tầng ${i} trước` : S.s.lv < D.FLOORS[i].lv ? `Cần đạt cấp ${D.FLOORS[i].lv}` : '';
function lot(i) { const w = lockWhy(i); return `<div class="card"><h2>Tầng ${i + 1} đang bỏ trống</h2>${w ? `<p class="mut">${w}</p>` : ''}${btn('buildAt', w ? 'Chưa xây được' : `Xây tầng ${i + 1}`, w ? 'no' : '', `data-i="${i}"`)}</div>`; }
function progress(i, f) { const p = 100 * (1 - f.left / f.total); return `<div class="card"><h2>Đang xây tầng ${i + 1}</h2>${bar(p)}<div class="line mut"><span>${Math.round(p)}% hoàn thành</span><span>${left(f.left)}</span></div>${btn('rush', `Xong ngay · ${GEM} ${M.rushCost(i)}`, 'g', `data-i="${i}"`)}</div>`; }

// ---------- các bảng ----------
const VIEWS = {
  lift() {
    const s = S.s, rows = s.floors.map((f, i) => {
      const here = i === s.floor, n = f.units.filter(Boolean).length, w = f.state === 'none' ? lockWhy(i) : '';
      return `<button class="row ${here ? 'hot' : w ? 'off' : ''}" data-a="goto" data-i="${i}"><span class="tnum f" style="font-size:21px;padding:8px 10px;${here ? '' : `color:#fff;background:${w ? 'linear-gradient(#C0AEA4,#94817A)' : 'var(--blue)'}`}">${T(i)}</span><span class="m"><b>${f.theme ? D.THEMES[f.theme].name : 'Tầng ' + (i + 1)}</b><small>${here ? 'Bạn đang ở đây' : f.state === 'open' ? `${n} tiệm mở, ${D.UNITS - n} đang đóng cửa` : f.state === 'build' ? `Đang xây, còn ${left(f.left)}` : w || `Xây với ${fmt(D.FLOORS[i].cost)} xu`}</small></span></button>`;
    }).reverse().join('');
    return sheet('Đi đến tầng nào?', rows, { cls: 'mid' });
  },
  build() {
    const i = arg.i, d = D.FLOORS[i], used = S.s.floors.map(f => f.theme), sel = arg.theme;
    return sheet('Xây tầng mới', `<div class="grid">${Object.entries(D.THEMES).filter(([k]) => k !== 'market').map(([k, t]) => `<button class="tile ${k === sel ? 'sel' : ''}" data-a="theme" data-t="${k}" aria-pressed="${k === sel}"><div class="pic"><img src="${front(t.shops[0].id)}" alt=""></div><span class="t">${t.name}</span><small class="mut">${used.includes(k) ? 'Đã có, xây thêm vẫn được' : t.perk}</small></button>`).join('')}</div><p class="c">🕒 Xây trong ${d.time} giây · ${D.UNITS} mặt bằng quanh giếng trời</p>${btn('doBuild', `${C} Xây ngay · ${fmt(d.cost)}`, can(d.cost))}`, { num: T(i) });
  },
  open() {
    const fl = S.s.floor, f = S.s.floors[fl], tab = arg.t || f.theme, sel = D.SHOP[arg.id];
    return sheet('Mở cửa hàng', `<div class="tabs">${Object.entries(D.THEMES).sort(([a], [b]) => (b === f.theme) - (a === f.theme)).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-a="shopTab" data-t="${k}">${t.name}</button>`).join('')}</div><p class="c mut">${tab === f.theme ? 'Hợp chủ đề của tầng: giá bán cao hơn 10%' : 'Mở được ở tầng này, nhưng không có thưởng chủ đề'}</p>
    <div class="grid">${D.THEMES[tab].shops.map(d => { const has = f.units.some(u => u && u.id === d.id), lock = S.s.lv < d.lv; return `<button class="tile ${has || lock ? 'lock' : ''} ${arg.id === d.id ? 'sel' : ''}" data-a="pickShop" data-id="${d.id}" ${has || lock ? 'data-off="' + (has ? 'Tầng này đã có tiệm đó' : `Mở ở cấp ${d.lv}`) + '"' : ''}><div class="pic"><img src="${front(d.id)}" alt=""></div><span class="t">${d.name}</span><small class="mut">Khoảng ${fmt(d.rate)} xu/giờ</small><span class="n ${lock ? 'err' : ''}">${has ? 'Đã mở' : lock ? `Mở ở cấp ${d.lv}` : cost(d.cost)}</span></button>`; }).join('')}</div>${sel ? btn('doOpen', `${C} Mở ${sel.name} · ${fmt(sel.cost)}`, can(sel.cost)) : '<p class="c mut">Chọn một tiệm để mở</p>'}`, { num: T(fl) });
  },
  crew() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const R = D.ROOMS[u.id], c = M.crewCost(u), w = Math.round(D.SHOP[u.id].rate * .5 / 10) * 10;
    return sheet(`Nhân viên ${D.SHOP[u.id].name.toLowerCase()}`, R.crew.map((p, k) => { const on = k < u.crew, next = k === u.crew; return `<div class="row ${on ? '' : next ? 'hot' : 'off'}"><img class="pf big" src="${W.portrait(u.id, k)}" alt="" ${on ? '' : 'style="filter:grayscale(.8);opacity:.75"'}><div class="m"><b>${p.title}</b><small>${D.CREW_PERK[k]}</small><small>${k ? `Lương ${fmt(w)} xu/ngày` : 'Không cần trả lương'}</small></div>${on ? '<span class="n pos">Đang làm</span>' : next ? btn('hireCrew', cost(c), 's ' + can(c), `aria-label="Tuyển ${p.title}"`) : '<span class="n">Tuyển sau</span>'}</div>`; }).join('') + '<p class="mut c">Đây là người của riêng tiệm này. Bảo vệ, lao công, kỹ thuật cho cả tầng thì tuyển ở mục Nhân viên ngoài sảnh.</p>', { num: `${u.crew}/3` });
  },
  shop() {
    const fl = S.s.floor, u = S.s.floors[fl].units[arg.i]; if (!u) return ''; const d = D.SHOP[u.id], q = S.crowd[fl].q[arg.i].length;
    return sheet(d.name, `<div class="hero"><img src="${front(u.id)}" alt="Tiệm ${d.name}"></div><p class="c mut">Quán cấp ${M.shopLevel(u)} · Giá bán ${fmt(M.price(u, fl))} xu · Phục vụ ${M.serveTime(u, fl).toFixed(1).replace('.', ',')} giây</p>
    <div class="stats"><div><b>${fmt(u.today)}</b>Doanh thu hôm nay</div><div><b>${u.served}</b>Khách đã mua</div><div><b>${q}/${M.queueMax(u)}</b>Đang chờ</div></div>
    ${btn('collect', u.cash ? `Thu ${C} ${fmt(u.cash)}` : 'Két đang trống', u.cash ? 'g' : 'no', `data-i="${arg.i}"`)}<small class="mut c">Két chứa tối đa ${fmt(M.tillMax(u))} xu</small>
    ${D.UPGRADES.map(g => { const k = u.up[g.id], c = M.upCost(u, g.id), max = k >= D.UP_MAX; return `<div class="row"><img src="${pic(g.icon)}" alt=""><div class="m"><b>${g.name}</b><small>${g.desc}</small><div class="seg">${Array.from({ length: D.UP_MAX }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div></div>${btn('up', max ? 'Tối đa' : cost(c), 's ' + (max ? 'no' : can(c)), `data-id="${g.id}" aria-label="Nâng cấp ${g.name}"`)}</div>`; }).join('')}`, { num: T(fl) });
  },
  shops() {
    const s = S.s; return sheet('Cửa hàng của bạn', s.floors.map((f, i) => f.state !== 'open' ? '' : `<h3>${T(i)} · ${D.THEMES[f.theme].name}</h3>` + f.units.map((u, k) => u ? `<button class="row" data-a="seeShop" data-f="${i}" data-i="${k}"><img src="${front(u.id)}" alt=""><span class="m"><b>${D.SHOP[u.id].name}</b><small>Quán cấp ${M.shopLevel(u)} · ${u.served} khách hôm nay</small></span><span class="n">${cost(u.today)}</span></button>` : '').join('') + (f.units.includes(null) ? `<button class="row off" data-a="seeEmpty" data-f="${i}"><span class="m"><b>+ Mở thêm tiệm</b><small>${f.units.filter(u => !u).length} mặt bằng đang đóng cửa</small></span></button>` : '')).join(''), { cls: 'full' });
  },
  staff() {
    const s = S.s; return sheet(`Nhân viên ${s.staff.length}/${M.staffMax()}`, `<div class="line mut"><span>Tổng lương</span><span>${fmt(M.wages())} xu/ngày</span></div>
    ${s.staff.map(p => `<button class="row ${p.energy <= 15 ? 'bad' : ''}" data-a="person" data-id="${p.id}"><img class="pf" src="${pic('staff' + p.face)}" alt=""><span class="m"><b>${p.name} · ${D.ROLES[p.role].name}</b><small>⚡ ${p.energy <= 15 ? 'Mệt' : Math.round(p.energy) + '%'} · ${M.working(p) ? 'Đang trực' : 'Đang nghỉ'}</small>${bar(p.energy, p.energy <= 15 ? 'r' : 'g')}</span><span class="n c"><span class="tnum">${T(p.floor)}</span><br>${cost(p.wage)}</span></button>`).join('') || '<div class="chip"><span class="m">Chưa có ai. Tuyển thu ngân trước để tiền trong két tự về ví.</span></div>'}
    <div class="two">${btn('shifts', 'Phân ca', 'g')}${btn('hiring', 'Tuyển thêm')}</div>`, { cls: 'full' });
  },
  person() {
    const p = M.staffBy(arg.id); if (!p) return VIEWS.staff(); const r = D.ROLES[p.role];
    return sheet(`${p.name}, ${r.name.toLowerCase()}`, `<div class="cand"><div class="ph"><img src="${pic('staff' + p.face)}" alt=""></div><p>${r.perk}.</p>${meters(p)}<div class="line"><span>Lương mỗi ngày</span><b>${cost(p.wage)}</b></div></div><b>Làm việc ở tầng</b><div class="tabs">${S.s.floors.map((f, i) => f.state === 'open' ? `<button class="${p.floor === i ? 'on' : ''}" data-a="move" data-i="${i}">Tầng ${i + 1}</button>` : '').join('')}</div>${arg.sure ? `<div class="chip r"><span class="m">Cho ${p.name} nghỉ việc luôn?</span></div><div class="two">${btn('back', 'Giữ lại', 'w')}${btn('fire', 'Cho nghỉ')}</div>` : `<div class="two">${btn('back', 'Quay lại', 'w')}${btn('askFire', 'Cho nghỉ việc', 'w')}</div>`}`, { cls: 'full' });
  },
  shifts() {
    const s = S.s, fl = arg.f ?? s.floor, list = s.staff.filter(p => p.floor === fl), tired = list.find(p => p.energy <= 25), now = M.shiftNow();
    return sheet('Phân ca hôm nay', `<div class="tabs">${s.floors.map((f, i) => f.state === 'open' ? `<button class="${i === fl ? 'on' : ''}" data-a="shiftFloor" data-i="${i}">Tầng ${i + 1}</button>` : '').join('')}</div>
    <div class="shift"><span></span>${D.SHIFTS.map((h, i) => `<span class="${i === now ? 'now' : ''}"><b class="f">${h.name}</b><small class="mut">${h.from}–${h.to}h</small></span>`).join('')}${list.map(p => `<span class="who"><img src="${pic('staff' + p.face)}" alt="">${p.name}</span>${p.shifts.map((v, i) => `<button class="cell ${v ? 'on' : ''}" data-a="cell" data-id="${p.id}" data-i="${i}" aria-pressed="${v}" aria-label="${p.name}, ca ${D.SHIFTS[i].name}">${v ? D.ROLES[p.role].job : 'Nghỉ'}</button>`).join('')}`).join('')}</div>
    ${list.length ? '' : '<div class="chip"><span class="m">Tầng này chưa có nhân viên nào.</span></div>'}${tired ? `<div class="chip r"><span class="m">${tired.name} đang mệt. Cho nghỉ một ca để hồi sức.</span></div>` : ''}<p class="mut">Đi làm tốn thể lực, nghỉ thì hồi lại. Mèo hết sức sẽ tự đi ngủ.</p>${btn('staff', 'Xong')}`, { cls: 'full' });
  },
  hiring() {
    const s = S.s, c = s.cands[0], full = s.staff.length >= M.staffMax();
    return sheet('Tuyển nhân viên', c ? `<div class="cand"><div class="ph"><img src="${pic('staff' + c.face)}" alt=""></div><h2>${c.name}, ${D.ROLES[c.role].name.toLowerCase()}</h2><p class="mut">“${c.quote}”</p><p>${D.ROLES[c.role].perk}.</p>${meters(c)}<div class="line"><span>Lương mỗi ngày</span><b>${cost(c.wage)}</b></div></div><p class="c mut">Còn ${s.cands.length} ứng viên. Danh sách mới sau ${left(s.candLeft)}</p><div class="two">${btn('skip', 'Bỏ qua', 'w')}${btn('hire', full ? 'Hết chỗ' : `${C} Tuyển · ${fmt(c.cost)}`, full ? 'no' : can(c.cost))}</div>` : `<div class="chip"><span class="m">Đã xem hết ứng viên. Danh sách mới sau ${left(s.candLeft)}.</span></div>${btn('staff', 'Quay lại', 'w')}`, { cls: 'full' });
  },
  tasks() {
    const s = S.s, l = M.missions(); return sheet('Nhiệm vụ', l.map(x => `<div class="row ${x.done ? 'hot' : ''}"><img src="${pic(x.m.icon)}" alt=""><div class="m"><b>${x.m.text(x.goal)}</b><small>${fmt(x.v)}/${fmt(x.goal)}</small>${bar(100 * x.v / x.goal, x.done ? '' : 'g')}</div>${x.done ? btn('claim', 'Nhận', 's', `data-id="${x.m.id}"`) : `<span class="n">${cost(x.coin)}</span>`}</div>`).join('') + `<div class="chip p"><img src="${pic('i_gift')}" alt=""><span class="m"><b class="t">Rương quà</b>Nhận 4 nhiệm vụ để lấy 20 kim cương (${s.chest}/4)</span>${s.chest >= 4 ? btn('chest', 'Mở', 's') : ''}</div>`, { num: l.filter(x => x.done).length + '/' + l.length });
  },
  event() {
    const s = S.s, e = s.event && D.EVENTS.find(x => x.id === s.event.id); if (!e) return modal(`<h2 class="c">Đã xử lý xong</h2>${btn('close', 'Tiếp tục')}`);
    const t = s.staff.find(p => p.role === 'tech' && M.working(p));
    return modal(`${e.img === 'stuck' ? `<img src="${pic(e.img)}" alt="" style="width:100%;border-radius:18px">` : `<img src="${pic(e.img)}" alt="" style="height:130px;margin:auto">`}<h2 class="c" style="font-size:25px">${e.title}</h2><p class="c mut">${e.text}</p>
    <button class="row ${t ? 'hot' : 'off'}" data-a="solve" data-h="tech"><img src="${pic(t ? 'staff' + t.face : 'i_staff')}" alt="" class="pf"><span class="m"><b>${t ? `Gọi ${t.name} ${e.tech}` : 'Gọi mèo kỹ thuật'}</b><small>${t ? 'Tốn 20% thể lực' : 'Chưa có ai đang trực'}</small></span><span class="n">${cost(800)}</span></button>
    <button class="row" data-a="solve" data-h="pay"><img src="${pic('i_build')}" alt=""><span class="m"><b>Thuê thợ ngoài</b><small>Xong ngay lập tức</small></span><span class="n">${cost(e.cost)}</span></button>
    <button class="row" data-a="close"><img src="${pic('i_report')}" alt=""><span class="m"><b>Để sau</b><small>Khách sẽ kém vui dần</small></span></button>`);
  },
  report() { return sheet('Báo cáo hôm nay', money(), { cls: 'full' }); },
  dayend() {
    const r = M.report(), n = Math.round(M.stars()), s = S.s;
    const say = s.day_.lost > 12 ? 'Đông quá, mình phải bỏ về giữa chừng.' : s.mood > 75 ? 'Mall sạch, mèo phục vụ dễ thương!' : 'Cũng được, mong có thêm tiệm mới.';
    const say2 = s.day_.events && s.mood < 60 ? 'Sự cố mà chờ mãi mới có người tới.' : 'Mai mình rủ cả nhà quay lại!';
    return `<div class="veil"></div><section class="sheet full" role="dialog"><div class="head"><h2 class="c">Hết ngày ${s.day}<br>${r.net >= 0 ? `Hôm nay lãi ${fmt(r.net)} xu!` : `Hôm nay lỗ ${fmt(-r.net)} xu`}</h2></div><div class="body"><div class="starsv" aria-label="${n} trên 5 sao">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></div>${money()}<div class="row"><img class="pf" src="${pic('staff7')}" alt=""><span class="m">${say}</span></div><div class="row"><img src="${pic('cat7')}" alt=""><span class="m">${say2}</span></div>${btn('nextday', 'Sang ngày mới')}</div></section>`;
  },
  level() { const s = S.s; const a = Object.values(D.SHOP).filter(d => d.lv === arg.lv).map(d => d.name), f = D.FLOORS.findIndex((x, i) => i && x.lv === arg.lv); return modal(`<img src="${pic('mgr' + s.mgr)}" alt="" style="width:150px;border-radius:24px;margin:auto"><h2 class="c" style="font-size:27px">Lên cấp ${arg.lv}!</h2><p class="c mut">Thưởng 10 kim cương.${f > 0 ? ` Có thể xây tầng ${f + 1}.` : ''}${a.length ? ` Tiệm mới: ${a.join(', ')}.` : ''}</p>${btn('close', 'Tuyệt vời')}`); },
  floor() { const f = S.s.floors[arg.i]; return modal(`<img src="${front(D.THEMES[f.theme].shops[0].id)}" alt="" style="height:170px;margin:auto"><h2 class="c" style="font-size:25px">Tầng ${arg.i + 1} khánh thành!</h2><p class="c mut">${D.UNITS} mặt bằng đang đóng cửa chờ bạn khai trương.</p>${btn('goto', 'Lên xem tầng mới', '', `data-i="${arg.i}"`)}`); },
  away() { return modal(`<img src="${pic('i_gift')}" alt="" style="height:120px;margin:auto"><h2 class="c">Mừng bạn quay lại!</h2><p class="c mut">Trong lúc bạn đi vắng, các tiệm kiếm được</p><p class="c f" style="font-size:28px">${cost(arg.n)}</p>${btn('close', 'Cất vào ví')}`); },
  settings() { const s = S.s; return sheet('Cài đặt', `<div class="row"><span class="m"><b>Âm thanh</b><small>${s.sound ? 'Đang bật' : 'Đang tắt'}</small></span>${btn('sound', s.sound ? 'Tắt' : 'Bật', 's w')}</div><div class="row"><span class="m"><b>Thêm vào màn hình chính</b><small>Trong Safari, bấm Chia sẻ rồi chọn “Thêm vào MH chính”.</small></span></div>${arg.sure ? `<div class="chip r"><span class="m">Xoá toàn bộ tiến trình? Không lấy lại được.</span></div><div class="two">${btn('close', 'Giữ lại', 'w')}${btn('wipe', 'Xoá và chơi lại')}</div>` : btn('askWipe', 'Chơi lại từ đầu', 'w')}<p class="c mut">Bản thử 0.4. Game tự lưu trên máy này.</p>`); },
};
const meters = p => [['Tốc độ', p.speed], ['Thân thiện', p.kind], ['Chăm chỉ', p.hard]].map(([t, v]) => `<div class="meter"><span>${t}</span>${bar(v, 'g')}<b>${v}</b></div>`).join('');
function money() {
  const s = S.s, r = M.report(), mx = Math.max(1, ...s.day_.rev);
  return `<div class="cand"><h3>Doanh thu theo tầng</h3>${s.floors.map((f, i) => f.state !== 'open' ? '' : `<div class="line" style="align-items:center"><span class="tnum">${T(i)}</span><span style="flex:1">${D.THEMES[f.theme].name}${bar(100 * s.day_.rev[i] / mx, 'g')}</span><b>${fmt(s.day_.rev[i])}</b></div>`).join('')}<hr style="border:0;border-top:2px solid var(--line)"><div class="line"><span>Tổng doanh thu</span><b>${fmt(r.rev)}</b></div><div class="line"><span>Lương nhân viên</span><b class="neg">-${fmt(r.wages)}</b></div><div class="line"><span>Điện nước</span><b class="neg">-${fmt(r.power)}</b></div><div class="line big"><span>Lãi trong ngày</span><b class="${r.net >= 0 ? 'pos' : 'neg'}">${fmt(r.net)}</b></div></div><div class="stats"><div><b>${s.day_.served}</b>Khách đã mua</div><div><b>${s.day_.lost}</b>Khách bỏ về</div><div><b>${Math.round(s.mood)}%</b>Hài lòng</div></div>`;
}

// ---------- đi thang máy ----------
export async function ride(i) {
  if (busy) return; const s = S.s; if (i === s.floor) return close();
  busy = true; close(); const d = $('#doors'), b = d.querySelector('b'); b.textContent = T(s.floor); d.classList.add('on'); play('lift');
  const wait = t => new Promise(r => setTimeout(r, t)); await wait(370);
  const dir = Math.sign(i - s.floor); for (let k = s.floor + dir; ; k += dir) { b.textContent = T(k); await wait(170); if (k === i) break; }
  M.exitRoom(); s.floor = i; S.fx = []; W.home(); hud(true); d.classList.remove('on'); await wait(300); busy = false; M.save();
}

// ---------- vào và ra khỏi tiệm ----------
export async function visit(i) {
  if (busy) return; const u = S.s.floors[S.s.floor].units[i]; if (!u) return; busy = true; close(); play('tap'); W.focusUnit(i, 1.5); const d = $('#fade');
  const wait = t => new Promise(r => setTimeout(r, t)); const ready = Promise.race([W.preRoom(u.id).catch(() => {}), wait(4000)]); await wait(230); d.classList.add('on'); await Promise.all([ready, wait(190)]);
  if (M.enter(i)) { W.home(); coachDone(0); lastHud = ''; hud(true); } d.classList.remove('on'); busy = false;
}
export async function goOut() {
  if (busy || !S.room) return; busy = true; close(); const d = $('#fade'), i = S.room.unit; d.classList.add('on'); await new Promise(r => setTimeout(r, 190));
  M.exitRoom(); W.home(); W.place(i); lastHud = ''; hud(true); d.classList.remove('on'); busy = false;
}

// ---------- xử lý bấm nút ----------
function act(r, good) { if (!r.ok) { play('bad'); toast(r.msg); return false; } play(good || 'good'); return true; }
const A = {
  close, home() { close(); W.home(); }, out() { goOut(); }, upgrades(d) { open('shop', { i: +d.i }); }, crew(d) { open('crew', { i: +d.i }); }, hireCrew() { const u = S.s.floors[S.s.floor].units[arg.i], t = D.ROOMS[u.id].crew[u.crew]?.title; if (act(M.hireCrew(S.s.floor, arg.i))) toast(`${t} bắt đầu làm việc!`); }, shopTab(d) { arg.t = d.t; arg.id = null; }, coach() { S.s.coach++; }, zin() { W.zoomStep(1.4); }, zout() { W.zoomStep(1 / 1.4); },
  lift() { open('lift'); }, goto(d) { ride(+d.i); }, tasks() { open('tasks'); }, event() { open('event'); }, settings() { open('settings'); }, shops() { open('shops'); }, report() { open('report'); }, staff() { open('staff'); },
  build() { const i = S.s.floors.findIndex(f => f.state === 'none'); if (i < 0) return toast(S.s.floors.some(f => f.state === 'build') ? 'Đang xây tầng cuối cùng' : 'Bạn đã xây hết 5 tầng'); A.buildAt({ i }); },
  buildAt(d) { const i = +d.i, w = lockWhy(i); if (w) { play('bad'); return toast(w); } const used = S.s.floors.map(f => f.theme); open('build', { i, theme: Object.keys(D.THEMES).find(k => k !== 'market' && !used.includes(k)) || 'food' }); },
  theme(d) { arg.theme = d.t; }, doBuild() { const i = arg.i; if (act(M.buildFloor(i, arg.theme))) { coachDone(4); i === S.s.floor ? close() : ride(i); } }, rush(d) { act(M.rush(+d.i)); },
  pickShop(d) { if (d.off) { play('bad'); return toast(d.off); } arg.id = d.id; },
  doOpen() { const { i, id } = arg; if (act(M.openShop(S.s.floor, i, id))) { coachDone(2); if (view === 'open') close(); W.focusUnit(i); toast(`${D.SHOP[id].name} đã mở cửa! Chạm vào tiệm để xem bên trong.`); } },
  collect(d) { const n = M.collect(S.s.floor, +d.i); if (n) { play('coin'); coachDone(1); } },
  up(d) { act(M.upgrade(S.s.floor, arg.i, d.id)); },
  async seeShop(d) { const f = +d.f, i = +d.i; close(); if (f !== S.s.floor) await ride(f); await visit(i); },
  async seeEmpty(d) { const f = +d.f; if (f !== S.s.floor) await ride(f); const i = S.s.floors[f].units.indexOf(null); W.focusUnit(i); open('open', { i }); },
  person(d) { open('person', { id: +d.id }); }, back() { arg.sure ? arg.sure = false : open('staff'); }, askFire() { arg.sure = true; }, fire() { M.fire(arg.id); open('staff'); }, move(d) { M.staffBy(arg.id).floor = +d.i; M.save(); },
  shifts() { open('shifts', { f: S.s.floors[S.s.floor].state === 'open' ? S.s.floor : 0 }); }, shiftFloor(d) { arg.f = +d.i; }, cell(d) { const p = M.staffBy(+d.id); p.shifts[+d.i] = !p.shifts[+d.i]; M.save(); },
  hiring() { open('hiring'); }, skip() { M.skipCand(0); }, hire() { const n = S.s.cands[0]?.name; if (act(M.hire(0))) { toast(`${n} đã vào làm, trực ca sáng và chiều`); } },
  claim(d) { if (act(M.claim(d.id), 'coin')) coachDone(3); }, chest() { act(M.openChest()); }, ad() { if (act(M.advert())) toast('Khách tới gấp đôi trong 45 giây!'); },
  solve(d) { if (act(M.solve(d.h))) { close(); toast('Xong! Khách vui trở lại.'); } }, nextday() { M.nextDay(); play('good'); close(); toast(`Chào ngày ${S.s.day}!`); },
  sound() { S.s.sound = !S.s.sound; setSound(S.s.sound); M.save(); }, askWipe() { arg.sure = true; }, wipe() { M.wipe(); location.reload(); },
};
export function bind() {
  const app = $('#app');
  addEventListener('pointerdown', () => { down = true; }, true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { down = false; }, 60), true);
  for (const id of ['#hud', '#panel']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || busy) return; const a = b.dataset.a; if (!['collect', 'claim', 'doOpen', 'doBuild', 'hire', 'up', 'ad', 'solve'].includes(a)) play('tap'); A[a]({ ...b.dataset }); hud(true); put(true); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && view && !['dayend'].includes(view)) close(); });
  for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault());
  app.addEventListener('contextmenu', e => e.preventDefault());
}
export function onWorldTap(kind, i) {
  if (kind === 'cash') { if (M.collect(S.s.floor, i)) { play('coin'); coachDone(1); } }
  else if (kind === 'shop') return visit(i); else if (kind === 'out') return goOut(); else if (kind === 'crew') { play('tap'); open('crew', { i: S.room.unit }); }
  else if (kind === 'empty') { play('tap'); open('open', { i }); }
  else if (kind === 'lift') { play('tap'); open('lift'); }
  hud(true);
}
// thông báo từ mô phỏng; bảng quan trọng chờ nhau, không đè lên bảng đang mở
const queue = [];
export function notify(type, data) {
  if (type === 'level') { play('good'); queue.push(['level', { lv: data }]); } else if (type === 'floor') { play('good'); queue.push(['floor', { i: data }]); }
  else if (type === 'dayend') { open('dayend'); play('good'); } else if (type === 'event') { play('bad'); toast('Có sự cố! Bấm nút đỏ để xử lý.'); }
}
export function flush() { if (S.s?.waiting && view !== 'dayend' && !busy && !view) return open('dayend'); if (!view && !busy && !down && queue.length) open(...queue.shift()); }

// ---------- màn mở đầu ----------
export function splash(saved, start) {
  const c = $('#cover'); let mgr = 0, name = 'AOEN Mall';
  const first = () => {
    c.innerHTML = `<div class="splash"><h1 class="sign">${saved ? esc(S.s.name) : 'AOEN Mall'}</h1><p class="slogan">Xây tầng, mở tiệm, làm chủ cả toà nhà</p><div class="art"><img src="${pic('cherry')}" alt="" style="width:46%;left:-14%;bottom:6%"><img src="${pic('cherry')}" alt="" style="width:46%;right:-14%;bottom:6%;transform:scaleX(-1)"><img src="${pic('aoen')}" alt="" style="width:88%;left:6%"><img src="${pic('cat0')}" alt="" style="height:36%;left:6%;bottom:-5%"><img src="${pic('cat7')}" alt="" style="height:36%;right:6%;bottom:-5%;transform:scaleX(-1)"></div><button class="btn" id="go">${saved ? `Chơi tiếp · Ngày ${S.s.day}` : 'Bắt đầu'}</button></div>`;
    $('#go').onclick = () => { play('good'); saved ? done() : make(); };
  };
  const make = () => {
    c.style.background = 'var(--bg)'; const P = [['An', 'Quản lý khéo tay'], ['Bình', 'Quản lý cẩn thận']];
    c.innerHTML = `<form class="make"><h2>Bạn muốn vào vai ai?</h2><div class="grid">${P.map(([n, t], i) => `<button type="button" class="pick ${i ? '' : 'sel'}" data-m="${i}" aria-pressed="${!i}"><img src="${pic('mgr' + i)}" alt=""><span class="t">${n}</span><small class="mut">${t}</small></button>`).join('')}</div><label for="nm"><b class="t">Tên trung tâm thương mại</b></label><input id="nm" maxlength="16" value="${name}" autocomplete="off" enterkeyhint="done"><div class="chip"><img src="${pic('i_gift')}" alt=""><span class="m t">Vốn khởi nghiệp</span><span class="n" style="font-size:20px">${cost(50000)}</span></div><button class="btn">Khai trương</button></form>`;
    c.querySelectorAll('.pick').forEach(b => { b.onclick = () => { mgr = +b.dataset.m; c.querySelectorAll('.pick').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); }); play('tap'); }; });
    c.querySelector('form').onsubmit = e => { e.preventDefault(); name = $('#nm').value.trim() || 'AOEN Mall'; document.activeElement.blur(); M.newGame(mgr, name); M.save(); play('good'); done(); };
  };
  const done = () => { c.remove(); $('#hud').hidden = false; $('#mini').hidden = false; setSound(S.s.sound); hud(true); start(); };
  first();
}
