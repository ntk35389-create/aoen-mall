// Dữ liệu tĩnh của game: kích thước tầng, tiệm, nhân viên, sự cố, nhiệm vụ.
export const WORLD = { w: 2600, h: 1463 };
export const UNITS = 6;
export const unitX = i => 440 + i * 362;
export const SHOP_Y = 640;
export const ENTRY = [{ x: 165, y: 850 }, { x: 2680, y: 830 }];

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

// Đồ trang trí trên sàn. y là chân đế.
export const PROPS = [
  { k: 'elevator', x: 165, y: 800, w: 250 },
  { k: 'fountain', x: 1345, y: 1130, w: 400 },
  { k: 'desk', x: 640, y: 1060, w: 250 },
  { k: 'tree', x: 340, y: 1080, w: 190 }, { k: 'tree', x: 1000, y: 1010, w: 170 }, { k: 'tree', x: 1720, y: 1010, w: 170 }, { k: 'tree', x: 2480, y: 1120, w: 200 },
  { k: 'bench', x: 900, y: 1110, w: 200 }, { k: 'bench', x: 1800, y: 1130, w: 200 },
  { k: 'planter', x: 1345, y: 1400, w: 270 }, { k: 'planter', x: 250, y: 1390, w: 250 }, { k: 'planter', x: 2400, y: 1400, w: 250 },
];
// Ghế trên sảnh: mỗi bàn 2 ghế đối diện, mỗi ghế dài 2 chỗ.
export const CHAIR_DX = 84;
export const TABLES = [[560, 1300], [800, 1370], [1750, 1370], [2060, 1290], [2120, 1010], [1050, 1290]].map(([x, y]) => ({ x, y, w: 128 }));
export const SEATS = [
  ...TABLES.flatMap((t, i) => [-1, 1].map(d => ({ x: t.x + d * CHAIR_DX, y: t.y + 6, dir: -d, table: i, lift: 0, stand: [t.x + d * (CHAIR_DX + 46), t.y + 2] }))),
  ...PROPS.filter(p => p.k === 'bench').flatMap(p => [-1, 1].map(d => ({ x: p.x + d * 42, y: p.y + 4, dir: -d, bench: p.x, lift: 40, stand: [p.x + d * 42, p.y + 34] }))),
];

// Lối dọc giữa các chậu cây, bồn nước, ghế để đi từ dãy tiệm xuống khu ngồi
export const AISLES = [472, 1098, 1602, 1945, 2320];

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
