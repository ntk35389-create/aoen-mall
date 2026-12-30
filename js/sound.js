// Tiếng động ngắn tạo bằng WebAudio, không cần file âm thanh.
let ac; let enabled = true;
export const setSound = v => { enabled = v; };
export function play(kind, step = 0) {
  if (!enabled) return;
  try {
    if (!ac && navigator.audioSession) navigator.audioSession.type = 'ambient'; // không ngắt nhạc người chơi đang nghe, theo nút im lặng của iPhone
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const notes = { tap: [[520, 0, .06]], coin: [[880, 0, .07], [1320, .06, .12]], good: [[523, 0, .1], [659, .09, .1], [784, .18, .2]], bad: [[240, 0, .16]], pick: [[440, 0, .05]], ready: [[988, 0, .08], [1175, .07, .1]], lost: [[330, 0, .12], [220, .1, .2]], serve: [[523 * 2 ** (Math.min(step, 14) / 12), 0, .09]], served: [[523 * 2 ** (Math.min(step, 14) / 12), 0, .08], [784 * 2 ** (Math.min(step, 14) / 12), .07, .16]], lift: [[660, 0, .25], [520, .22, .35]] }[kind] || [];
    for (const [f, t, d] of notes) { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = kind === 'bad' ? 'square' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.12, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d + .02); }
  } catch { /* máy không hỗ trợ âm thanh */ }
}
