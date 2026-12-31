// Món mới: mèo vàng giữa sảnh gom lượt mua, đủ thì cho chọn một món cho tiệm. Mỗi tiệm có ba món, mỗi món giúp một kiểu.
// Đồ sảnh và Việc nên làm cũng ở đây, vì cả ba đều là đích ngắn để người chơi luôn có việc kế tiếp.
export const KIND = [{ icon: '💰', t: 'Bán đắt hơn 7%', p: .07 }, { icon: '⚡', t: 'Bán nhanh hơn 12%', v: .12 }, { icon: '😻', t: 'Khách cả sảnh vui hơn', h: .8 }];
export const HAPPY_MAX = 8; // các món làm khách vui cộng lại tối đa bấy nhiêu điểm
export const DISH = {
  apple: ['Dưa lưới ruột cam', 'Trái cây cắt sẵn', 'Dâu tây ngày nắng'], donut: ['Bánh kem ba tầng', 'Bánh vòng nướng nhanh', 'Bánh hình chân mèo'],
  coffee: ['Cà phê trứng', 'Cà phê pha sẵn', 'Bạc xỉu mặt mèo'], flower: ['Bó mẫu đơn', 'Bó hoa gói sẵn', 'Hoa bạc hà mèo'],
  fish: ['Tôm hùm đỏ', 'Cá nướng xiên', 'Cá cười miễn xương'], toy: ['Rô bốt biết nhảy', 'Hộp quà bí mật', 'Gấu bông ôm'],
  tea: ['Trà sữa đường nâu', 'Trà pha một phút', 'Trân châu cầu vồng'], icecream: ['Kem hoa hồng', 'Kem que mát lạnh', 'Kem tai mèo'],
  noodle: ['Mì hải sản', 'Mì trộn làm nhanh', 'Mì bảy cấp cay'], juice: ['Nước ép lựu', 'Nước ép đóng chai', 'Sinh tố cầu vồng'],
  pizza: ['Pizza nấm quý', 'Pizza cắt miếng', 'Pizza phô mai kéo sợi'], sushi: ['Sushi cá hồi đốt', 'Sushi băng chuyền', 'Sushi hình mèo'],
  hat: ['Mũ lông mềm', 'Mũ một cỡ', 'Mũ có tai mèo'], sneaker: ['Giày bản đặc biệt', 'Giày xỏ chân', 'Giày phát sáng'],
  book: ['Sách bìa da', 'Truyện mỏng', 'Sách nổi ba chiều'], lipstick: ['Son nhung', 'Bộ dùng thử', 'Phấn mùi kẹo'],
  dress: ['Váy dạ hội', 'Váy may sẵn', 'Váy đôi mẹ con'], camera: ['Máy ảnh cổ', 'Máy lấy liền', 'Góc chụp cùng mèo'],
  claw: ['Thú bông khổng lồ', 'Máy gắp đôi', 'Thú bông mèo vàng'], arcade: ['Ghế đua xe', 'Máy chơi hai người', 'Máy nhảy theo nhạc'],
  guitar: ['Đàn gỗ quý', 'Đàn cho người mới', 'Trống cho bé'], mic: ['Phòng ngôi sao', 'Buồng hát một bài', 'Hát cùng ban nhạc'],
  bowling: ['Làn đấu đêm', 'Làn tính giờ', 'Bóng phát sáng'], cinema: ['Ghế nằm', 'Phim ngắn', 'Phòng phim gia đình'],
};
export const DISHES = Object.values(DISH).flat().length;

// Đồ sảnh: mua cho từng tầng, mua xong là hiện ra ngay. k: những hình thuộc bộ này.
export const FIT = {
  tree: { name: 'Cây và hoa', cost: 1100, img: 'blossom', t: 'Khách vui hơn', k: ['blossom', 'planter', 'palm'], h: 1 },
  seat: { name: 'Bàn ghế nghỉ chân', cost: 1600, img: 'benchiso', t: 'Khách tới tầng này đông hơn 4%', k: ['benchiso'], c: .04 },
  lamp: { name: 'Đèn sảnh', cost: 2200, img: 'lamp', t: 'Tiệm tầng này bán đắt hơn 4%', k: ['lamp'], p: .04 },
  play: { name: 'Xe kẹo và thú nhún', cost: 2900, img: 'ride', t: 'Khách tới tầng này đông hơn 6%', k: ['cart', 'ride'], c: .06 },
};
export const FITS = Object.keys(FIT), setOf = k => FITS.find(id => FIT[id].k.includes(k));
export const FIT_MULT = [.6, 3.5, 7, 12, 19]; // tầng cao thì sửa sang đắt hơn, vì tiệm ở đó bán được nhiều hơn

// Việc nên làm, chia theo chặng: ch là số đối thủ đã vượt. Mỗi chặng chỉ có vài việc, đúng với phần vừa mở ra.
// v: đang có bao nhiêu, n: cần bao nhiêu, pay: thưởng tính theo nửa ngày doanh thu, go: bấm vào thì mở màn nào.
const J = (ch, id, t, v, n, pay, go) => ({ ch, id, t, v, n, pay, go });
export const JOBS = [
  J(0, 's3', 'Mở tiệm thứ 3', c => c.shops, 3, .5, 'shop'), J(0, 's4', 'Mở tiệm thứ 4', c => c.shops, 4, .5, 'shop'),
  J(1, 'dish1', 'Lấy món mới từ mèo vàng', c => c.dishes, 1, .5, 'cat'), J(1, 'pair', 'Xếp 2 tiệm hợp nhau đứng cạnh nhau', c => c.pairs, 1, .7, 'pair'), J(1, 'crew', 'Tuyển thêm 1 người cho tiệm đông', c => c.extra, 1, .5, 'crew'),
  J(2, 'fit1', 'Sắm món đồ đầu tiên cho sảnh', c => c.fits, 1, .5, 'fit'), J(2, 's6', 'Mở đủ 6 tiệm', c => c.shops, 6, .7, 'shop'),
  J(3, 'stock', 'Mua cổ phiếu lần đầu', c => c.stock, 1, .4, 'invest'), J(3, 'f2', 'Xây tầng 2', c => c.floors, 2, 1, 'build'), J(3, 'up2', 'Nâng cấp tiệm 2 lần', c => c.ups, 2, .7, 'crew'),
  J(4, 's10', 'Mở đủ 10 tiệm', c => c.shops, 10, .8, 'shop'), J(4, 'fit4', 'Sắm đủ 4 bộ đồ cho một sảnh', c => c.full, 1, .8, 'fit'), J(4, 'dish5', 'Có 5 món mới', c => c.dishes, 5, .8, 'cat'),
  J(5, 'f3', 'Xây tầng 3', c => c.floors, 3, 1, 'build'), J(5, 'pair3', 'Có 3 cặp tiệm hợp nhau', c => c.pairs, 3, .8, 'pair'), J(5, 'book6', 'Gặp 6 khách quý', c => c.book, 6, .8, 'book'),
  J(6, 's20', 'Mở đủ 20 tiệm', c => c.shops, 20, 1, 'shop'), J(6, 'f4', 'Xây tầng 4', c => c.floors, 4, 1, 'build'), J(6, 'dish12', 'Có 12 món mới', c => c.dishes, 12, 1, 'cat'),
  J(7, 'full3', 'Sửa sang xong 3 sảnh', c => c.full, 3, 1, 'fit'), J(7, 'up30', 'Nâng cấp tiệm 30 lần', c => c.ups, 30, 1, 'crew'),
  J(8, 'f5', 'Xây tầng 5', c => c.floors, 5, 1, 'build'), J(8, 's36', 'Mở đủ 36 tiệm', c => c.shops, 36, 1.2, 'shop'), J(8, 'dish25', 'Có 25 món mới', c => c.dishes, 25, 1, 'cat'),
];
