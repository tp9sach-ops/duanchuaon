# Phiên 236 (24/12/2026)

## Yêu cầu ptg
Điện thoại: mặc định xoay ngang, giao diện gọn không che · game đang rất lag · dữ liệu theo tài khoản, tên không trùng · hình Noel; thiết kế sẵn Tết, tới Tết tự đổi · sửa logo Tách Hoa đúng ảnh · vẽ bằng code nón lá và cành cây theo 2 file GLB · Nón lá 300 lá, Nhành cây 600 lá.

## Đã làm
- **Điện thoại**: `js/ui/phoneHud.js` + `css/phone.css` — nút phụ gom vào nút ⋯. Xoay ngang dùng sẵn `js/ui/fullscreen.js` (chạm lần đầu; iPhone Safari không khóa được hướng, chỉ hiện gợi ý xoay).
- **Lag**: `js/scene/optimize.js` (gộp khối tĩnh, ẩn vật nhỏ ở xa), giảm bóng/đèn/độ phân giải/cây trên điện thoại (`perfLogic.js`). Tắt gộp để so: `?gop=0`. Giả lập điện thoại: lệnh vẽ 2367 → khoảng 600, tam giác 1,77 triệu → 0,74 triệu. CHƯA đo FPS máy thật.
- **Tài khoản**: tên không trùng (không phân biệt hoa thường / khoảng trắng). **Phải dán lại `gas/Accounts.gs` và Deploy → New version.** Tên đã trùng từ trước vẫn đăng nhập được bằng mật khẩu riêng.
- **Noel / Tết**: `js/world/festive.js` (lịch), `js/scene/festive.js` (trang trí). Tết hiện từ 23 tháng Chạp đến Rằm tháng Giêng, khi đó Noel tắt. Xem thử: `?le=noel`, `?le=tet`, `?le=khong`.
- **Logo Tách Hoa**: `assets/logo-tachhoa*.png` dựng từ ảnh ptg gửi.
- **Nón lá / Nhành cây**: `js/world/frost.js` (luật, số), `js/ui/nonLaMesh.js`, `branchMesh.js`, `frostFx.js`, `frostHit.js`; bán ở Điện Máy Lam Sen.

## Chỗ tự chọn khi yêu cầu chưa rõ (đổi ở `js/world/frost.js`)
- Khiên tự bật khi bị đánh, giữ 3 s, hồi 3 s; giáp +30% và phản 20% chỉ khi khiên đang bật. Đội nón lá thì cất nón Jingasa.
- Tuyết: bán kính 7,2 m; mỗi quái trúng tối đa 1 hạt / 0,5 s, mỗi hạt 2% Oán Khí tối đa; chậm 5% (không cộng dồn).
- Cầu tuyết: bán kính 2 m, 20% Oán Khí tối đa, mỗi quái một lần. Yêu quái hằng tháng: cùng tỉ lệ nhưng chặn trần 3 đòn thường.

## Đồng bộ online (docs/QUY_TAC_DONG_BO.md)
Qua trường `i` của gói người chơi: `l` nón lá, `g` nhành cây, `s` khiên, `y` tuyết, `o` cầu tuyết. Người khác thấy hình; sát thương do máy chủ nhân tính. Cờ tức thời phụ thuộc nhịp gửi nên có thể trễ / hụt khi mạng chậm. Tối đa 8 chữ.

## Kiểm
`npm test`; ảnh chụp bằng Chromium giả lập (không có backend, Firebase). CHƯA thử máy thật, CHƯA thử hai người online.
