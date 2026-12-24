# Phiên 237 — phó bản có quái, bánh, cây vẽ bằng code

## Nguyên nhân phó bản không có quái
`js/ui/dungeonRun.js` (Phiên 235) viết xong nhưng không file nào gọi `initDungeonRun`, và `js/ui/farm.js` chưa có `setDungeon`. Vào phó bản thì bị đưa ra với câu "Phó bản chưa sẵn sàng".

## Đã làm
- `js/main.js` nạp `initDungeonRun`; `js/ui/farm.js` thêm `setDungeon(sp)`: trong phó bản chỉ chạy quái của lượt; đòn cuối (kể cả chiêu / người khác) báo `dungeonRun.onKill`; kinh nghiệm nhân `pbXp`; yêu quái hằng tháng xuất hiện ở hub không làm mất quái phó bản.
- Nhiệm vụ: Chương 9 "Phó bản" — `m-phoban1` (150 điểm, 10 sen), `n-phoban` hằng ngày 10 quái (40, 3), `m-phoban4` đủ 4 phó bản (300, 25). Điểm/sen TỰ CHỌN, chờ ptg duyệt.
- Bánh sầu riêng 3 vị: hồi 50% Sinh Lực tối đa mỗi giây, cả khi đang đánh (thay ×5 và +10% khi dưới 50% của Phiên 149). Vẫn 10 phút, giá 155.
- Bánh pho mai than tre: 20 → 30 phút (TỰ CHỌN; hiểu "tăng thời gian hồi sinh của bánh" là tăng thời gian tác dụng).
- Cây vườn: `js/scene/codeTrees.js` thay 6 file GLB (~2 MB, đã xóa); giữ nguyên vị trí và va chạm; không còn giảm bớt cây theo mức hiệu năng.
- Thanh tiến độ phó bản chuyển xuống đáy màn hình (khỏi đè thẻ "Việc kế tiếp"). sw `dgt-v223`.

## Đồng bộ (QUY_TAC_DONG_BO)
Không thêm gói mạng mới. Quái phó bản đang đánh đi theo đường `/combat` sẵn có; người khác đánh đòn cuối thì lượt vẫn được đếm. Chưa thử với hai người thật.

## Còn lại / chờ ptg
- Gục trong phó bản vẫn hủy lượt (quy tắc Phiên 235), kể cả khi đang có bánh hồi sinh.
- Đang có yêu quái hằng tháng (trên hub) thì chưa vào phó bản được (quy tắc cũ).
- 12 loại quái mới (Hỏa, vách núi, cấp 72–140) chưa nằm trong phó bản nào.
- Đã thử bằng Chromium (rungmoc trọn 9 lượt + boss), chưa thử trên điện thoại thật.
