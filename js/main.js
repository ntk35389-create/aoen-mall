import * as M from './sim.js';
import * as W from './world.js';
import * as UI from './ui.js';
const $ = q => document.querySelector(q);

async function boot() {
  try {
    await Promise.all([W.loadImages(p => { $('#loadbar').style.width = p * 100 + '%'; }), ...['800 20px "Baloo 2"', '700 14px Nunito'].map(f => document.fonts.load(f, 'Mở tiệm').catch(() => {}))]);
  } catch (e) { $('#loadtext').textContent = 'Không tải được hình. Kiểm tra mạng rồi mở lại trang.'; console.error(e); return; }
  const saved = M.load();
  UI.bind(); M.on(UI.notify); UI.splash(saved, () => start(saved));
}
function start(saved) {
  W.init($('#world'), $('#mini'), UI.onWorldTap);
  const s = M.S.s, away = saved ? M.offline() : 0; if (away > 0) UI.open('away', { n: away });
  let last = performance.now(), ui = 0, x0 = W.cam.x;
  const frame = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!document.hidden) { M.tick(dt || .001); W.draw(dt); ui += dt; if (ui > .4) { ui = 0; UI.refresh(); UI.flush(); if (s.coach === 0 && Math.abs(W.cam.x - x0) > 350) UI.coachDone(0); } }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // rời app thì lưu, quay lại thì tính tiền lúc vắng mặt
  document.addEventListener('visibilitychange', () => { if (!M.S.s) return; if (document.hidden) M.save(); else { const n = M.offline(); last = performance.now(); if (n > 0 && !UI.isOpen()) UI.open('away', { n }); } });
  addEventListener('pagehide', () => M.save());
}
if (new URLSearchParams(location.search).has('test')) window.__game = { M, W, UI };
boot();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
