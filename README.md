# AOEN Mall (bản thử 1.0)

Game mèo quản lý trung tâm thương mại, chạy trên trình duyệt, tối ưu cho iPhone.

## Lối chơi
Bạn tự đứng quầy. Vào một tiệm, bấm **Vào ca**, phục vụ đủ số khách trước khi hết giờ (40 đến 60 giây). Thắng được một sao, mỗi tiệm có 3 sao. Đưa đúng liên tiếp thì xu tăng dần, mười giây cuối xu nhân đôi. Thua vẫn giữ xu và ca sau dễ hơn. Đủ 3 sao thì ca khó dần và trả nhiều xu hơn.

| Nhóm tiệm | Kiểu chơi |
| --- | --- |
| Chợ tươi | Nhanh tay: chạm đúng món khách gọi |
| Ẩm thực | Vào bếp: nấu trong ba nồi, chín thì bưng, để lâu thì cháy |
| Thời trang | Gói quà: chọn món rồi chọn đúng màu giấy |
| Giải trí | Nhớ món: khách chỉ gọi một lần, quên thì chạm để nghe lại |

- **Tầng và chi nhánh:** đủ 10 sao một tầng thì xây tầng trên; đủ 5 tầng và 60 sao thì mở chi nhánh ở thành phố tự chọn.
- **Đông khách ×2:** mỗi lúc có một tiệm trên tầng trả gấp đôi xu cho ca tới.
- **Nâng cấp:** thêm giờ, khách chờ lâu hơn, bán đắt hơn, tuyển người phụ tự đưa món.
- **Cặp tiệm hợp nhau:** đứng sát nhau cùng một dãy thì cả hai bán đắt hơn. Đổi chỗ không mất tiền ở mục Xếp tiệm.
- **Khách quý và Sổ mèo:** 24 mèo ghé quầy khi bạn đứng ca ở đúng tiệm, đúng cặp hoặc đúng thành phố. Mèo trong sổ làm cả mall bán đắt hơn và đi theo qua các chi nhánh.
- **Quà mỗi ngày:** chuỗi 7 ngày, ngày cuối có mèo quà.
- Trên máy tính, trong ca bấm phím số để chọn món, Q W E R cho nồi hoặc giấy, Esc để tạm dừng.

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
- `js/data.js`: giá tiền, tiệm, cặp tiệm, khách quý, thành phố, mốc sao, nhân viên, hình khối toà nhà và 10 mặt bằng liền vách (`MALL`, `SLOTS`), bài trí và nhân viên riêng của từng tiệm (`ROOMS`). Chỉnh cân bằng game ở đây.
- `js/mall.js`: dựng toà nhà nhìn chéo: mặt tiền từng tiệm, cửa cuốn khi chưa mở, các tầng lan can kính.
- `js/shift.js`: luật của một ca đứng quầy, bốn kiểu chơi.
- `js/sim.js`: khách đi lại, tiền, sao, chi nhánh, lưu game và đọc bản lưu cũ.
- `js/world.js`: vẽ tầng, kéo, chụm hai ngón.
- `js/rig.js`: mèo ghép từ bộ phận rời (đầu, thân, đuôi, tay hai khúc, chân hai khúc) và các tư thế; `js/rigdata.js` chứa toạ độ khớp
- `js/ui.js`: các bảng và nút bấm.
- `assets/`: tranh, font Baloo 2 và Nunito (giấy phép OFL).
