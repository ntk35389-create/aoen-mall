// Dữ liệu tĩnh của game: kích thước tầng, tiệm, tiền nong, khách quý.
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
// hành lang: một vòng khép kín đi sát hai dãy tiệm rồi vòng qua phía trước
export const LOOP = [[-160, 180], [160, 180], [1460, 815], [470, 1120], [-470, 1120], [-1460, 815]].map(([x, y]) => [CX + x, YB + y]);
export const MID = [CX, YB + 640];
// lối vào: thang máy và hai đầu dãy
export const ENTRY = [at(0, 62), at(-1655, 808), at(1655, 808)];
export const entryOn = () => ENTRY;

// Số radian của chu kỳ bước cho mỗi đơn vị cơ thể đi được. Một chu kỳ (hai bước) dài khoảng 161 đơn vị, đo từ độ sải chân trong rig.js.
export const STEP = .039;
// Mỗi chi nhánh ở một thành phố, mỗi nơi chuộng một kiểu nên phải xếp mall khác đi.
export const CITY = [
  { name: 'Hà Nội', perk: 'Nơi bắt đầu, chưa có gì đặc biệt' },
  { name: 'Đà Nẵng', perk: 'Phố biển: Hải sản, Nước ép, Kem bán gấp rưỡi', hot: ['fish', 'juice', 'icecream'] },
  { name: 'Sài Gòn', perk: 'Thích đi đôi: cặp tiệm hợp nhau thưởng gấp đôi', pair: 2 },
  { name: 'Đà Lạt', perk: 'Xứ hoa: Tiệm hoa, Cà phê, Bánh ngọt bán gấp rưỡi', hot: ['flower', 'coffee', 'donut'] },
];
export const CITIES = CITY.map(c => c.name);
export const START_MONEY = 4000;

const S = (id, name, cost, rate) => ({ id, name, cost, rate });
// rate: doanh thu ước tính mỗi giờ trong game
export const THEMES = {
  market: { name: 'Chợ tươi', perk: 'Giá mở tiệm rẻ nhất', shops: [
    S('apple', 'Trái cây', 2000, 260), S('donut', 'Bánh ngọt', 2800, 320), S('coffee', 'Cà phê', 3600, 370),
    S('flower', 'Tiệm hoa', 4200, 410), S('fish', 'Hải sản', 6500, 480), S('toy', 'Đồ chơi', 8500, 560)] },
  food: { name: 'Ẩm thực', perk: 'Đông khách hơn 10%', shops: [
    S('tea', 'Trà sữa', 8500, 420), S('icecream', 'Kem tươi', 7000, 390), S('noodle', 'Mì cay', 12000, 560),
    S('juice', 'Nước ép', 14000, 610), S('pizza', 'Pizza', 18000, 720), S('sushi', 'Sushi', 24000, 880)] },
  fashion: { name: 'Thời trang', perk: 'Món nào cũng đắt tiền', shops: [
    S('hat', 'Tiệm mũ', 9000, 440), S('sneaker', 'Giày thể thao', 13000, 580), S('book', 'Nhà sách', 11000, 520),
    S('lipstick', 'Mỹ phẩm', 17000, 690), S('dress', 'Váy đầm', 22000, 830), S('camera', 'Máy ảnh', 30000, 1020)] },
  fun: { name: 'Giải trí', perk: 'Khách hay ghé thêm tiệm khác', shops: [
    S('claw', 'Gắp thú', 10000, 470), S('arcade', 'Game thùng', 15000, 630), S('guitar', 'Nhạc cụ', 18000, 700),
    S('mic', 'Karaoke', 23000, 850), S('bowling', 'Bowling', 29000, 990), S('cinema', 'Rạp phim', 40000, 1280)] },
};
export const SHOP = {};
for (const [t, th] of Object.entries(THEMES)) for (const s of th.shops) SHOP[s.id] = { ...s, theme: t };

export const FLOORS = [
  { cost: 0, time: 0 },
  { cost: 18000, time: 20 },
  { cost: 62000, time: 30 },
  { cost: 170000, time: 45 },
  { cost: 390000, time: 60 },
];
// Mở đủ tiệm ở tầng dưới thì xây được tầng trên; lên hạng 1 thì mở chi nhánh.
export const SHOPS_NEXT = 6;
// tầng càng cao mọi thứ càng đắt, vì tầng cao kiếm được nhiều hơn
export const FLOOR_MULT = [.7, 1.9, 3.9, 6.8, 10.5], FLOOR_PRICE = [1, 1.35, 1.8, 2.3, 2.9];

// ---------- cặp tiệm hợp nhau: đặt sát nhau cùng một dãy thì cả hai bán đắt hơn ----------
export const PAIR_BONUS = .3;
export const PAIRS = [['apple', 'flower'], ['donut', 'coffee'], ['fish', 'sushi'], ['toy', 'claw'], ['tea', 'icecream'], ['noodle', 'juice'], ['apple', 'juice'], ['coffee', 'book'],
  ['flower', 'dress'], ['pizza', 'arcade'], ['icecream', 'cinema'], ['hat', 'sneaker'], ['sneaker', 'bowling'], ['lipstick', 'dress'], ['camera', 'lipstick'], ['guitar', 'mic']];
export const likes = id => PAIRS.filter(p => p.includes(id)).map(p => p[0] === id ? p[1] : p[0]);

// ---------- khách quý: cuối ngày tự ghé nếu có đúng tiệm họ thích, rồi có tên trong Sổ mèo ----------
// need: tiệm phải có trên tầng; hai tiệm thì phải đứng sát nhau. city: chỉ ghé ở thành phố đó.
const G = (id, name, cat, hat, need, city) => ({ id, name, cat, hat, need, city });
export const GUESTS = [
  G('mup', 'Bác Mướp', 0, 'straw', ['apple']), G('bong', 'Bé Bông', 1, 'party', ['donut']), G('mun', 'Chú Mun', 2, 'beret', ['coffee']),
  G('sua', 'Cô Sữa', 3, 'bonnet', ['flower']), G('cam', 'Anh Cam', 4, 'rain', ['fish']), G('dau', 'Nhóc Đậu', 5, 'cap', ['toy']),
  G('na', 'Chị Na', 6, 'phones', ['tea']), G('bo', 'Bé Bơ', 7, 'sweat', ['icecream']), G('kep', 'Anh Kẹp', 2, 'hachi', ['noodle']), G('lu', 'Cụ Lu', 5, 'glasses', ['pizza']),
  G('doi1', 'Nhà thơ Miu', 3, 'beret', ['donut', 'coffee']), G('doi2', 'Cô dâu Mít', 1, 'crown', ['apple', 'flower']), G('doi3', 'Hot girl Kẹo', 6, 'glasses', ['tea', 'icecream']),
  G('doi4', 'Vua mì Bún', 0, 'chef', ['noodle', 'juice']), G('doi5', 'Thuyền trưởng Ngao', 7, 'cap', ['fish', 'sushi']), G('doi6', 'Tiểu thư Vani', 3, 'bonnet', ['flower', 'dress']),
  G('doi7', 'Game thủ Tít', 4, 'phones', ['pizza', 'arcade']), G('doi8', 'Ca sĩ Ri', 2, 'party', ['guitar', 'mic']),
  G('dn1', 'Lính cứu hộ Sóng', 4, 'helmet', ['juice'], 1), G('dn2', 'Ngư ông Lưới', 5, 'straw', ['fish'], 1),
  G('sg1', 'Sếp Vàng', 0, 'glasses', ['donut', 'coffee'], 2), G('sg2', 'Ngôi sao Lấp Lánh', 1, 'crown', ['lipstick', 'dress'], 2),
  G('dl1', 'Làm vườn Thông', 7, 'straw', ['flower'], 3), G('dl2', 'Công chúa Sương', 6, 'crown', ['coffee', 'book'], 3),
];
export const GUEST_HEARTS = 3, BOOK_NEW = .02, BOOK_HEART = .01;

export const UPGRADES = [
  { id: 'machine', name: 'Quầy nhanh', desc: 'Bán nhanh hơn 8%', cost: 2100, icon: 'i_build' },
  { id: 'seats', name: 'Ghế êm', desc: 'Khách vui hơn khi ghé tiệm', cost: 1400, icon: 'i_shop' },
  { id: 'decor', name: 'Trang trí', desc: 'Bán đắt hơn 8%', cost: 1900, icon: 'i_gift' },
];
export const UP_MAX = 5;

// ---------- dòng tiền ----------
// Một ngày dài DAY giây. Tiền bán hàng vào ngay; cuối ngày trả lương, tiền nhập hàng và nợ tới hạn; cứ TAX_EVERY ngày thì đóng thuế trên phần lãi.
export const DAY = 40, TAX_EVERY = 5, TAX = .12;
export const SERVE = 7;        // giây để một người bán xong một món
export const GOODS = .32;      // tiền nhập hàng so với giá bán gốc
export const WAGE = .77;        // lương một người mỗi ngày, tính bằng số món bán được
export const RENT = { floor: [200, 1300, 3400, 7200, 13000], day: 70, max: 60 }; // mặt bằng: tầng cao đắt hơn nên vừa xây xong mà chưa có tiệm là lỗ; mỗi ngày cả khu đắt thêm một chút tới ngày thứ max
export const RESALE = .7;     // bán lại tiệm được bao nhiêu phần giá mở
// Đích của cả game: trong thành phố có 10 trung tâm, bạn đứng thứ 10 và lần lượt vượt từng đối thủ để lên số 1.
// val: giá trị công ty cần đạt để vượt; days: hẹn với cổ đông bao nhiêu ngày; open: phần chơi mở ra khi vượt xong.
const V = (name, cat, hat, val, days, open, say) => ({ name, cat, hat, val, days, open, say });
export const RIVALS = [
  V('Chợ Mèo Con', 5, 'straw', 10000, 10, 'cat', 'Mới mở mà đông ghê!'), V('Siêu thị Bông', 1, 'party', 20000, 10, 'fit', 'Sảnh của tôi có cây đẹp lắm.'), V('Plaza Mướp', 0, 'cap', 40000, 10, 'invest', 'Tôi giàu nhờ cổ phiếu đó.'),
  V('Mun Center', 2, 'beret', 80000, 10, '', 'Muốn qua tôi thì xây tầng 2 đi.'), V('Nhà Xanh Mall', 4, 'rain', 160000, 11, '', 'Hai tiệm hợp nhau phải đứng cạnh nhau.'), V('Sao Đêm Mall', 3, 'phones', 320000, 12, '', 'Khách của tôi trung thành lắm.'),
  V('Vàng Vàng Plaza', 6, 'glasses', 650000, 13, '', 'Tiền phải để nó làm việc.'), V('Kim Cương Tower', 5, 'beret', 1300000, 15, '', 'Chỉ còn tôi với Hoàng Gia thôi.'), V('Hoàng Gia Mall', 7, 'crown', 2600000, 18, '', 'Ngôi số 1 là của tôi, mãi mãi!'),
];
export const PARTS = { cat: { icon: '🎁', name: 'Mèo vàng và Sổ mèo', t: 'Khách mua đủ thì mèo vàng cho món mới. Khách quý bắt đầu ghé.' }, fit: { icon: '🌳', name: 'Sửa sang sảnh', t: 'Sắm cây, ghế, đèn để khách tới đông và vui hơn.' }, invest: { icon: '📈', name: 'Đầu tư', t: 'Mua cổ phiếu và hùn vốn khi có tiền rảnh.' } };
export const JOB_PAY = .45;   // thưởng việc nên làm, nhân với số nửa ngày doanh thu ghi trong menu.js
export const LOAN = { days: 5, rate: 1.2 }, RESCUE = { days: 4, rate: 1.25 }; // vay chủ động và vay lúc kẹt
export const ASK_AGAIN = 12;   // số ngày trước khi một tình huống được hỏi lại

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

// ---------- bên trong tiệm ----------
// Mỗi tiệm: màu chủ đạo (tạp dề, mặt tiền), quầy nằm bên trái (0) hay phải (1), có bàn ngồi ăn tại chỗ không,
// và 3 nhân viên: [chức danh, mèo, mũ, đồ nghề, động tác]. Người đầu là chủ tiệm, hai người sau tuyển thêm.
const R = (apron, flip, cafe, ...crew) => ({ apron, flip, cafe, crew: crew.map(([title, cat, hat, tool, act]) => ({ title, cat, hat, tool, act })) });
export const ROOMS = {
  apple: R('#4FA85B', 0, 0, ['Chủ sạp trái cây', 0, 'straw', '', 'serve'], ['Người chọn quả', 1, 'straw', 'g:apple', 'show'], ['Người gọt trái cây', 4, '', 'knife', 'chop']),
  donut: R('#D9963F', 1, 1, ['Chủ tiệm bánh', 6, 'bonnet', '', 'serve'], ['Thợ nhào bột', 5, 'chef', 'pin', 'stir'], ['Người bày bánh', 1, 'bonnet', 'g:donut', 'show']),
  coffee: R('#7A5138', 0, 1, ['Chủ quán cà phê', 4, 'flat', '', 'serve'], ['Thợ pha chế', 7, 'flat', 'pot', 'pour'], ['Thợ rang hạt', 5, '', 'ladle', 'stir']),
  flower: R('#7CC79B', 1, 0, ['Chủ tiệm hoa', 1, 'crown', '', 'serve'], ['Thợ bó hoa', 6, 'crown', 'scissors', 'chop'], ['Người tưới cây', 2, 'straw', 'g:flower', 'show']),
  fish: R('#3E86D6', 0, 0, ['Chủ vựa hải sản', 3, 'rain', '', 'serve'], ['Người chọn cá', 4, 'rain', 'g:fish', 'show'], ['Thợ làm cá', 7, 'rain', 'knife', 'chop']),
  toy: R('#F4B52E', 1, 0, ['Chủ tiệm đồ chơi', 5, 'party', '', 'serve'], ['Người thử đồ chơi', 0, 'party', 'g:toy', 'show'], ['Thợ gói quà', 6, '', 'scissors', 'chop']),
  tea: R('#EE8A62', 1, 1, ['Chủ tiệm trà sữa', 7, 'visor', '', 'serve'], ['Thợ lắc trà', 2, 'visor', 'shaker', 'shake'], ['Thợ nấu trân châu', 1, '', 'ladle', 'stir']),
  icecream: R('#6CC3C9', 0, 1, ['Chủ tiệm kem', 6, 'bonnet', '', 'serve'], ['Thợ múc kem', 1, 'bonnet', 'scoop', 'stir'], ['Người rắc cốm', 0, '', 'g:icecream', 'show']),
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
export const CREW_SPEED = .5; // mỗi người thêm giúp tiệm bán nhanh hơn chừng này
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
