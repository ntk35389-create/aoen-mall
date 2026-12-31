# AOEN Mall (bản thử 1.4)

Game mèo quản lý trung tâm thương mại, chạy trên trình duyệt, tối ưu cho iPhone.

## Mục tiêu
Thành phố có 10 trung tâm thương mại, bạn bắt đầu ở hạng 10. Giá trị công ty (tiền mặt, tiệm, tầng, cổ phiếu, trừ nợ) cao hơn ai thì vượt người đó. **Leo lên hạng 1**, rồi mở chi nhánh để chinh phục thành phố tiếp theo.

- **Thẻ định hướng** luôn ở trên thanh dưới: dòng trên là đối thủ cần vượt và còn thiếu bao nhiêu, dòng dưới là một việc nên làm ngay, đã chừa tiền trả hoá đơn.
- **Mỗi hạng mở thêm một phần chơi:** hạng 9 có mèo vàng và Sổ mèo, hạng 8 có sửa sang sảnh, hạng 7 có đầu tư.
- Mỗi lần lên hạng được chọn một phần thưởng. Trễ hẹn với cổ đông thì phải chọn cách chịu phạt.

## Lối chơi
Trung tâm tự chạy: khách tự vào mua, tiền tự về ví. Bạn mở tiệm, tuyển người, xây tầng, và thỉnh thoảng phải chọn một trong 3 đến 4 cách xử lý một tình huống. Mỗi lựa chọn được cái này thì mất cái kia.

- **Một ngày dài 40 giây** (tua được ×2, ×3). Cuối ngày trả lương, tiền nhập hàng và mặt bằng (mỗi ngày một đắt), cứ 5 ngày đóng thuế 12% phần lãi. Thiếu tiền thì phải chọn: vay nóng, khất lương, nhập hàng kém hoặc bán lại một tiệm.
- **Ba chỉ số:** khách vui (khách tới đông hay vắng), chất lượng hàng (giá bán và tiền nhập), nhân viên (bán nhanh hay chậm, chán quá thì bỏ việc).
- **Nhu cầu thị trường:** bốn ngành hàng lên xuống theo đợt, tin tức báo trước (đúng khoảng 3 trên 4 lần). Vài tuần có một mùa lễ hoặc mùa ế, báo trước 3 ngày.
- **Đầu tư:** mua bán cổ phiếu của bốn công ty gắn với bốn ngành, nhận cổ tức mỗi tối; hùn vốn với cơ hội thắng và tiền lời lỗ ghi rõ; mỗi tiệm có lãi mỗi ngày, số ngày hoàn vốn và bán lại được.
- **Mèo vàng:** khách mua đủ lượt thì mèo vàng ở tầng 1 cho chọn một trong ba món mới. Có 72 món, giữ mãi kể cả khi sang chi nhánh.
- **Sửa sang sảnh:** mỗi tầng có bốn bộ đồ (cây, bàn ghế, đèn, xe kẹo và thú nhún), mua gì hiện ra nấy và có tác dụng thật.
- **Hỏi khách:** chạm vào khách để nghe họ nghĩ gì.
- **44 tình huống:** có mốc cố định (đủ 4 tiệm, 7 tiệm, lên tầng 2...), có chuyện bất ngờ, có hậu quả tới sau vài ngày.
- **Bốn hướng phát triển:** Sang trọng, Bình dân, Vui chơi, Xanh sạch. Đủ 3, 7, 12 điểm thì lên cấp: sảnh đổi thảm, dây trang trí, đồ vật, màn hình lớn và có lợi thế riêng.
- **Tầng và chi nhánh:** đủ 6 tiệm ở tầng dưới thì xây tầng trên; lên hạng 1 thì mở chi nhánh ở thành phố tự chọn.
- **Cặp tiệm hợp nhau** đứng sát nhau thì cả hai bán đắt hơn. **Sổ mèo** có 24 khách quý tự ghé khi bạn mở đúng tiệm, đúng cặp hoặc đúng thành phố.
- **Quà mỗi ngày:** chuỗi 7 ngày, ngày cuối có mèo quà.
- Trên máy tính, bấm phím 1 đến 4 để chọn cách xử lý tình huống.

## Chơi trên máy
```
npm start        # rồi mở http://localhost:8080
npm test         # kiểm thử phần mô phỏng
```
Không cần cài thư viện nào.

## Link chơi
https://ntk35389-create.github.io/aoen-mall/

GitHub Pages lấy thẳng từ nhánh `main`. Bật một lần ở **Settings → Pages → Deploy from a branch → main → Save**; sau đó mỗi lần đẩy code lên `main` là link tự cập nhật.

## Cấu trúc
- `js/data.js`: giá tiền, tiệm, cặp tiệm, khách quý, thành phố, nhân viên, thuế, lương, hình khối toà nhà và 10 mặt bằng liền vách (`MALL`, `SLOTS`), bài trí và nhân viên riêng của từng tiệm (`ROOMS`). Chỉnh cân bằng game ở đây.
- `js/mall.js`: dựng toà nhà nhìn chéo: mặt tiền từng tiệm, cửa cuốn khi chưa mở, các tầng lan can kính.
- `js/choices.js`: các tình huống, lựa chọn và bốn hướng phát triển. Thêm tình huống mới ở đây.
- `js/market.js`: nhu cầu bốn ngành, mùa, giá cổ phiếu, tin tức và các vụ hùn vốn.
- `js/menu.js`: món mới của từng tiệm, đồ sảnh và danh sách việc nên làm.
- `js/sim.js`: khách đi lại, thu chi, thuế, vay, chỉ số, tình huống, chi nhánh, lưu game và đọc bản lưu cũ.
- `js/world.js`: vẽ tầng, kéo, chụm hai ngón.
- `js/rig.js`: mèo ghép từ bộ phận rời (đầu, thân, đuôi, tay hai khúc, chân hai khúc) và các tư thế; `js/rigdata.js` chứa toạ độ khớp
- `js/ui.js`: các bảng và nút bấm.
- `assets/`: tranh, font Baloo 2 và Nunito (giấy phép OFL).
