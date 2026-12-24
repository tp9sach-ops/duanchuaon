// Phiên 236: GIAO DIỆN ĐIỆN THOẠI — nút phụ thu vào một nút "⋯" để màn hình chơi thoáng. CSS: css/phone.css.
// Điện thoại = màn cảm ứng có cạnh ngắn ≤ 600 px (máy tính bảng và máy tính giữ nguyên giao diện cũ).
import './phoneExtra.js';   // Phiên 238

export const isPhoneScreen = (win = window) => {
  try { return win.matchMedia('(pointer: coarse)').matches && Math.min(win.screen.width, win.screen.height, win.innerWidth, win.innerHeight) <= 600; } catch (_) { return false; }
};

export function initPhoneHud() {
  if (!isPhoneScreen() || document.getElementById('ph-more')) return false;
  const root = document.documentElement, body = document.body;
  root.classList.add('phone');
  if (!document.querySelector('link[data-phone]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.phone = '1';
    l.href = new URL('../../css/phone.css', import.meta.url).href; document.head.appendChild(l);
  }
  const b = document.createElement('button'); b.type = 'button'; b.id = 'ph-more'; b.textContent = '⋯';
  b.setAttribute('aria-label', 'Thêm chức năng'); b.setAttribute('aria-expanded', 'false');
  const set = (on) => { body.classList.toggle('ph-open', on); b.setAttribute('aria-expanded', String(on)); };
  b.addEventListener('click', (e) => { e.stopPropagation(); set(!body.classList.contains('ph-open')); });
  // chạm ra ngoài cảnh thì tự thu lại
  document.getElementById('gl')?.addEventListener('pointerdown', () => set(false));
  body.appendChild(b);
  // nút nhạc nổi không có id → gắn lớp để CSS xếp vào ngăn
  const mark = () => { const m = [...body.children].find((e) => e.tagName === 'BUTTON' && e.textContent.trim() === '♪'); if (m) m.dataset.ph = 'note'; else setTimeout(mark, 500); };
  mark();
  return true;
}
