# AOEN Mall (bản thử 0.1)

Game mèo quản lý trung tâm thương mại, chạy trên trình duyệt, tối ưu cho iPhone.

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
- `js/data.js`: giá tiền, tiệm, nhiệm vụ, vị trí 10 ô tiệm quanh giếng trời (`SLOTS`), bài trí và nhân viên riêng của từng tiệm (`ROOMS`). Chỉnh cân bằng game ở đây.
- `js/sim.js`: mô phỏng khách, tiền, ca làm, sự cố, lưu game.
- `js/world.js`: vẽ tầng, kéo, chụm hai ngón, bản đồ nhỏ.
- `js/rig.js`: mèo ghép từ bộ phận rời (đầu, thân, đuôi, tay hai khúc, chân hai khúc) và các tư thế; `js/rigdata.js` chứa toạ độ khớp
- `js/ui.js`: các bảng và nút bấm.
- `assets/`: tranh, font Baloo 2 và Nunito (giấy phép OFL).
