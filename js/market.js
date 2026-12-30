// Thị trường: nhu cầu của bốn ngành lên xuống theo đợt, giá cổ phiếu bốn công ty đi theo nhu cầu đó, và các vụ hùn vốn.
// Nhu cầu cũng làm giá bán của các tiệm cùng ngành trong trung tâm lên xuống, nên tin thị trường ảnh hưởng tới cả hai.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Mỗi ngành có một công ty trên sàn. base: giá một cổ phiếu lúc mở màn. */
export const CO = {
  market: { name: 'Chợ Nắng', of: 'Chợ tươi', icon: '🥬', base: 40, up: ['Mùa trái cây ngon tới sớm', 'Nhà nhà rủ nhau nấu ăn'], dn: ['Mưa làm rau trái xấu mã', 'Hàng tươi về quá nhiều'] },
  food: { name: 'Bếp Mèo', of: 'Ẩm thực', icon: '🍜', base: 60, up: ['Sắp tới mùa lễ ăn uống', 'Món mới nổi khắp mạng'], dn: ['Mọi người rủ nhau ăn kiêng', 'Quán vỉa hè mọc khắp nơi'] },
  fashion: { name: 'Lụa Mượt', of: 'Thời trang', icon: '👗', base: 90, up: ['Tuần lễ thời trang sắp mở', 'Ai cũng sắm đồ mùa mới'], dn: ['Đồ cũ đang thành mốt', 'Khách để dành tiền, ít mua đồ'] },
  fun: { name: 'Vui Vẻ', of: 'Giải trí', icon: '🎡', base: 120, up: ['Học sinh sắp được nghỉ', 'Phim hay ra rạp liên tục'], dn: ['Mùa thi tới, ít ai đi chơi', 'Trời đẹp, khách ra công viên'] },
};
export const KEYS = Object.keys(CO);
export const FEE = .01, DIVIDEND = .008, TRUE = .75, CAP = .4, SEEN = 8; // phí mua bán, cổ tức mỗi tối, tỉ lệ tin đúng, phần tài sản tối đa cho một công ty, số ngày trên biểu đồ

export function newMarket() {
  const co = {}; for (const k of KEYS) co[k] = { heat: 1, dir: 0, left: 2, val: CO[k].base, hist: [CO[k].base] };
  return { co, hold: {}, news: null, bets: [], season: null, wait: 11, dir: Math.random() < .5 ? 1 : -1 };
}
// Mùa: vài tuần một lần cả khu đông vui hoặc ế khách mấy ngày liền, báo trước WARN ngày để kịp giữ tiền hay chuẩn bị hàng.
export const SEASON = { boom: 1.3, slump: .6, days: 4, warn: 3 };
export const season = mk => mk.season ? SEASON[mk.season.dir > 0 ? 'boom' : 'slump'] : 1;
export const quote = (mk, k) => Math.max(1, Math.round(mk.co[k].val * mk.co[k].heat ** 1.2 * season(mk) ** .35 * 10) / 10);
/** Giá bán của tiệm thuộc ngành k so với bình thường. */
export const demand = (mk, k) => (mk.co[k] ? mk.co[k].heat ** .7 : 1) * season(mk);

/** Sang ngày mới: các ngành đang có đợt thì đi tiếp, hết đợt thì về dần mức thường; mỗi ngày có thể có một tin về đợt sắp tới. */
export function step(mk, rng = Math.random) {
  if (mk.season && --mk.season.left <= 0) mk.season = null;
  if (!mk.season && --mk.wait <= 0) { mk.season = { dir: mk.dir, left: SEASON.days }; mk.dir = rng() < .75 ? -mk.dir : mk.dir; mk.wait = 9 + Math.floor(rng() * 4); }
  if (mk.news) { // tin hôm qua thành thật, hoặc không
    const { k, dir } = mk.news, c = mk.co[k], r = rng(); c.dir = r < TRUE ? dir : r < TRUE + (1 - TRUE) / 2 ? 0 : -dir; c.left = 3 + Math.floor(rng() * 2); mk.news = null;
  }
  for (const k of KEYS) {
    const c = mk.co[k]; c.val *= 1.004;
    if (c.dir) c.heat *= 1 + c.dir * (.035 + rng() * .035); else c.heat += (1 - c.heat) * .16 + (rng() - .5) * .05;
    c.heat = clamp(c.heat, .6, 1.6); if (--c.left <= 0) { c.dir = 0; c.left = 99; }
    c.hist.push(quote(mk, k)); if (c.hist.length > SEEN) c.hist.shift();
  }
  const calm = KEYS.filter(k => !mk.co[k].dir); if (calm.length && rng() < .6) {
    const k = calm[Math.floor(rng() * calm.length)], h = mk.co[k].heat, dir = rng() < clamp(.5 + (1 - h) * 1.6, .1, .9) ? 1 : -1, t = CO[k][dir > 0 ? 'up' : 'dn'];
    mk.news = { k, dir, t: t[Math.floor(rng() * t.length)] };
  }
}

// ---------- cổ phiếu ----------
export const held = (mk, k) => mk.hold[k] ? mk.hold[k].n * quote(mk, k) : 0;
export const stocks = mk => KEYS.reduce((n, k) => n + held(mk, k), 0);
/** Mua n xu cổ phiếu; phí trừ luôn vào số cổ phiếu nhận được. */
export function buy(mk, k, n) { const h = mk.hold[k] ||= { n: 0, cost: 0 }; h.n += n * (1 - FEE) / quote(mk, k); h.cost += n; }
/** Bán một phần (0 tới 1) số đang giữ, trả về số xu nhận được. */
export function sell(mk, k, part = 1) { const h = mk.hold[k]; if (!h) return 0; const got = Math.round(held(mk, k) * part * (1 - FEE)); h.n *= 1 - part; h.cost *= 1 - part; if (part >= 1) delete mk.hold[k]; return got; }

// ---------- hùn vốn: góp tiền, mấy ngày sau mới biết lời hay lỗ ----------
// win: cơ hội thành công. up, dn: nhận lại bao nhiêu lần số đã góp. lift: chỉ số nào cao thì cơ hội tăng.
export const DEALS = {
  fair: { who: [1, 'party'], t: 'Rủ góp vốn mở hội chợ', d: 'Hội chợ mèo cuối tuần cần thêm vốn. Khách của bạn càng vui thì càng đông.', lift: 'happy', win: .5, up: 1.8, dn: .4, days: 2 },
  brand: { who: [6, 'beret'], t: 'Nhãn áo mới tìm người góp vốn', d: 'Bộ sưu tập đầu tiên sắp ra. Trung tâm bán hàng tốt thì nhãn này dễ nổi.', lift: 'q', win: .5, up: 1.9, dn: .35, days: 3 },
  truck: { who: [4, 'cap'], t: 'Hùn vốn đội xe đồ ăn', d: 'Xe chạy khắp phố bán hàng của bạn. Nhân viên vui thì chạy tốt.', lift: 'mood', win: .45, up: 1.8, dn: .45, days: 2 },
  app: { who: [2, 'phones'], t: 'Ứng dụng đi chợ hộ', d: 'Ý tưởng lớn, rủi ro cũng lớn. Thành công thì lời gấp ba.', lift: null, win: .36, up: 3.2, dn: .1, days: 4 },
  lend: { who: [5, 'straw'], t: 'Tiệm hàng xóm hỏi vay', d: 'Bác hàng xóm vay để sửa tiệm, hứa trả thêm chút lãi.', lift: null, win: .92, up: 1.2, dn: .5, days: 3 },
};
export const chance = (id, s) => { const d = DEALS[id]; return clamp(Math.round((d.win + (d.lift ? (s[d.lift] - 45) / 120 : 0)) * 20) / 20, .1, .95); };
