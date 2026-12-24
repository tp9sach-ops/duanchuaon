// Phiên 236: LỊCH TRANG TRÍ LỄ (logic thuần, có test tests/festive.test.mjs).
// Noel: từ 1/12 và giữ tới khi vào Tết. Tết: từ 23 tháng Chạp (ông Táo) tới rằm tháng Giêng âm lịch → tự tắt Noel, hiện Tết. Ngoài ra: không trang trí.
// Xem thử: thêm ?le=noel | ?le=tet | ?le=khong vào địa chỉ.
import { solarToLunar } from '../engines/lunar.js';

export function festiveOf(ms) {
  const d = new Date(ms + 7 * 3600e3);   // giờ Việt Nam
  const dd = d.getUTCDate(), mm = d.getUTCMonth() + 1, yy = d.getUTCFullYear();
  const l = solarToLunar(dd, mm, yy);
  if ((l.month === 12 && l.day >= 23 && !l.leap) || (l.month === 1 && l.day <= 15 && !l.leap)) return 'tet';
  // Noel: tháng 12, và phần đầu năm sau TRƯỚC Tết (tháng 1, đầu tháng 2)
  if (mm === 12 || mm === 1 || (mm === 2 && l.month === 12)) return 'noel';
  return '';
}
export function parseFestive(query, ms) {
  const q = new URLSearchParams(query).get('le');
  return q === 'noel' || q === 'tet' ? q : q === 'khong' ? '' : festiveOf(ms);
}
