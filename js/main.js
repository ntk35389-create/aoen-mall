import * as M from './sim.js';
import * as W from './world.js';
import * as UI from './ui.js';
const $ = q => document.querySelector(q);
const { clamp } = M;

async function boot() {
  try {
    await Promise.all([W.loadImages(p => { $('#loadbar').style.width = p * 100 + '%'; }), ...['800 20px "Baloo 2"', '700 14px Nunito'].map(f => document.fonts.load(f, 'Mở tiệm').catch(() => {}))]);
  } catch (e) { $('#loadtext').textContent = 'Không tải được hình. Kiểm tra mạng rồi mở lại trang.'; console.error(e); return; }
  const saved = M.load(); if (saved) M.warm();
  UI.bind(); M.on(UI.notify); UI.splash(saved, () => start(saved));
}
function start(saved) {
  W.init($('#world'), UI.onWorldTap);
  const s = M.S.s, away = saved ? M.offline() : 0; if (away > 0) UI.notify('away', away);
  // trở lại đúng tiệm hoặc đúng góc sảnh lần trước
  if (s.view) { [W.cam.x, W.cam.y, W.cam.z] = s.view; W.nudge(); }
  if (s.inRoom != null) { const i = s.inRoom, u = s.floors[s.floor].units[i]; if (u) W.preRoom(u.id).catch(() => {}).then(() => { if (!M.S.room && !UI.isOpen() && M.enter(i)) { W.home(); UI.refresh(); } }); }
  const gift = () => { if (M.giftReady() && !UI.isOpen()) UI.open('gift'); }; // quà mỗi ngày: hiện một lần khi vào game
  if (!s.seen) { s.seen = 1; UI.open('journey', { intro: 1 }); } // nói rõ đích của game trước tiên
  let giftAt = saved ? performance.now() + 900 : Infinity;
  let last = performance.now(), ui = 0;
  const frame = now => {
    const dt = clamp((now - last) / 1000, 0, .1); last = now;
    if (!document.hidden) { const hold = UI.holding(); M.tick(dt || .001, hold); W.draw(dt, hold); ui += dt; if (ui > .4) { ui = 0; UI.refresh(); if (now > giftAt && !UI.isOpen()) { giftAt = Infinity; gift(); } UI.flush(); } }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // rời app thì lưu, quay lại thì tính tiền lúc vắng mặt
  document.addEventListener('visibilitychange', () => { if (!M.S.s) return; if (document.hidden) { M.save(); } else { const n = M.offline(); last = performance.now(); if (n > 0) UI.notify('away', n); gift(); } });
  addEventListener('pagehide', () => M.save());
}
if (new URLSearchParams(location.search).has('test')) window.__game = { M, W, UI };
boot();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
