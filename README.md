# AOEN Mall (bản thử 0.1)

Game mèo quản lý trung tâm thương mại, chạy trên trình duyệt, tối ưu cho iPhone.

## Chơi trên máy
```
npm start        # rồi mở http://localhost:8080
npm test         # kiểm thử phần mô phỏng
```
Không cần cài thư viện nào.

## Đưa lên GitHub Pages
Vào **Settings → Pages → Source: GitHub Actions**, rồi chạy lại workflow. Với repo riêng tư, GitHub Pages cần gói trả phí; gói miễn phí thì phải chuyển repo sang công khai.

## Cấu trúc
- `js/data.js`: giá tiền, tiệm, nhân viên, nhiệm vụ. Chỉnh cân bằng game ở đây.
- `js/sim.js`: mô phỏng khách, tiền, ca làm, sự cố, lưu game.
- `js/world.js`: vẽ tầng, kéo, chụm hai ngón, bản đồ nhỏ.
- `js/ui.js`: các bảng và nút bấm.
- `assets/`: tranh, font Baloo 2 và Nunito (giấy phép OFL).
