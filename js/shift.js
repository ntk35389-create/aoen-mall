// Một ca đứng quầy: khách tới, gọi món, bạn đưa đúng món trước khi họ hết kiên nhẫn. Không đụng tới giao diện nên kiểm thử được trong Node.
import * as D from './data.js';
export const SEATS = 3, POTS = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** o: { id, lvl, fl, up, crew, price, mult, guest, easy, ease }. ease: bớt số khách cần phục vụ sau mỗi lần thua. rng để kiểm thử lặp lại được. */
export function newShift(o, rng = Math.random) {
  const kind = D.SHOP[o.id].theme, L = D.LEVELS[o.lvl], up = o.up || {}, dur = L.time + 3 * (up.machine || 0);
  return {
    ...o, kind, rng, dur, t: dur, goal: o.goal || L.goal[kind] - (o.ease || 0), items: D.ITEMS[o.id].slice(0, L.items), papers: kind === 'fashion' ? D.PAPERS.slice(0, L.papers) : [],
    pat: L.pat * (1 + .1 * (up.seats || 0)) * Math.pow(.96, o.fl || 0) * (o.easy ? 2 : 1), size: L.size,
    cats: Array(SEATS).fill(null), next: [.2, o.easy ? 5 : 1, o.easy ? 11 : 2.2], pots: Array(POTS).fill(null), sel: null,
    combo: 0, best: 0, served: 0, lost: 0, coins: 0, given: 0, helper: 0, guestAt: o.guest ? 2 + Math.floor(rng() * 3) : -1, came: 0, met: null, over: false, ev: [],
  };
}
const pick = (sh, a) => a[Math.floor(sh.rng() * a.length)];
const say = (sh, t, x = {}) => sh.ev.push({ t, ...x });
export const gold = sh => sh.t <= D.GOLD_TIME; // mười giây cuối: mọi món được nhân đôi

function arrive(sh, seat) {
  const vip = sh.came === sh.guestAt, n = vip ? Math.min(3, sh.size[1] + 1) : sh.size[0] + Math.floor(sh.rng() * (sh.size[1] - sh.size[0] + 1));
  const want = Array.from({ length: n }, () => ({ k: pick(sh, sh.items) + (sh.papers.length ? ':' + pick(sh, sh.papers)[0] : ''), done: false }));
  const pat = (sh.pat + (n - 1) * 3) * (vip ? 1.3 : 1); let look = Math.floor(sh.rng() * 8); if (sh.cats.some(c => c?.look === look)) look = (look + 3) % 8;
  sh.cats[seat] = { id: sh.came++, look: vip ? sh.guest.cat : look, vip: vip ? sh.guest : null, want, pat, max: pat, st: 'in', a: 0, show: 1.5 + .8 * n, joy: 0 };
}
/** Khách đang cần món này và sắp hết kiên nhẫn nhất. */
const needing = (sh, k) => sh.cats.map((c, i) => [c, i]).filter(([c]) => c && c.st !== 'out' && c.want.some(w => !w.done && w.k === k)).sort((a, b) => a[0].pat - b[0].pat)[0];

function give(sh, k, byHelper) {
  const hit = needing(sh, k); if (!hit) return false;
  const [c, seat] = hit; c.want.find(w => !w.done && w.k === k).done = true; sh.given++;
  if (!byHelper) { sh.combo++; sh.best = Math.max(sh.best, sh.combo); }
  const x = sh.mult * D.KINDS[sh.kind].pay * (gold(sh) ? 2 : 1) * (c.vip ? 3 : 1); let n = Math.round(sh.price * (1 + .1 * Math.min(sh.combo, 10)) * x);
  const done = c.want.every(w => w.done);
  if (done) { n += Math.round(sh.price * .6 * c.want.length * clamp(c.pat / c.max, 0, 1) * x); sh.served++; c.st = 'out'; c.a = 0; c.joy = 1.2; c.happy = true; if (c.vip) sh.met = c.vip; }
  sh.coins += n; say(sh, done ? 'done' : 'ok', { seat, n, combo: sh.combo, vip: !!c.vip, byHelper });
  if (sh.served === sh.goal && done) say(sh, 'goal');
  return true;
}
function wrong(sh) { sh.combo = 0; say(sh, 'wrong'); return false; }

/** Chạm một món trên khay. */
export function tap(sh, k) {
  if (sh.over || !sh.items.includes(k)) return false;
  if (sh.kind === 'fashion') { sh.sel = sh.sel === k ? null : k; say(sh, 'pick'); return true; }
  if (sh.kind === 'food') { const i = sh.pots.indexOf(null); if (i < 0) { say(sh, 'full'); return false; } sh.pots[i] = { k, t: 0 }; say(sh, 'pick'); return true; }
  return give(sh, k) || wrong(sh);
}
/** Chọn màu giấy cho món đang cầm. */
export function wrap(sh, paper) {
  if (sh.over) return false; if (sh.sel === null) { say(sh, 'full'); return false; }
  const k = sh.sel + ':' + paper; sh.sel = null; return give(sh, k) || wrong(sh);
}
export const cooked = p => !!p && p.t >= D.COOK && p.t < D.COOK + D.BURN;
/** Chạm một nồi: chín thì bưng ra; chưa ai gọi món đó thì để lại nồi. */
export function serve(sh, i) {
  const p = sh.pots[i]; if (sh.over || !p) return false; if (p.t >= D.COOK + D.BURN) { sh.pots[i] = null; say(sh, 'pick'); return true; } if (!cooked(p)) return false;
  if (give(sh, p.k)) { sh.pots[i] = null; return true; } return wrong(sh);
}
/** Kiểu nhớ món: chạm khách để nghe lại, đổi bằng chút kiên nhẫn. */
export function peek(sh, seat) { const c = sh.cats[seat]; if (sh.over || sh.kind !== 'fun' || !c || c.st !== 'wait' || c.show > 0) return false; c.show = 1.4; c.pat = Math.max(.5, c.pat - 1.5); say(sh, 'pick'); return true; }
/** Món nên đưa tiếp theo, dùng cho phần hướng dẫn và người phụ. */
export function hint(sh) { const c = sh.cats.filter(c => c && c.st !== 'out').sort((a, b) => a.pat - b.pat)[0]; return c ? c.want.find(w => !w.done).k : null; }

export function tick(sh, dt) {
  if (sh.over) return; const was = gold(sh); sh.t = Math.max(0, sh.t - dt); if (!was && gold(sh)) say(sh, 'gold');
  for (let i = 0; i < SEATS; i++) {
    const c = sh.cats[i];
    if (!c) { sh.next[i] -= dt; if (sh.next[i] <= 0 && sh.t > 2.5) arrive(sh, i); continue; }
    c.a = Math.min(1, c.a + dt / (c.st === 'out' ? .6 : .4)); c.joy = Math.max(0, c.joy - dt);
    if (c.st === 'in') { if (c.a >= 1) c.st = 'wait'; }
    else if (c.st === 'wait') { c.pat -= dt; c.show -= dt; if (c.pat <= 0) { c.st = 'out'; c.a = 0; sh.lost++; sh.combo = 0; say(sh, 'lost', { seat: i }); } }
    else if (c.a >= 1) { sh.cats[i] = null; sh.next[i] = (gold(sh) ? .1 : .35) + sh.rng() * .5; }
  }
  sh.pots.forEach((p, i) => { if (!p) return; const a = p.t; p.t += dt; if (a < D.COOK && p.t >= D.COOK) say(sh, 'ready'); if (a < D.COOK + D.BURN && p.t >= D.COOK + D.BURN) { sh.combo = 0; say(sh, 'burn'); } if (p.t > D.COOK + D.BURN + 1.5) sh.pots[i] = null; });
  if (sh.crew > 1) { sh.helper += dt; if (sh.helper > (sh.crew > 2 ? 5 : 9)) { const k = hint(sh); if (k) { sh.helper = 0; give(sh, k, true); } } }
  if (sh.t <= 0) { sh.over = true; say(sh, 'over'); }
}
export const won = sh => sh.served >= sh.goal;
