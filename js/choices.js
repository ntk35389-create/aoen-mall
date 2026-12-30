// Các tình huống để người chơi chọn. Chỉ có dữ liệu; luật áp dụng nằm ở sim.js, chữ hậu quả sinh tự động ở ui.js nên không bao giờ lệch với số thật.
// Hậu quả của một lựa chọn:
//   m: tiền, tính bằng số nửa ngày doanh thu   q, h, w: chất lượng hàng, khách vui, tinh thần nhân viên (cộng trừ điểm)
//   p, t, s, g: giá bán, lượng khách, tiền nhập hàng, tiền lương (tỉ lệ)   days: chỉ có tác dụng mấy ngày, không ghi là lâu dài
//   d: [hướng, điểm]   loan: vay mấy nửa ngày doanh thu   later: [mấy ngày sau, tình huống nối tiếp]   crew: thêm người cho tiệm thiếu người nhất

/** Bốn hướng phát triển. Chọn nhiều về một hướng thì trung tâm đổi diện mạo và có lợi thế riêng, tối đa 3 cấp. */
export const DIR = {
  lux: { name: 'Sang trọng', icon: '💎', perk: n => `Giá bán +${n * 4}%`, ink: '#2E4A74', col: ['#2E4A74', '#E8BE5A'], led: ['SANG XỊN', 'TỪNG', 'BƯỚC'] },
  pop: { name: 'Bình dân', icon: '🏷️', perk: n => `Khách đông và bán nhanh +${n * 17}%`, ink: '#C2410C', col: ['#F2932B', '#FFE07A'], led: ['GIÁ TỐT', 'MỖI NGÀY', 'GHÉ NHA!'] },
  fam: { name: 'Vui chơi', icon: '🎈', perk: n => `Khách vui hơn và mua thêm ${n * 5}%`, ink: '#1F78B4', col: ['#3E9BD6', '#FFD35C'], led: ['CẢ NHÀ', 'CÙNG VUI', 'Ở ĐÂY!'] },
  eco: { name: 'Xanh sạch', icon: '🌿', perk: n => `Tiền nhập hàng −${n * 12}%`, ink: '#3B8048', col: ['#5DA86A', '#CDE9A8'], led: ['XANH', 'SẠCH', 'MỖI NGÀY'] },
};
export const DIR_AT = [3, 7, 12]; // số điểm để lên cấp 1, 2, 3

const o = (t, e) => ({ t, e });
// first: chỉ hỏi một lần khi tới mốc, ưu tiên trước. when: điều kiện. link: chỉ hiện khi tình huống khác dẫn tới. who: [mèo, mũ].
export const CARDS = {
  // ---------- cột mốc ----------
  four: { first: 1, when: c => c.shops >= 4, who: [4, 'flat'], t: 'Bán hàng kiểu nào đây?', d: 'Bốn tiệm rồi, trung tâm cần một cách bán riêng.', o: [
    o('Hàng tốt, bán ít mà đắt', { q: 14, p: .09, t: -.12, d: ['lux', 2] }), o('Hàng thường, bán rẻ mà nhiều', { q: -10, p: -.07, t: .25, s: -.06, d: ['pop', 2] }),
    o('Giá vừa phải, chăm khách kỹ', { h: 10, g: .08, d: ['fam', 2] }), o('Lấy hàng nhà vườn gần đây', { s: -.08, q: 4, t: -.04, d: ['eco', 2] })] },
  seven: { first: 1, when: c => c.shops >= 7, who: [5, 'glasses'], t: 'Sảnh còn một góc trống', d: 'Bảy tiệm rồi, khách đi lại đông hơn. Góc này để làm gì?', o: [
    o('Phòng chờ ghế da', { m: -.6, h: 6, p: .05, d: ['lux', 2] }), o('Quầy hàng giảm giá', { m: .5, q: -4, t: .06, d: ['pop', 2] }), o('Khu trẻ em', { m: -.5, h: 9, t: .04, d: ['fam', 2] }), o('Vườn nhỏ trong nhà', { m: -.5, h: 5, w: 6, d: ['eco', 2] })] },
  floor2: { first: 1, when: c => c.floors >= 2, who: [2, 'beret'], t: 'Khai trương tầng 2 ra sao?', d: 'Cả khu phố đang ngóng tầng mới của bạn.', o: [
    o('Mời ca sĩ về hát', { m: -1, t: .3, days: 3, h: 6, d: ['lux', 1] }), o('Giảm giá ba ngày', { p: -.15, t: .45, days: 3, d: ['pop', 2] }), o('Phát bóng bay cho bé', { m: -.4, h: 10, d: ['fam', 2] }), o('Mở cửa lặng lẽ cho đỡ tốn', { m: .8, h: -2 })] },
  ten: { first: 1, when: c => c.shops >= 10, who: [0, 'usher'], t: 'Nhân viên đông rồi, quản thế nào?', d: 'Mỗi tiệm một kiểu, sổ sách bắt đầu rối.', o: [
    o('Thuê người quản lý giỏi', { g: .12, w: 12, q: 5, d: ['lux', 1] }), o('Khoán doanh số', { t: .08, p: .04, w: -12, d: ['pop', 1] }), o('Để từng tiệm tự lo', { g: -.1, q: -3, w: 6 })] },
  floor3: { first: 1, when: c => c.floors >= 3, who: [6, 'phones'], t: 'Chọn khẩu hiệu cho cả trung tâm', d: 'Ba tầng rồi, khách cần nhớ tới bạn vì điều gì?', o: [
    o('“Đồ tốt nhất thành phố”', { q: 10, p: .05, s: .08, d: ['lux', 3] }), o('“Rẻ mà vui”', { p: -.04, t: .2, d: ['pop', 3] }), o('“Chỗ chơi của cả nhà”', { h: 12, g: .05, d: ['fam', 3] }), o('“Mua sắm không rác”', { s: -.13, h: 6, d: ['eco', 3] })] },
  twenty: { first: 1, when: c => c.shops >= 20, who: [7, 'crown'], t: 'Có nhà đầu tư muốn góp vốn', d: 'Hai mươi tiệm làm họ để ý. Nhận tiền thì phải nghe lời.', o: [
    o('Nhận nhiều, tăng giá theo ý họ', { m: 3.4, p: .1, h: -14, w: -8 }), o('Nhận vừa, giữ cách làm cũ', { m: 1.5, g: .05 }), o('Từ chối, tự mình làm', { h: 8, w: 8 })] },

  // ---------- tiền hàng và chất lượng ----------
  supply: { who: [5, 'cap'], t: 'Nhà cung cấp đòi tăng giá', d: 'Họ nói tháng này hàng khan.', o: [o('Trả thêm để giữ hàng ngon', { s: .1, q: 4 }), o('Đổi sang chỗ rẻ hơn', { s: -.13, q: -7, later: [4, 'badgoods'] }), o('Mặc cả bằng đơn dài hạn', { m: -.6, s: -.09 })] },
  bulk: { who: [0, 'straw'], t: 'Kho bên cạnh xả hàng', d: 'Mua nhiều một lần thì rẻ hẳn.', o: [o('Ôm cả lô', { m: -1.2, s: -.3, days: 5 }), o('Lấy một ít', { m: -.4, s: -.12, days: 4 }), o('Bỏ qua, sợ hàng cũ', { q: 3 })] },
  badgoods: { link: 1, who: [3, 'glasses'], t: 'Khách trả lại hàng lỗi', d: 'Lô hàng rẻ hôm trước hỏng khá nhiều.', o: [o('Đổi mới và xin lỗi', { m: -.8, h: 6, q: 6 }), o('Chỉ đổi cho ai làm căng', { m: -.2, h: -3 }), o('Giảm giá bán cho hết', { p: -.12, h: -3, days: 3, d: ['pop', 1] })] },
  farm: { who: [1, 'straw'], t: 'Nông trại xin gửi bán', d: 'Hàng sạch, nhưng đợt nào cũng ít.', o: [o('Cho cả gian đẹp nhất', { q: 9, t: -.04, d: ['eco', 2] }), o('Cho một góc, lấy phí', { m: .5, d: ['eco', 1] }), o('Từ chối, đang chật', { t: .02 })] },
  bags: { who: [6, 'bonnet'], t: 'Túi đựng hàng hết rồi', d: 'Đặt loại nào cho đợt tới?', o: [o('Túi giấy tái chế', { s: .03, h: 5, d: ['eco', 2] }), o('Túi ni lông cho rẻ', { s: -.03, h: -4, d: ['pop', 1] }), o('Hộp quà in tên trung tâm', { s: .08, p: .05, d: ['lux', 2] })] },

  // ---------- giá và khách ----------
  rival: { when: c => c.day >= 4, who: [2, 'cap'], t: 'Đối thủ giảm giá sát bên', d: 'Trung tâm bên kia đường vừa treo biển giảm sâu.', o: [o('Giảm theo', { p: -.14, t: .1, days: 4, d: ['pop', 2] }), o('Giữ giá, tăng dịch vụ', { m: -.5, h: 9, d: ['lux', 1] }), o('Mở trò chơi trúng thưởng', { m: -.7, t: .2, days: 4, d: ['fam', 1] }), o('Kệ họ', { t: -.06, days: 4 })] },
  star: { when: c => c.day >= 3, who: [1, 'phones'], t: 'Người nổi tiếng ghé thăm', d: 'Bạn ấy muốn quay một đoạn phim ở đây.', o: [o('Mời ăn chơi miễn phí', { m: -.6, later: [2, 'viral'] }), o('Để quay tự nhiên', { t: .1, days: 3 }), o('Xin đừng làm phiền khách', { h: 4, d: ['lux', 1] })] },
  viral: { link: 1, who: [1, 'phones'], t: 'Đoạn phim nổi rần rần!', d: 'Khách kéo tới xếp hàng dài. Làm gì với đợt đông này?', o: [o('Tăng giá đợt này', { p: .3, t: .4, h: -3, days: 3 }), o('Giữ giá, đón thêm khách', { t: .5, days: 3, w: -5 }), o('Phát số, phục vụ kỹ', { t: .2, h: 10, days: 3 })] },
  card: { when: c => c.day >= 5, who: [4, 'visor'], t: 'Làm thẻ khách quen?', d: 'Nhiều khách tuần nào cũng quay lại.', o: [o('Thẻ giảm 5% trọn đời', { p: -.05, t: .12, d: ['pop', 2] }), o('Thẻ vàng cho khách mua nhiều', { p: .05, d: ['lux', 2] }), o('Thẻ tích sao đổi quà', { m: -.4, h: 8, d: ['fam', 1] })] },
  heat: { who: [7, 'visor'], t: 'Trời nóng như lò', d: 'Khách chạy vào trung tâm tránh nắng, mà ít mua.', o: [o('Mở lạnh hết cỡ', { m: -.5, t: .25, days: 2 }), o('Bán nước mát giảm giá', { p: -.06, t: .2, days: 2, d: ['pop', 1] }), o('Treo rèm, trồng thêm cây', { m: -.6, h: 5, d: ['eco', 2] })] },
  rain: { who: [3, 'rain'], t: 'Mưa to cả tuần', d: 'Sảnh ướt, khách ngại ra đường.', o: [o('Cho mượn ô', { m: -.3, h: 7, d: ['fam', 1] }), o('Giao hàng tận nhà', { g: .15, t: .15, days: 3 }), o('Chờ mưa tạnh, cho nghỉ sớm', { t: -.15, g: -.2, w: 4, days: 3 })] },
  kids: { who: [5, 'party'], t: 'Trường bên cạnh xin đi tham quan', d: 'Bốn mươi bé mèo con, rất ồn.', o: [o('Đón nồng nhiệt', { m: -.3, h: 8, w: -5, d: ['fam', 2] }), o('Thu vé vào cổng', { m: .6, h: -3 }), o('Hẹn dịp khác', { h: -3, p: .03, d: ['lux', 1] })] },
  music: { who: [2, 'phones'], t: 'Mở nhạc gì trong sảnh?', d: 'Loa mới lắp xong.', o: [o('Đàn piano nhẹ', { p: .04, d: ['lux', 1] }), o('Nhạc sôi động', { t: .06, w: -3, d: ['pop', 1] }), o('Nhạc thiếu nhi', { h: 6, d: ['fam', 1] }), o('Tiếng chim và suối', { w: 6, d: ['eco', 1] })] },
  bench: { who: [5, 'glasses'], t: 'Các cụ xin thêm chỗ ngồi', d: 'Đi một vòng là mỏi chân.', o: [o('Đặt thêm ghế', { m: -.3, h: 8, d: ['fam', 1] }), o('Chỉ mời ngồi khi mua đồ', { p: .04, h: -4 }), o('Bồn cây có bậc ngồi', { m: -.5, h: 6, w: 3, d: ['eco', 2] })] },
  market: { who: [0, 'beret'], t: 'Có người thuê sảnh cuối tuần', d: 'Bạn cho nhóm nào thuê?', o: [o('Triển lãm nữ trang', { m: .8, d: ['lux', 1] }), o('Chợ đồ cũ', { t: .15, days: 3, d: ['pop', 1] }), o('Hội chơi diều', { h: 7, d: ['fam', 1] }), o('Hội đổi cây', { m: .3, h: 3, d: ['eco', 1] })] },
  angry: { when: c => c.price > 1.18, who: [3, 'cap'], t: 'Khách kêu giá cao quá', d: 'Trên mạng bắt đầu có lời chê.', o: [o('Giảm giá lâu dài', { p: -.1, h: 8, d: ['pop', 1] }), o('Tặng kèm quà nhỏ', { s: .07, h: 8 }), o('Giữ giá, nâng chất lượng', { m: -.8, q: 10, d: ['lux', 1] })] },
  quiet: { when: c => c.happy < 38, who: [6, 'flat'], t: 'Sảnh vắng hẳn đi', d: 'Khách cũ không quay lại nữa. Kéo họ về bằng cách nào?', o: [o('Đại hạ giá năm ngày', { p: -.18, t: .4, h: 6, days: 5, d: ['pop', 1] }), o('Sửa sang lại sảnh', { m: -1.2, h: 20 }), o('Xin lỗi và lắng nghe', { h: 10, g: .04 })] },
  wallet: { who: [7, 'usher'], t: 'Nhặt được ví đầy xu', d: 'Không ai tới nhận suốt buổi chiều.', o: [o('Phát loa tìm chủ', { h: 6, w: 3 }), o('Góp vào quỹ trung tâm', { m: .7, w: -6 }), o('Tặng bạn nhân viên nhặt được', { w: 9 })] },

  // ---------- nhân viên ----------
  raise: { when: c => c.day >= 3, who: [4, 'chef'], t: 'Nhân viên xin tăng lương', d: 'Cả nhóm cùng lên phòng gặp bạn.', o: [o('Tăng 12%', { g: .12, w: 18 }), o('Thưởng một lần', { m: -.5, w: 13 }), o('Hẹn sang quý sau', { w: -14, later: [4, 'strike'] })] },
  strike: { link: 1, who: [4, 'helmet'], t: 'Nhân viên dọa nghỉ việc', d: 'Lời hẹn tăng lương vẫn chưa thấy đâu.', o: [o('Tăng lương ngay 15%', { g: .15, w: 22 }), o('Cho nghỉ luân phiên', { t: -.12, w: 14, days: 3 }), o('Ai muốn nghỉ thì nghỉ', { w: -20, g: -.05, h: -5 })] },
  tired: { when: c => c.mood < 38, who: [0, 'sweat'], t: 'Nhân viên mệt rã rời', d: 'Ai cũng làm chậm lại.', o: [o('Thuê thêm một người', { crew: 1, w: 8 }), o('Đóng cửa sớm vài hôm', { t: -.15, w: 18, days: 3 }), o('Đãi tiệc cả nhóm', { m: -.6, w: 20 })] },
  train: { who: [3, 'glasses'], t: 'Có lớp dạy nghề bán hàng', d: 'Cử nhân viên đi học gì?', o: [o('Tư vấn khách sang', { m: -.4, p: .06, d: ['lux', 2] }), o('Bán nhanh, gói lẹ', { m: -.5, t: .07, d: ['pop', 1] }), o('Chơi với trẻ con', { m: -.4, h: 8, d: ['fam', 1] }), o('Không học, cứ làm', { w: -3 })] },
  fight: { who: [2, 'chef'], t: 'Hai nhân viên cãi nhau', d: 'Ngay giữa sảnh, khách đứng xem.', o: [o('Đổi ca cho hai bạn', { g: .03, w: 5 }), o('Trừ lương cả hai', { g: -.04, w: -10 }), o('Mời cả nhóm đi ăn', { m: -.4, w: 10 })] },
  uniform: { who: [6, 'usher'], t: 'May đồng phục mới', d: 'Đồ cũ sờn hết rồi.', o: [o('Áo vest chỉn chu', { m: -.4, p: .04, d: ['lux', 2] }), o('Áo thun in giá sốc', { m: -.2, t: .05, w: -4, d: ['pop', 1] }), o('Đồ hoá trang vui nhộn', { m: -.4, h: 7, d: ['fam', 2] }), o('Vải tái chế', { m: -.3, w: 5, d: ['eco', 1] })] },
  night: { when: c => c.shops >= 5, who: [7, 'phones'], t: 'Mở cửa buổi khuya?', d: 'Có nhiều mèo cú đêm sống quanh đây.', o: [o('Mở khuya cả tuần', { t: .16, g: .14, w: -8 }), o('Chỉ mở khuya cuối tuần', { t: .06, g: .04 }), o('Không, để mọi người ngủ', { w: 9 })] },

  // ---------- tiền bạc ----------
  bank: { when: c => c.day >= 4 && !c.loans, who: [0, 'glasses'], t: 'Ngân hàng mời vay vốn', d: 'Vay thì mở tiệm nhanh hơn, nhưng tới hạn là phải trả.', o: [o('Vay nhiều', { loan: 5 }), o('Vay ít', { loan: 2 }), o('Không vay', { w: 2 })] },
  invest: { when: c => c.rich, who: [7, 'glasses'], t: 'Tiền đang nằm không', d: 'Quỹ dư khá nhiều. Bạn muốn làm gì?', o: [o('Thay toàn bộ kệ kính', { m: -1.2, p: .08, h: 3, d: ['lux', 2] }), o('Quảng cáo khắp phố', { m: -1.2, t: .15, d: ['pop', 1] }), o('Lắp mái pin mặt trời', { m: -1.2, s: -.16, d: ['eco', 2] }), o('Cứ để dành', {})] },
  audit: { when: c => c.day >= 6, who: [3, 'usher'], t: 'Cán bộ thuế ghé kiểm tra', d: 'Sổ sách có vài chỗ chưa khớp.', o: [o('Nộp bù đầy đủ', { m: -.7, h: 3 }), o('Thuê kế toán giỏi', { g: .05, m: -.2 }), o('Khất vài hôm', { later: [3, 'fine'] })] },
  fine: { link: 1, who: [3, 'usher'], t: 'Giấy phạt thuế gửi tới', d: 'Khất lâu quá nên bị phạt thêm.', o: [o('Nộp phạt ngay', { m: -.9 }), o('Vay để nộp', { loan: 1, m: -.9 }), o('Bán bớt đồ trang trí', { m: -.3, h: -6 })] },
  charity: { when: c => c.day >= 5, who: [1, 'bonnet'], t: 'Trạm mèo hoang xin giúp', d: 'Mùa này nhiều bé chưa có nhà.', o: [o('Góp một khoản', { m: -.6, h: 9, w: 4 }), o('Mở ngày nhận nuôi trong sảnh', { h: 7, t: .12, days: 2, d: ['fam', 1] }), o('Lần này chưa được', { w: 2 })] },
  thief: { when: c => c.shops >= 5, who: [2, 'cap'], t: 'Dạo này hay mất đồ', d: 'Mỗi ngày hụt vài món trên kệ.', o: [o('Thuê bảo vệ', { g: .06, s: -.05 }), o('Khoá tủ kính hết', { s: -.04, h: -6, d: ['lux', 1] }), o('Gắn chuông, dặn nhau để ý', { m: -.3, w: -3, s: -.02 })] },

  // ---------- đầu tư dài hạn và cổ đông ----------
  landlord: { when: c => c.day >= 6, who: [0, 'glasses'], t: 'Chủ nhà đề nghị bán mặt bằng', d: 'Tiền thuê mỗi ngày một đắt. Bạn tính sao?', o: [o('Mua đứt một phần', { m: -2, r: -.3, perm: 1 }), o('Ký thuê dài hạn', { m: -.8, r: -.13, perm: 1 }), o('Thuê như cũ, giữ tiền', { w: 2 })] },
  machine: { when: c => c.day >= 5, who: [2, 'helmet'], t: 'Có máy tính tiền tự động', d: 'Đắt, nhưng dùng được mãi.', o: [o('Lắp cho mọi tiệm', { m: -1.4, g: -.14, w: -4, perm: 1 }), o('Lắp vài tiệm', { m: -.7, g: -.05, perm: 1 }), o('Dùng người cho thân thiện', { h: 2, w: 3 })] },
  slumpsoon: { link: 1, who: [3, 'rain'], t: 'Ba ngày nữa vào mùa ế', d: 'Cả khu sẽ bán chậm trong 4 ngày. Bạn chuẩn bị thế nào?', o: [o('Cho nghỉ luân phiên', { g: -.3, w: -10, days: 7 }), o('Nhập ít hàng lại', { s: -.28, q: -5, days: 7 }), o('Khuyến mãi giữ khách', { p: -.08, t: .2, h: 4, days: 7 }), o('Để dành tiền, không đổi gì', { w: 3 })] },
  boomsoon: { link: 1, who: [5, 'party'], t: 'Ba ngày nữa vào mùa lễ', d: 'Cả khu sẽ đông vui trong 4 ngày. Bạn chuẩn bị thế nào?', o: [o('Chi mạnh cho quảng cáo', { m: -.9, t: .3, days: 7 }), o('Tăng giá theo mùa', { p: .16, h: -4, days: 6 }), o('Thưởng để cả tiệm làm hết sức', { m: -.5, w: 14, h: 5 }), o('Cứ bán như thường', { h: 2 })] },
  broke: { link: 1, who: [0, 'glasses'], t: 'Công ty đang nợ nhiều hơn tài sản', d: 'Có người chịu trả hết nợ giúp bạn, nhưng phải đổi một thứ.', o: [o('Bán bớt cổ phần cho họ', { clear: 1, p: -.06, perm: 1 }), o('Cắt chi phí thật mạnh', { clear: 1, g: -.12, w: -22, perm: 1 }), o('Cho họ dùng sảnh quảng cáo', { clear: 1, t: -.04, h: -8, perm: 1 })] },
  boardok: { link: 1, who: [7, 'crown'], t: 'Cổ đông khen bạn!', d: 'Giá trị công ty đạt mục tiêu 10 ngày qua. Chọn một phần thưởng.', o: [o('Thương hiệu nổi tiếng', { p: .05, perm: 1 }), o('Mối nhập hàng riêng', { s: -.1, perm: 1 }), o('Giảm tiền mặt bằng', { r: -.25, perm: 1 }), o('Thưởng tiền mặt', { m: 1.1 })] },
  boardbad: { link: 1, who: [7, 'usher'], t: 'Cổ đông không hài lòng', d: 'Giá trị công ty chưa đạt mục tiêu 10 ngày qua. Bạn phải chọn một cách.', o: [o('Trả lại vốn cho họ', { m: -.8 }), o('Cắt lương để giữ lãi', { g: -.12, w: -16, days: 5 }), o('Xả hàng lấy doanh thu', { p: -.16, t: .15, h: -3, days: 5 })] },
};
// Tác động lên ba chỉ số đủ lớn để thấy ngay trên màn hình.
for (const k of Object.values(CARDS)) for (const x of k.o) for (const m of ['h', 'q', 'w']) if (x.e[m]) x.e[m] = Math.round(x.e[m] * 1.4);
