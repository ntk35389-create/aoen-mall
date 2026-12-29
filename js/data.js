// Dữ liệu tĩnh của game: kích thước tầng, tiệm, nhân viên, sự cố, nhiệm vụ.
export const WORLD = { w: 3800, h: 2960 };
export const ROOM = { w: 900, h: 1200 };     // bên trong một tiệm
// Toà nhà nhìn chéo: hai dãy tiệm liền vách toả ra từ góc trong cùng, ở giữa là thang máy kính và màn hình lớn.
// yb: chân tường ở góc trong; flat: nửa bề rộng đoạn tường giữa; sx, sy: một tiệm chạy bao xa theo ngang và dọc.
// front, fw: mép trước của sảnh (so với yb) và nửa bề rộng đoạn có cổng.
export const MALL = { cx: 1900, yb: 1120, flat: 150, sx: 320, sy: 160, n: 5, front: 1465, fw: 460, h: 410 };
const { cx: CX, yb: YB } = MALL, at = (x, y) => ({ x: CX + x, y: YB + y });
export const wallY = x => YB + Math.max(0, Math.abs(x - CX) - MALL.flat) / 2;
// Ô chẵn ở dãy trái, ô lẻ ở dãy phải, đánh số từ góc trong ra. x, y: giữa chân cửa.
// door: chỗ khách bước vào; out: chỗ đứng trước cửa.
export const SLOTS = Array.from({ length: MALL.n * 2 }, (_, i) => {
  const side = i % 2 ? 1 : -1, k = i >> 1, x = CX + side * (MALL.flat + (k + .5) * MALL.sx), y = wallY(x);
  return { x, y, side, k, door: [x - side * 14, y + 14], out: [x - side * 46, y + 92] };
});
export const UNITS = SLOTS.length;
// hành lang: một vòng khép kín đi sát hai dãy tiệm rồi vòng qua phía cổng
export const LOOP = [[-160, 180], [160, 180], [1460, 815], [470, 1120], [-470, 1120], [-1460, 815]].map(([x, y]) => [CX + x, YB + y]);
export const MID = [CX, YB + 640];
// lối vào: thang máy, hai đầu dãy, cổng chính (chỉ tầng trệt)
export const ENTRY = [at(0, 62), at(-1655, 808), at(1655, 808), at(0, 1230), at(0, 1230)];
export const entryOn = fl => fl ? ENTRY.slice(0, 3) : ENTRY;

// Số radian của chu kỳ bước cho mỗi đơn vị cơ thể đi được. Một chu kỳ (hai bước) dài khoảng 161 đơn vị, đo từ độ sải chân trong rig.js.
export const STEP = .039;
export const HOUR = 12;            // số giây thật cho 1 giờ trong game
export const OPEN_H = 8, CLOSE_H = 22;
export const SHIFTS = [
  { name: 'Sáng', from: 8, to: 13 },
  { name: 'Chiều', from: 13, to: 18 },
  { name: 'Tối', from: 18, to: 22 },
];

const S = (id, name, cost, rate, lv) => ({ id, name, cost, rate, lv });
// rate: doanh thu ước tính mỗi giờ trong game
export const THEMES = {
  market: { name: 'Chợ tươi', perk: 'Giá mở tiệm rẻ nhất', shops: [
    S('apple', 'Trái cây', 3000, 260, 1), S('donut', 'Bánh ngọt', 4500, 320, 1), S('coffee', 'Cà phê', 6000, 370, 1),
    S('flower', 'Tiệm hoa', 7500, 410, 2), S('fish', 'Hải sản', 9500, 480, 3), S('toy', 'Đồ chơi', 12000, 560, 4)] },
  food: { name: 'Ẩm thực', perk: '+15% khách buổi tối', shops: [
    S('tea', 'Trà sữa', 8500, 420, 1), S('icecream', 'Kem tươi', 7000, 390, 1), S('noodle', 'Mì cay', 12000, 560, 2),
    S('juice', 'Nước ép', 14000, 610, 3), S('pizza', 'Pizza', 18000, 720, 4), S('sushi', 'Sushi', 24000, 880, 5)] },
  fashion: { name: 'Thời trang', perk: 'Đơn hàng giá trị cao', shops: [
    S('hat', 'Tiệm mũ', 9000, 440, 1), S('sneaker', 'Giày thể thao', 13000, 580, 2), S('book', 'Nhà sách', 11000, 520, 2),
    S('lipstick', 'Mỹ phẩm', 17000, 690, 3), S('dress', 'Váy đầm', 22000, 830, 4), S('camera', 'Máy ảnh', 30000, 1020, 6)] },
  fun: { name: 'Giải trí', perk: 'Khách vui, dễ mua thêm', shops: [
    S('claw', 'Gắp thú', 10000, 470, 1), S('arcade', 'Game thùng', 15000, 630, 2), S('guitar', 'Nhạc cụ', 18000, 700, 3),
    S('mic', 'Karaoke', 23000, 850, 4), S('bowling', 'Bowling', 29000, 990, 5), S('cinema', 'Rạp phim', 40000, 1280, 7)] },
};
export const SHOP = {};
for (const [t, th] of Object.entries(THEMES)) for (const s of th.shops) SHOP[s.id] = { ...s, theme: t };

export const FLOORS = [
  { cost: 0, time: 0, lv: 1 },
  { cost: 24000, time: 60, lv: 2 },
  { cost: 45000, time: 90, lv: 3 },
  { cost: 90000, time: 120, lv: 5 },
  { cost: 160000, time: 180, lv: 7 },
];

export const UPGRADES = [
  { id: 'machine', name: 'Máy móc', desc: 'Phục vụ nhanh hơn 20%', cost: 2100, icon: 'i_build' },
  { id: 'seats', name: 'Chỗ xếp hàng', desc: 'Thêm 1 khách chờ được', cost: 1400, icon: 'i_shop' },
  { id: 'till', name: 'Quầy thu ngân', desc: 'Két chứa thêm 60% tiền', cost: 1800, icon: 'i_report' },
  { id: 'decor', name: 'Trang trí', desc: 'Giá bán +8%, khách vui hơn', cost: 1900, icon: 'i_gift' },
];
export const UP_MAX = 5;

export const ROLES = {
  barista: { name: 'Pha chế', job: 'Bán hàng', perk: 'Các tiệm trên tầng phục vụ nhanh hơn' },
  cashier: { name: 'Thu ngân', job: 'Thu tiền', perk: 'Tự gom tiền trong két cho cả tầng' },
  baker: { name: 'Thợ bánh', job: 'Làm bánh', perk: 'Giá bán trên tầng cao hơn' },
  guard: { name: 'Bảo vệ', job: 'Tuần tra', perk: 'Ít sự cố hơn' },
  cleaner: { name: 'Lao công', job: 'Dọn sảnh', perk: 'Khách hài lòng hơn' },
  tech: { name: 'Kỹ thuật', job: 'Bảo trì', perk: 'Sửa sự cố rẻ, xây nhanh hơn 20%' },
};
// face: ảnh chân dung; cat: hình đi lại trong tầng
export const FACES = [
  { face: 0, cat: 1, role: 'barista' }, { face: 1, cat: 0, role: 'cashier' }, { face: 2, cat: 3, role: 'guard' },
  { face: 3, cat: 2, role: 'cleaner' }, { face: 4, cat: 5, role: 'tech' }, { face: 5, cat: 6, role: 'baker' }, { face: 6, cat: 6, role: 'barista' },
];
export const NAMES = ['Mai', 'Hoa', 'Hùng', 'Lan', 'Tú', 'Đức', 'Nhi', 'Bông', 'Mướp', 'Miu', 'Sữa', 'Cam', 'Mun', 'Vàng', 'Bơ', 'Đậu', 'Mít', 'Kẹo', 'Bún', 'Na'];
export const QUOTES = [
  'Mình làm quen tay rồi, đông mấy cũng cân được!', 'Cho mình một chỗ nắng là làm cả ngày.', 'Mình ít ngủ gật lắm, thật đấy.',
  'Khách cười là mình vui.', 'Mình học việc nhanh, trả lương bằng cá cũng được.', 'Đi làm đúng giờ, chỉ trễ khi có mưa.',
];

export const EVENTS = [
  { id: 'lift', title: 'Thang máy bị kẹt!', short: 'Thang máy kẹt!', img: 'stuck', text: 'Có 1 khách mắc giữa hai tầng. Bạn xử lý sao?', tech: 'sửa', cost: 2500, hit: 8 },
  { id: 'power', title: 'Đèn chập chờn!', short: 'Đèn chập chờn!', img: 'i_build', text: 'Một dãy tiệm mất điện, khách đang ngơ ngác.', tech: 'thay cầu dao', cost: 1800, hit: 6 },
  { id: 'spill', title: 'Đổ trà sữa!', short: 'Sàn bị đổ nước!', img: 'cat7', text: 'Trân châu lăn khắp sảnh, coi chừng trượt chân.', tech: 'dọn giúp', cost: 1200, hit: 5 },
];

export const MISSIONS = [
  { id: 'shops', icon: 'i_shop', text: n => `Mở ${n} cửa hàng`, steps: [3, 5, 8, 12, 16, 22, 30], coin: 1500, value: s => s.stats.shops },
  { id: 'serve', icon: 'i_staff', text: n => `Phục vụ ${n} khách`, steps: [20, 60, 150, 300, 600, 1200, 2500], coin: 1200, value: s => s.stats.served },
  { id: 'floors', icon: 'i_mall', text: n => `Xây đến tầng ${n}`, steps: [2, 3, 4, 5], coin: 4000, value: s => s.floors.filter(f => f.state === 'open').length },
  { id: 'hire', icon: 'i_staff', text: n => `Tuyển ${n} nhân viên`, steps: [1, 3, 5, 8, 12], coin: 1500, value: s => s.stats.hired },
  { id: 'upg', icon: 'i_build', text: n => `Nâng cấp tiệm ${n} lần`, steps: [2, 6, 15, 30, 60, 100], coin: 1400, value: s => s.stats.upgrades },
];

// Đồ trang trí trên sàn. y là chân đế; flip: lật ngang. on: 0 chỉ có ở tầng trệt (đài phun nước), 1 chỉ có ở tầng trên (giếng trời).
const both = (k, x, y, w, o = {}) => [{ k, ...at(x, y), w, ...o }, { k, ...at(-x, y), w, ...o, flip: !o.flip }];
export const PROPS = [
  { k: 'glasslift', ...at(0, 26), w: 200 }, { k: 'luckyfount', ...at(0, 850), w: 560, on: 0 },
  ...both('blossom', 285, 500, 140, { on: 0 }), ...both('blossom', 400, 900, 140, { on: 0 }), ...both('lamp', 520, 760, 104, { on: 0 }),
  ...both('planter', 455, 610, 170, { on: 0 }), ...both('benchiso', 255, 1015, 172), ...both('lamp', 1240, 830, 104),
  { k: 'cart', ...at(-1100, 800), w: 165 }, { k: 'ride', ...at(1100, 800), w: 170 },
  ...both('palm', 640, 560, 150, { on: 1 }), ...both('palm', 1390, 968, 150), ...both('blossom', 560, 1375, 150),
  { k: 'palm', ...at(0, 1400), w: 200, on: 1 }, ...both('blossom', 260, 1400, 150, { on: 1 }),
];
export const propsOn = fl => PROPS.filter(p => p.on === undefined || p.on === (fl ? 1 : 0));

// Ghế trên sảnh: mỗi bàn 2 ghế đối diện, mỗi ghế dài 2 chỗ.
export const CHAIR_DX = 84;
export const TABLES = [[700, 700], [720, 900], [930, 800]].flatMap(([x, y]) => [-x, x].map(d => ({ ...at(d, y), w: 132 })));
export const SEATS = [
  ...TABLES.flatMap((t, i) => [-1, 1].map(d => ({ x: t.x + d * CHAIR_DX, y: t.y + 6, dir: -d, table: i, lift: 0, stand: [t.x + d * (CHAIR_DX + 46), t.y + 2] }))),
  ...PROPS.filter(p => p.k === 'benchiso').flatMap(p => { const f = p.flip ? 1 : -1; return [-1, 1].map(d => ({ x: p.x + d * 36 - f * 8, y: p.y - 44 + d * 18 * -f, dir: f, bench: p.x, lift: 20, stand: [p.x + f * 40 + d * 34, p.y + 26] })); }),
];

// Món khách cầm trên tay sau khi mua; EAT là món ăn uống được khi ngồi.
export const GOOD = {
  apple: 'apple', donut: 'donut', coffee: 'coffee', flower: 'flower', fish: 'fish', toy: 'toy',
  tea: 'tea', icecream: 'icecream', noodle: 'bag', juice: 'juice', pizza: 'pizza', sushi: 'fish',
  claw: 'toy', arcade: 'popcorn', guitar: 'bag', mic: 'juice', bowling: 'juice', cinema: 'popcorn',
};
export const EAT = new Set(['apple', 'donut', 'coffee', 'fish', 'tea', 'icecream', 'juice', 'pizza', 'popcorn']);

// Trang phục và việc nhân viên làm khi dừng lại
export const GEAR = {
  barista: { hat: 'visor', act: 'serve' }, cashier: { hat: 'visor', act: 'wave' }, baker: { hat: 'chef', act: 'serve' },
  guard: { hat: 'cap', act: 'look' }, cleaner: { tool: 'broom', act: 'sweep' }, tech: { hat: 'helmet', tool: 'wrench', act: 'fix' },
};

// ---------- bên trong tiệm ----------
// Mỗi tiệm: màu chủ đạo (tạp dề, mặt tiền), quầy nằm bên trái (0) hay phải (1), có bàn ngồi ăn tại chỗ không,
// và 3 nhân viên: [chức danh, mèo, mũ, đồ nghề, động tác]. Người đầu là chủ tiệm, hai người sau tuyển thêm.
const R = (apron, flip, cafe, ...crew) => ({ apron, flip, cafe, crew: crew.map(([title, cat, hat, tool, act]) => ({ title, cat, hat, tool, act })) });
export const ROOMS = {
  apple: R('#4FA85B', 0, 0, ['Chủ sạp trái cây', 0, 'straw', '', 'serve'], ['Người chọn quả', 1, 'straw', 'g:apple', 'show'], ['Người gọt trái cây', 4, '', 'knife', 'chop']),
  donut: R('#F08BB0', 1, 1, ['Chủ tiệm bánh', 6, 'bonnet', '', 'serve'], ['Thợ nhào bột', 5, 'chef', 'pin', 'stir'], ['Người bày bánh', 1, 'bonnet', 'g:donut', 'show']),
  coffee: R('#7A5138', 0, 1, ['Chủ quán cà phê', 4, 'flat', '', 'serve'], ['Thợ pha chế', 7, 'flat', 'pot', 'pour'], ['Thợ rang hạt', 5, '', 'ladle', 'stir']),
  flower: R('#7CC79B', 1, 0, ['Chủ tiệm hoa', 1, 'crown', '', 'serve'], ['Thợ bó hoa', 6, 'crown', 'scissors', 'chop'], ['Người tưới cây', 2, 'straw', 'g:flower', 'show']),
  fish: R('#3E86D6', 0, 0, ['Chủ vựa hải sản', 3, 'rain', '', 'serve'], ['Người chọn cá', 4, 'rain', 'g:fish', 'show'], ['Thợ làm cá', 7, 'rain', 'knife', 'chop']),
  toy: R('#F4B52E', 1, 0, ['Chủ tiệm đồ chơi', 5, 'party', '', 'serve'], ['Người thử đồ chơi', 0, 'party', 'g:toy', 'show'], ['Thợ gói quà', 6, '', 'scissors', 'chop']),
  tea: R('#EE8A62', 1, 1, ['Chủ tiệm trà sữa', 7, 'visor', '', 'serve'], ['Thợ lắc trà', 2, 'visor', 'shaker', 'shake'], ['Thợ nấu trân châu', 1, '', 'ladle', 'stir']),
  icecream: R('#F59AB8', 0, 1, ['Chủ tiệm kem', 6, 'bonnet', '', 'serve'], ['Thợ múc kem', 1, 'bonnet', 'scoop', 'stir'], ['Người rắc cốm', 0, '', 'g:icecream', 'show']),
  noodle: R('#C93A3A', 0, 1, ['Chủ quán mì', 5, 'hachi', '', 'serve'], ['Bếp trưởng', 0, 'chef', 'ladle', 'stir'], ['Thợ thái đồ', 3, 'hachi', 'knife', 'chop']),
  juice: R('#F2932B', 1, 1, ['Chủ quầy nước ép', 0, 'straw', '', 'serve'], ['Thợ ép trái cây', 5, 'visor', 'shaker', 'shake'], ['Thợ cắt trái cây', 7, '', 'knife', 'chop']),
  pizza: R('#D94F3D', 1, 1, ['Chủ tiệm pizza', 2, 'chef', '', 'serve'], ['Thợ nướng lò', 5, 'chef', 'peel', 'stir'], ['Thợ cán bột', 6, '', 'pin', 'stir']),
  sushi: R('#33508F', 0, 1, ['Bếp trưởng sushi', 3, 'hachi', '', 'serve'], ['Thợ thái cá', 7, 'hachi', 'knife', 'chop'], ['Người bưng món', 1, 'hachi', 'g:fish', 'show']),
  hat: R('#A585DC', 0, 0, ['Chủ tiệm mũ', 6, 'beret', '', 'serve'], ['Thợ may mũ', 1, 'beret', 'scissors', 'chop'], ['Người tư vấn', 4, 'straw', '', 'wave']),
  sneaker: R('#3F8FE0', 1, 0, ['Chủ tiệm giày', 7, 'sweat', '', 'serve'], ['Người chạy thử giày', 5, 'sweat', '', 'jog'], ['Người tư vấn cỡ', 0, 'sweat', '', 'wave']),
  book: R('#B9803A', 0, 1, ['Chủ nhà sách', 4, 'glasses', '', 'serve'], ['Thủ thư', 2, 'glasses', 'tome', 'show'], ['Người kể chuyện', 6, '', 'tome', 'read']),
  lipstick: R('#EA6C98', 1, 0, ['Chủ tiệm mỹ phẩm', 6, 'crown', '', 'serve'], ['Thợ trang điểm', 1, 'beret', 'brush', 'chop'], ['Người tư vấn màu', 2, '', 'brush', 'show']),
  dress: R('#F08C7E', 0, 0, ['Chủ tiệm váy', 1, 'beret', '', 'serve'], ['Thợ may', 4, 'glasses', 'scissors', 'chop'], ['Người phối đồ', 6, '', 'g:bag', 'show']),
  camera: R('#6E9A78', 1, 0, ['Chủ tiệm máy ảnh', 4, 'flat', '', 'serve'], ['Nhiếp ảnh gia', 5, 'beret', 'cam', 'photo'], ['Thợ sửa máy', 3, 'glasses', 'wrench', 'fix']),
  claw: R('#2FB0A6', 0, 0, ['Chủ tiệm gắp thú', 0, 'party', '', 'serve'], ['Người nạp thú bông', 1, 'visor', 'g:toy', 'show'], ['Thợ sửa máy gắp', 4, 'helmet', 'wrench', 'fix']),
  arcade: R('#7B57D6', 1, 0, ['Chủ tiệm game', 7, 'phones', '', 'serve'], ['Game thủ', 3, 'phones', '', 'cheer'], ['Thợ bảo trì máy', 5, 'helmet', 'wrench', 'fix']),
  guitar: R('#C98A28', 0, 0, ['Chủ tiệm nhạc cụ', 5, 'flat', '', 'serve'], ['Ca sĩ hát thử', 1, 'flat', 'micro', 'sing'], ['Thợ chỉnh đàn', 4, 'glasses', 'wrench', 'fix']),
  mic: R('#D6409A', 1, 1, ['Chủ quán karaoke', 2, 'phones', '', 'serve'], ['Người dẫn chương trình', 6, 'party', 'micro', 'sing'], ['Người mang nước', 0, 'visor', 'g:juice', 'show']),
  bowling: R('#2C74E0', 0, 0, ['Chủ sân bowling', 3, 'visor', '', 'serve'], ['Huấn luyện viên', 0, 'sweat', '', 'cheer'], ['Thợ chỉnh đường ném', 5, 'helmet', 'wrench', 'fix']),
  cinema: R('#B7263A', 1, 0, ['Quản lý rạp', 4, 'usher', '', 'serve'], ['Người bán bắp rang', 1, 'usher', 'g:popcorn', 'show'], ['Người soát vé', 7, 'usher', '', 'wave']),
};
export const MATCH = 1.1; // tiệm hợp chủ đề của tầng bán giá cao hơn 10%
export const CREW_PERK = ['Đứng quầy bán hàng', 'Phục vụ nhanh hơn 25%', 'Giá bán cao hơn 12%'];
/** Vị trí đồ đạc trong phòng; các tiệm có quầy bên phải thì lật ngang. */
export function room(id) {
  const { flip, cafe } = ROOMS[id], X = x => flip ? 900 - x : x;
  const tables = cafe ? [[X(672), 905], [X(672), 1105]].map(([x, y]) => ({ x, y })) : [];
  return {
    counter: { x: X(292), y: 612, w: 372 }, till: [X(292), 372],
    island: cafe ? { x: X(708), y: 650, w: 218 } : { x: X(672), y: 905, w: 300 },
    tables, seats: tables.flatMap((t, i) => [-1, 1].map(d => ({ x: t.x + d * 100, y: t.y + 6, dir: -d, table: i, stand: [t.x - (flip ? -1 : 1) * 158, t.y + 30] }))),
    queue: j => { const c = Math.floor(j / 4), r = c % 2 ? 3 - j % 4 : j % 4; return [X(300 - c * 112), 700 + r * 92]; },
    browse: cafe ? [[X(560), 700, flip ? -1 : 1], [X(800), 735, flip ? 1 : -1], [X(520), 520, flip ? -1 : 1]] : [[X(505), 930, flip ? -1 : 1], [X(835), 940, flip ? 1 : -1], [X(660), 1010, 1], [X(700), 560, 1], [X(560), 545, -1]],
    // chỗ đứng của nhân viên: chủ tiệm sau quầy, hai người còn lại mỗi người hai chỗ để đi qua đi lại
    posts: [[[X(292), 474, flip ? -1 : 1]], [[X(560), 480, flip ? 1 : -1], cafe ? [X(590), 655, flip ? -1 : 1] : [X(500), 830, flip ? -1 : 1]], [[X(770), 500, flip ? 1 : -1], cafe ? [X(800), 800, flip ? 1 : -1] : [X(806), 800, flip ? 1 : -1]]],
  };
}
