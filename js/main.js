// Điểm khởi động: preloader → font → cảnh 3D → UI. Có fallback khi không có WebGL.
import { initReveal, initNav, initSound } from './ui.js';
import { cvs } from './util.js';
import { initToday } from './ui/today.js';
import { initProfile } from './ui/profile.js';
import { initCharts } from './ui/charts.js';
import { initForeground } from './fg.js';
import { initFortune } from './ui/fortune.js';
import { initBatu } from './ui/batu.js';
import { initSummary } from './ui/summary.js';
import { initTemple } from './ui/temple.js';
import { initTuvi } from './ui/tuvi.js';
import { initPlanets } from './ui/planets.js';
import { initVision } from './ui/vision.js';
import { initStage } from './ui/stage.js';
import { initHud } from './ui/hud.js';
import { initCompact } from './ui/compact.js';
import { initPhoneHud } from './ui/phoneHud.js';
import { initRoom } from './net/room.js';
import { initZones } from './world/zoneRuntime.js';
import { isNpcSpot } from './world/spots.js';
import { isDonateSpot } from './world/donate.js';
import { initWind } from './scene/wind.js';
import { initViewport } from './ui/viewport.js';
import { initFullscreen } from './ui/fullscreen.js';
import { initAccount } from './net/account.js';
import { bgTick } from './bgTick.js';

const pct = document.getElementById('pre-pct'), fill = document.getElementById('pre-fill'), pre = document.getElementById('pre');
const setProgress = (v) => { const p = Math.round(v * 100); pct.textContent = p; fill.style.right = (100 - p) + '%'; };
const hidePre = () => { pre.classList.add('done'); document.body.classList.remove('is-locked'); };
document.body.classList.add('is-locked');
try { initViewport(); } catch (e) { console.warn('[Diệu Giang Tự] Khung nhìn lỗi:', e && e.message); }   // Phiên 31: đo khung nhìn thật cho điện thoại/Z Fold/thanh công cụ dưới
try { initFullscreen(); } catch (e) { console.warn('[Diệu Giang Tự] Toàn màn hình lỗi:', e && e.message); }   // Phiên 213: nút ⛶, tự vào toàn màn hình khi bấm Vào chùa, màu thanh Chrome theo cảnh
// Âm thanh: thử phát nhạc nền NGAY từ lúc trang khởi động (trước cả khi cảnh 3D nạp xong). Bị chặn thì hiện lời mời bật âm thanh, phát ở lần chạm đầu tiên.
try { initSound(); } catch (e) { console.warn('[Diệu Giang Tự] Âm thanh lỗi:', e && e.message); }

// Tài khoản nhân vật (Phiên 53): máy đã đăng nhập thì kéo bản lưu mới nhất (do máy khác lưu) VỀ TRƯỚC khi các phần của game đọc localStorage.
// Chạy song song với việc nạp font/cảnh; boot() chờ tối đa vài giây. Lỗi/mạng chậm thì chơi tiếp bằng dữ liệu trên máy.
let acct = { ready: Promise.resolve(), attach() {} };
try { acct = initAccount(); } catch (e) { console.warn('[Diệu Giang Tự] Tài khoản lỗi:', e && e.message); }

// Hạt nhiễu cho lớp grain (sinh bằng canvas, không cần ảnh)
(function grain() {
  const c = cvs(120, 120), x = c.getContext('2d'), im = x.createImageData(120, 120);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  document.getElementById('grain').style.backgroundImage = `url(${c.toDataURL()})`;
})();

function initAll(rail) {
  initReveal(); initNav(); initSound(); initProfile(); initToday(); initCharts(); initFortune(); initBatu(); initTuvi(); initPlanets(); initVision(); initSummary(); initTemple();
  return initStage(rail, initForeground());
}

function fallback(reason) {
  console.warn('[Diệu Giang Tự] Không dựng được cảnh 3D:', reason);
  document.documentElement.classList.add('no-webgl');
  initAll({}); hidePre();      // không có camera: bảng nội dung vẫn mở được bằng menu
}

let stage = null;
async function boot() {
  setProgress(0.05);
  // Đợi font chữ Việt (serif) để canvas hoành phi vẽ đúng (tối đa 2.5s)
  try {
    await Promise.race([
      Promise.all([document.fonts.load('600 100px "Cormorant Garamond"', 'DIỆU GIANG TỰ'), document.fonts.ready]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (_) { /* tiếp tục với font dự phòng */ }
  setProgress(0.1);
  await Promise.race([acct.ready, new Promise((r) => setTimeout(r, 4500))]);   // bản lưu từ tài khoản phải xuống trước khi dựng cảnh/HUD đọc dữ liệu

  try { const { loadChibi } = await import('./scene/chibiBody.js'); await Promise.race([loadChibi(), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { console.warn('[Diệu Giang Tự] Mô hình nhân vật lỗi, dùng nhân vật dựng bằng khối:', e && e.message); }   // Phiên 99: thân nhân vật từ GLB (nạp trước khi dựng cảnh để mọi nhân vật/NPC dùng chung); chậm/lỗi thì giữ thân dựng bằng khối
  let created;
  try {
    const { createScene } = await import('./scene/index.js');
    created = createScene(document.getElementById('gl'), {
      onProgress: (v) => { setProgress(0.1 + v * 0.9); if (v >= 1) setTimeout(hidePre, 350); },
      onPick: (id) => stage && stage.go(id),          // bấm điểm sáng/vật 3D: đi tới rồi mới mở
      onArrive: (id) => (isDonateSpot(id) ? window.LGT.onDonate && window.LGT.onDonate() : isNpcSpot(id) ? window.LGT.onNpc && window.LGT.onNpc(id) : stage && stage.open(id)),      // nhân vật tới nơi: mở bảng của chương, hoặc NPC nói chuyện
    });
  } catch (e) { return fallback(e && e.message); }

  window.LGT = window.LGT || {};
  try { acct.attach(window.LGT); } catch (e) { console.warn('[Diệu Giang Tự] Gắn tài khoản lỗi:', e && e.message); }   // LGT.account (chỉ gắn SAU khi cảnh dựng xong: scene/index.js tự tạo LGT mặc định)
  window.LGT.scene = created.scene;   // Phiên 87: zone dựng/dỡ cảnh riêng
  window.LGT.getPos = () => (created.world ? created.world.pos : null);   // vị trí người chơi {x, z}: ui.js dùng để chỉnh to/nhỏ tiếng thác và chuông

  stage = initAll(created.rail);
  try { initWind(created.scene); } catch (e) { console.warn('[Diệu Giang Tự] Gió lỗi:', e && e.message); }   // cây lung lay; lỗi thì cây đứng yên
  try { initHud(); } catch (e) { console.warn('[Diệu Giang Tự] HUD lỗi:', e && e.message); }   // màn vào cửa + HUD; lỗi thì giữ giao diện cũ
  try { initCompact(); } catch (e) { console.warn('[Diệu Giang Tự] Giao diện gọn lỗi:', e && e.message); }   // ẩn/hiện nút, sửa HUD bị che trong khung/màn thấp, nút camera (chạy SAU initHud)
  try { initPhoneHud(); } catch (e) { console.warn('[Diệu Giang Tự] Giao diện điện thoại lỗi:', e && e.message); }   // Phiên 236: nút phụ thu vào ⋯
  // Phiên 147 (khôi phục nối của Phiên 143 bị ghi đè): thanh chiêu của phái + Lễ Khai Ngộ ở bồ đoàn Ngũ Hành (heSkill TRƯỚC khaiNgo vì heSkill đặt LGT.capHieuDung).
  try {
    const hudEl = document.getElementById('hud'), toast = (t, ms) => window.LGT.toast && window.LGT.toast(t, ms);
    Promise.all([import('./ui/heSkill.js'), import('./ui/khaiNgo.js')]).then(([hs, kn]) => { if (hudEl) hs.initHeSkill(hudEl, { toast }); kn.initKhaiNgo({ toast }); }).catch((e) => console.warn('[Diệu Giang Tự] Lễ Khai Ngộ / chiêu phái lỗi:', e && e.message));
    // Phiên 239: có người chơi ảo đã lưu thì dựng lại khi thế giới sẵn sàng.
    try { if ((JSON.parse(localStorage.getItem('lgt.vp') || '[]') || []).length) { let n = 0; const iv = setInterval(() => import('./ui/virtualPlayers.js').then((m) => { if (window.LGT.virtual || m.initVirtual() || ++n > 60) clearInterval(iv); }), 1000); } } catch (_) { /* bỏ qua */ }
    import('./ui/hitReact.js').then((m) => m.initHitReact()).catch((e) => console.warn('[Diệu Giang Tự] Phản ứng trúng chiêu lỗi:', e && e.message));   // Phiên 214 (mục 1): tư thế/tiếng/hiệu ứng khi quái bị chiêu trúng (trước đây viết xong nhưng CHƯA ai gọi initHitReact)
    import('./ui/btnScale.js').then((m) => { if (hudEl) m.initBtnScale(hudEl); }).catch((e) => console.warn('[Diệu Giang Tự] Cỡ nút lỗi:', e && e.message));   // Phiên 188: nút ⚙ chỉnh cỡ nút
  } catch (_) { /* bỏ qua */ }
  // Phiên 147: khi chuyển tab, vòng vẽ (requestAnimationFrame) dừng hẳn nên nhân vật đứng yên (không đi, không lao vào quái được). Nhịp nền (Worker) tự cập nhật nhân vật khi tab ẩn, chia nhỏ từng bước 0,05 giây để không xuyên tường.
  if (created.world && typeof created.world.update === 'function') {
    let bgLast = performance.now();
    bgTick.on(() => {
      const now = performance.now(), el = Math.min(2, (now - bgLast) / 1000); bgLast = now;
      if (!document.hidden || window.LGT.freeCam || (window.LGT.intro && window.LGT.intro.active)) return;
      for (let rem = el; rem > 1e-6; rem -= 0.05) created.world.update(Math.min(0.05, rem));
    });
  }
  try { initZones(localStorage, () => (window.LGT && window.LGT.world ? window.LGT.world.pos : null)); } catch (e) { console.warn('[Diệu Giang Tự] Khu vực lỗi:', e && e.message); }
  try { import('./ui/zoneGate.js').then((m) => m.initZoneGate({ toast: (t, ms) => window.LGT.toast && window.LGT.toast(t, ms) })).catch((e) => console.warn('[Diệu Giang Tự] Cổng zone lỗi:', e && e.message)); } catch (_) { /* bỏ qua */ }
  try { import('./ui/dungeonZones.js').then((m) => m.initDungeonZones({ toast: (t, ms) => window.LGT.toast && window.LGT.toast(t, ms) })).catch((e) => console.warn('[Diệu Giang Tự] Zone phó bản lỗi:', e && e.message)); } catch (_) { /* bỏ qua */ }   // Phiên 139: zone phó bản (4b)
  try { import('./ui/dungeonPanel.js').then((m) => m.initDungeonPanel({ toast: (t, ms) => window.LGT.toast && window.LGT.toast(t, ms) })).catch((e) => console.warn('[Diệu Giang Tự] Bảng phó bản lỗi:', e && e.message)); } catch (_) { /* bỏ qua */ }   // Phiên 139: NPC + bảng chọn phó bản (4c)
  try { import('./ui/dungeonRun.js').then((m) => m.initDungeonRun({ toast: (t, ms) => window.LGT.toast && window.LGT.toast(t, ms) })).catch((e) => console.warn('[Diệu Giang Tự] Chạy phó bản lỗi:', e && e.message)); } catch (_) { /* bỏ qua */ }   // Phiên 237: đặt quái thật trong phó bản (trước đây viết xong nhưng chưa được nạp)
  try { import('./ui/luyenChieu.js').then((m) => m.initLuyenChieu({ toast: (t, ms) => window.LGT.toast && window.LGT.toast(t, ms) })).catch((e) => console.warn('[Diệu Giang Tự] Khu luyện chiêu lỗi:', e && e.message)); } catch (_) { /* bỏ qua */ }   // Phiên 150: khu luyện chiêu từ bồ đoàn
  try { initRoom(); } catch (e) { console.warn('[Diệu Giang Tự] Đa người lỗi:', e && e.message); }   // thấy người khác trong chùa; lỗi thì vẫn chơi một mình
  // Phòng khi onProgress(1) không tới (tab nền): vẫn mở trang sau 6s
  setTimeout(hidePre, 6000);

  // Mất context WebGL (hay gặp trên điện thoại): chuyển sang fallback thay vì màn hình đen
  document.getElementById('gl').addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault(); document.documentElement.classList.add('no-webgl'); // UI đã khởi tạo rồi, chỉ đổi nền
  });
}
boot();

// PWA: đăng ký service worker (bỏ qua khi chạy file:// hoặc trình duyệt không hỗ trợ)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
