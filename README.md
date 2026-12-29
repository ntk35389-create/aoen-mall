# AOEN Mall (bản thử 0.9)

Game mèo quản lý trung tâm thương mại, chạy trên trình duyệt, tối ưu cho iPhone.

## Lối chơi
Mỗi tầng là một màn: thu tiền, mở và nâng tiệm, lấy sao (mở 5 tiệm, mở đủ 10 tiệm, nâng cả 10 tiệm). Đủ 2 sao thì xây tầng tiếp theo. Đủ 5 tầng 15 sao thì mở chi nhánh ở thành phố tự chọn, bán được giá cao hơn. Không lương, không thua.

- **Cặp tiệm hợp nhau:** đứng sát nhau cùng một dãy thì cả hai bán đắt hơn. Đổi chỗ không mất tiền ở mục Cửa hàng.
- **Khách quý và Sổ mèo:** 24 mèo, mỗi mèo đòi đúng tiệm, đúng cặp hoặc đúng thành phố. Chạm để mời; mèo trong sổ làm cả mall bán đắt hơn và đi theo qua các chi nhánh.
- **Thành phố:** Đà Nẵng, Sài Gòn, Đà Lạt mỗi nơi một luật và hai mèo riêng.
- **Quà mỗi ngày:** chuỗi 7 ngày, ngày cuối có mèo quà.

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
- `js/sim.js`: mô phỏng khách, tiền, sao, chi nhánh, lưu game.
- `js/world.js`: vẽ tầng, kéo, chụm hai ngón.
- `js/rig.js`: mèo ghép từ bộ phận rời (đầu, thân, đuôi, tay hai khúc, chân hai khúc) và các tư thế; `js/rigdata.js` chứa toạ độ khớp
- `js/ui.js`: các bảng và nút bấm.
- `assets/`: tranh, font Baloo 2 và Nunito (giấy phép OFL).
