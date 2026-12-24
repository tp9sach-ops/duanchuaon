// Toàn màn hình + màu thanh Chrome (Phiên 213): làm giống Poki.
// 1) Thẻ <meta name="theme-color"> đổi màu theo cảnh (ban đêm/ban ngày) và đen hẳn khi toàn màn hình.
// 2) Bấm "Vào chùa" (hoặc nút ⛶) → Fullscreen API ẩn thanh địa chỉ + thanh công cụ Chrome. Trình duyệt chỉ cho vào toàn màn hình khi người dùng CHẠM, nên không thể tự bật lúc vừa tải trang.
// 3) Nút ↻ khoá xoay ngang. Phiên 218: ĐIỆN THOẠI mặc định BẬT (tự xoay ngang khi vào toàn màn hình / khi mở bằng app PWA); người chơi tắt bằng nút ↻, lựa chọn được nhớ.
//    Trình duyệt chỉ cho khoá xoay khi đang toàn màn hình (hoặc app PWA). Chưa được thì hiện gợi ý "Xoay ngang màn hình" tự mờ dần (không chặn).
// 4) iPhone/iPad (Safari không có Fullscreen API cho trang web): nút ⛶ hướng dẫn "Thêm vào MH chính" (PWA, manifest display_override fullscreen + orientation landscape).
// 5) Phiên 218: game NHÚNG trong khung (Google Sites iframe) KHÔNG thể đổi màu thanh Chrome (theme-color chỉ ăn ở trang cha) và thường bị chặn Fullscreen API (khung thiếu allow="fullscreen").
//    Khi đó nút đổi thành "↗ Toàn màn hình" và mở game trong TAB MỚI (trang gốc) — ở đó theme-color, toàn màn hình, khoá xoay ngang hoạt động đầy đủ.
// Phiên 219: (a) nút nổi z-index 70 để KHÔNG bị lớp phim mở đầu/màn "Vào chùa" che (nguyên nhân người dùng không thấy nút trong Google Sites);
//    (b) thêm nút "Toàn màn hình" ngay trong màn "Vào chùa"; (c) điện thoại: lần CHẠM đầu tiên (bất kỳ đâu, kể cả lúc phim mở đầu) tự vào toàn màn hình + khoá xoay ngang;
//    (d) thẻ "Xoay ngang" lớn, không tự mờ, ẩn khi đã ngang. Trong Google Sites: theme-color của TRANG CHA không đổi được từ khung con (giới hạn của trình duyệt) → dùng nút mở tab mới.
// Phiên 216: nút ⛶/↻ đặt bên trái hàng ví của HUD (place()) để không đè nút nào; ẩn khi mở bảng (panel-open) / chế độ sửa nhà.
// Không đụng tới logic game: lỗi ở đây chỉ làm mất nút, game vẫn chạy.
const THEME_NIGHT = '#06070d', THEME_DAY = '#27456b', THEME_FS = '#000000';
const doc = document, root = doc.documentElement;

function themeMeta() {
  let m = doc.querySelector('meta[name="theme-color"]');
  if (!m) { m = doc.createElement('meta'); m.name = 'theme-color'; doc.head.appendChild(m); }
  return m;
}
/** Đổi màu thanh Chrome (gọi được từ chỗ khác: window.dgtSetThemeColor('#a0f5e0')). */
export function setThemeColor(c) {
  try { const m = themeMeta(); if (m.getAttribute('content') !== c) m.setAttribute('content', c); } catch (_) { /* bỏ qua */ }
}

const fsEl = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;
const fsOn = () => !!fsEl() || hostFs;
const reqFs = root.requestFullscreen || root.webkitRequestFullscreen || null;
const exitFs = doc.exitFullscreen || doc.webkitExitFullscreen || null;
const canFs = !!reqFs;
/* Phiên 229: trang cha (Checkin trong Google Sites) đưa CẢ KHUNG game vào toàn màn hình + khoá xoay ngang (cha mới có lượt bấm của người dùng). Game chỉ nhận trạng thái và nhờ cha thoát/khoá. */
let hostFs = false;
const toHost = (m) => { try { if (window.parent && window.parent !== window) window.parent.postMessage(Object.assign({ type: 'dgt-host-fs' }, m), '*'); } catch (_) { /* bỏ qua */ } };
const mq = (q) => { try { return window.matchMedia(q).matches; } catch (_) { return false; } };
const embedded = (() => { try { return window.self !== window.top; } catch (_) { return true; } })();
/** Trang cha có cho phép Fullscreen trong khung không (allow="fullscreen"). Ngoài khung luôn true. */
const fsAllowed = () => (doc.fullscreenEnabled !== undefined ? !!doc.fullscreenEnabled : doc.webkitFullscreenEnabled !== undefined ? !!doc.webkitFullscreenEnabled : true);
/** Nhúng trong khung mà không được toàn màn hình → phải mở tab mới mới có toàn màn hình + đổi màu thanh Chrome. */
const outsideOnly = () => embedded && (!canFs || !fsAllowed());
const isInstalledFs = () => mq('(display-mode: fullscreen)');
const isStandalone = () => isInstalledFs() || mq('(display-mode: standalone)') || navigator.standalone === true;
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Điện thoại: cảm ứng + cạnh ngắn màn hình ≤ 600 (máy tính bảng ≥ 600 không tính). */
const isPhone = () => { try { return mq('(pointer: coarse)') && Math.min(screen.width, screen.height) <= 600; } catch (_) { return false; } };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* riêng tư */ } },
  sget(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
  sset(k, v) { try { sessionStorage.setItem(k, v); } catch (_) { /* riêng tư */ } },
};
/** Phiên 218: chưa chọn gì thì điện thoại mặc định khoá xoay ngang; đã bấm ↻ thì theo lựa chọn ('1'/'0'). */
const wantLandscape = () => { if (isPhone()) return true;   // Phiên 238: điện thoại luôn chơi ngang
  const v = store.get('dgt.lockLand'); return v === null ? isPhone() : v === '1'; };

async function lockLandscape() {
  if (hostFs) { toHost({ cmd: 'lock', land: true }); return; }
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (_) { /* chỉ chạy được khi đang toàn màn hình/PWA, một số máy không cho */ }
}
function unlockOrientation() { if (hostFs) toHost({ cmd: 'lock', land: false }); try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (_) { /* bỏ qua */ } }

/** Mở game ở tab mới (trang gốc, không còn trong khung). Trả false nếu bị chặn cửa sổ bật lên. PHẢI gọi trong sự kiện bấm. */
function openOutside() {
  try {
    const w = window.open(location.href.split('#')[0], '_blank');
    if (!w) return false;
    try { w.opener = null; } catch (_) { /* bỏ qua */ }
    return true;
  } catch (_) { return false; }
}

/** Vào toàn màn hình. PHẢI gọi trực tiếp trong sự kiện chạm/bấm của người dùng. */
export async function enterFullscreen() {
  if (fsOn()) return true;
  if (!canFs || !fsAllowed()) return false;
  store.sset('dgt.fsDeclined', '0');
  try { await reqFs.call(root, { navigationUI: 'hide' }); } catch (_) { return false; }
  if (wantLandscape()) lockLandscape();
  return true;
}
export async function leaveFullscreen() {
  store.sset('dgt.fsDeclined', '1');
  unlockOrientation();
  if (hostFs) { toHost({ cmd: 'exit' }); return; }
  if (fsEl() && exitFs) { try { await exitFs.call(doc); } catch (_) { /* bỏ qua */ } }
}

function injectCss() {
  try {
    if (doc.querySelector('link[data-fscss]')) return;
    const l = doc.createElement('link'); l.rel = 'stylesheet'; l.dataset.fscss = '1';
    l.href = new URL('../../css/fullscreen.css', import.meta.url).href; doc.head.appendChild(l);
  } catch (_) { /* không để lỗi nạp CSS làm hỏng game */ }
}

function tip(text) {
  try {
    const L = window.LGT; if (L && typeof L.toast === 'function') { L.toast(text, 6000); return; }
    let t = doc.getElementById('dgt-fs-tip');
    if (!t) { t = doc.createElement('div'); t.id = 'dgt-fs-tip'; t.setAttribute('role', 'status'); doc.body.appendChild(t); }
    t.textContent = text; t.classList.add('on');
    clearTimeout(tip._t); tip._t = setTimeout(() => t.classList.remove('on'), 6000);
  } catch (_) { /* bỏ qua */ }
}

/** Gợi ý "Xoay ngang màn hình" (Phiên 219: thẻ lớn, không tự mờ) cho điện thoại đang cầm dọc: tự ẩn khi đã xoay ngang (CSS), không chặn thao tác; nút "Chơi dọc" tắt hẳn. */
function initRotateHint() {
  try {
    if (!isPhone() || doc.getElementById('dgt-rot-tip')) return;
    const t = doc.createElement('div'); t.id = 'dgt-rot-tip'; t.setAttribute('role', 'status');
    t.innerHTML = '<span class="rt-ic" aria-hidden="true">\u{1F4F1}</span><span>Chạm màn hình để tự xoay ngang. Máy không tự xoay thì hãy xoay ngang điện thoại.</span>';
    doc.body.appendChild(t);
  } catch (_) { /* bỏ qua */ }
}

export function initFullscreen() {
  injectCss();
  window.dgtSetThemeColor = setThemeColor;
  setThemeColor(THEME_NIGHT);

  // Màu thanh Chrome: đen khi toàn màn hình; còn lại theo ngày/đêm của cảnh (LGT.night do scene cập nhật).
  const paintTheme = () => {
    if (fsEl() || isInstalledFs()) { setThemeColor(THEME_FS); return; }
    const L = window.LGT; setThemeColor(L && typeof L.night === 'number' && L.night <= 0.5 ? THEME_DAY : THEME_NIGHT);
  };
  paintTheme();

  // Nút nổi (mặc định góc phải trên; place() dời sang trái hàng ví của HUD). Đã ở chế độ app toàn màn hình (PWA) thì không cần.
  const box = doc.createElement('div'); box.id = 'dgt-fs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Toàn màn hình');
  box.innerHTML = '<button type="button" id="dgt-fs-btn" aria-label="Toàn màn hình" title="Toàn màn hình">⛶</button>' +
    '<button type="button" id="dgt-fs-rot" aria-label="Khoá xoay ngang" title="Khoá xoay ngang" aria-pressed="false" hidden>↻</button>';
  const btn = box.querySelector('#dgt-fs-btn'), rot = box.querySelector('#dgt-fs-rot');
  if (!isInstalledFs()) doc.body.appendChild(box);
  const canRotate = !!(screen.orientation && screen.orientation.lock);

  // Phiên 216: đặt cụm nút bên trái hàng ví (hạt sen/ngọc) của HUD để không đè nút nào, ở cả điện thoại dọc lẫn ngang.
  let lastPos = '';
  const place = () => {
    try {
      if (!box.isConnected) return;
      let r = null;
      for (const sel of ['.hm-wallet', '.hm-icons', '.hm-tr']) {
        const n = doc.querySelector(sel); if (!n) continue;
        const b = n.getBoundingClientRect(); if (b.width > 4 && b.height > 4) { r = b; break; }
      }
      let pos = '';
      if (r) {
        const cw = root.clientWidth || window.innerWidth, bw = box.offsetWidth || 40, bh = box.offsetHeight || 40;
        let right = Math.round(cw - r.left + 8);
        if (right + bw > cw - 4) right = Math.max(4, cw - bw - 4);
        const top = Math.max(4, Math.round(r.top + (r.height - bh) / 2));
        pos = right + 'px|' + top + 'px';
      }
      if (pos === lastPos) return;
      lastPos = pos;
      if (!pos) { box.style.removeProperty('--fs-r'); box.style.removeProperty('--fs-t'); return; }
      const p = pos.split('|'); box.style.setProperty('--fs-r', p[0]); box.style.setProperty('--fs-t', p[1]);
    } catch (_) { /* bỏ qua: nút vẫn ở góc mặc định */ }
  };
  const placeSoon = () => { try { requestAnimationFrame(place); } catch (_) { place(); } };
  setInterval(() => { paintTheme(); place(); }, 1000);   // HUD dựng muộn / số hạt sen đổi độ rộng → đo lại mỗi giây (rẻ)
  for (const ev of ['resize', 'orientationchange', 'lgt:viewport']) window.addEventListener(ev, placeSoon);

  const paintBtns = () => {
    const on = fsOn(), out = outsideOnly() && !hostFs;
    box.classList.toggle('is-out', out);
    const label = out ? 'Mở game toàn màn hình trong tab mới' : on ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    if (out) btn.innerHTML = '↗<span class="fs-tx"> Toàn màn hình</span>'; else btn.textContent = on ? '✕' : '⛶'; btn.setAttribute('aria-label', label); btn.title = label;
    box.classList.toggle('is-fs', on);
    rot.hidden = !(on && canRotate && !out) || isPhone();
    const lk = wantLandscape(); rot.setAttribute('aria-pressed', String(lk)); rot.classList.toggle('on', lk);
  };
  const onToggle = async () => {
    if (fsOn()) { await leaveFullscreen(); return; }
    if (outsideOnly()) {   // Phiên 218: trong khung Google Sites → mở tab mới để có toàn màn hình + đổi màu thanh Chrome
      if (openOutside()) tip('Đã mở game ở tab mới. Ở đó bấm "Vào chùa" để toàn màn hình và xoay ngang.');
      else tip('Khung nhúng chặn mở tab mới. Hãy mở trực tiếp: ' + location.href.split('#')[0]);
      return;
    }
    if (canFs) { const ok = await enterFullscreen(); if (!ok) tip('Trình duyệt không cho bật toàn màn hình ở đây. Thử mở game ở tab riêng (không trong khung).'); return; }
    if (isIOS() && !isStandalone()) tip('iPhone/iPad: bấm nút Chia sẻ → "Thêm vào MH chính", rồi mở game từ biểu tượng để chơi toàn màn hình.');
    else tip('Trình duyệt này không hỗ trợ toàn màn hình. Thử Chrome/Edge trên Android hoặc "Cài đặt ứng dụng".');
  };
  btn.addEventListener('click', onToggle);

  // Phiên 219: nút "Toàn màn hình" ngay trong màn "Vào chùa" (màn này phủ lên nút nổi trước đây). Dựng khi màn xuất hiện; cập nhật nhãn theo trạng thái.
  const paintEnterBtn = () => {
    const b = doc.getElementById('dgt-en-fs'); if (!b) return;
    const on = fsOn(), out = outsideOnly() && !hostFs;
    b.hidden = isStandalone() && !out;   // đã là app toàn màn hình thì thôi
    b.textContent = out ? '↗ Mở game toàn màn hình (tab mới)' : on ? '✕ Thoát toàn màn hình' : '⛶ Toàn màn hình';
  };
  const ensureEnterBtn = () => {
    try {
      if (doc.getElementById('dgt-en-fs')) return;
      const go = doc.getElementById('en-go'); if (!go || !go.parentNode) return;
      const b = doc.createElement('button'); b.type = 'button'; b.id = 'dgt-en-fs'; b.className = 'en-fs';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onToggle(); });
      const card = go.closest('.enter-card') || go.parentNode, anchor = card.querySelector('#en-sub') || card.querySelector('h2');   // đặt ngay dưới tiêu đề để thấy ngay cả khi thẻ cuộn trên màn thấp
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling); else go.parentNode.insertBefore(b, go);
      paintEnterBtn();
    } catch (_) { /* bỏ qua */ }
  };
  try { new MutationObserver(ensureEnterBtn).observe(doc.body, { childList: true, subtree: true }); } catch (_) { /* bỏ qua */ }
  ensureEnterBtn();
  rot.addEventListener('click', () => {
    const next = !wantLandscape(); store.set('dgt.lockLand', next ? '1' : '0');
    if (next) lockLandscape(); else unlockOrientation();
    paintBtns(); placeSoon();
  });
  const onFsChange = () => {
    const on = !!fsEl();
    if (!on) { unlockOrientation(); store.sset('dgt.fsDeclined', '1'); }   // thoát bằng cử chỉ hệ thống/nút Back: phiên này không tự bật lại
    else if (wantLandscape()) lockLandscape();
    paintBtns(); paintEnterBtn(); paintTheme(); placeSoon();
    try { window.dispatchEvent(new Event('resize')); } catch (_) { /* viewport.js tự đo lại */ }
    setTimeout(place, 350);   // thanh Chrome ẩn/hiện xong khung nhìn mới ổn định
  };
  doc.addEventListener('fullscreenchange', onFsChange); doc.addEventListener('webkitfullscreenchange', onFsChange);
  window.addEventListener('message', (e) => {   // Phiên 229: trạng thái toàn màn hình do trang cha báo
    const d = e.data; if (e.source !== window.parent || !d || d.type !== 'dgt-host-fs-state') return;
    const on = !!d.on; if (on === hostFs) return;
    hostFs = on;
    if (!on) store.sset('dgt.fsDeclined', '1');   // người chơi thoát toàn màn hình: phiên này không tự bật lại
    paintBtns(); paintEnterBtn(); paintTheme(); placeSoon();
    try { window.dispatchEvent(new Event('resize')); } catch (_) { /* bỏ qua */ }
    setTimeout(place, 350);
  });
  if (embedded) toHost({ cmd: 'query' });
  paintBtns(); paintEnterBtn(); placeSoon();

  // Phiên 218: mở bằng app PWA (đã ở chế độ app) thì khoá xoay ngang ngay (manifest cũng đã khai orientation landscape); điện thoại cầm dọc thì hiện gợi ý xoay.
  if (isStandalone() && wantLandscape()) lockLandscape();
  initRotateHint();

  // Tự vào toàn màn hình ngay khi bấm "Vào chùa" (đó là một lần chạm của người dùng nên trình duyệt cho phép; enterFullscreen cũng khoá xoay ngang cho điện thoại).
  // Phiên này đã thoát toàn màn hình thủ công thì không ép lại. Trong khung bị chặn toàn màn hình thì không tự mở tab mới (người chơi bấm nút ↗).
  doc.addEventListener('click', (e) => {
    const t = e.target; if (!t || !t.closest || !t.closest('#en-go')) return;
    if (store.sget('dgt.fsDeclined') === '1' || fsOn() || isStandalone() || outsideOnly()) return;
    enterFullscreen();
  }, true);

  // Phiên 219: điện thoại — lần CHẠM đầu tiên ở bất kỳ đâu (kể cả lúc phim mở đầu) tự vào toàn màn hình + khoá xoay ngang (trình duyệt chỉ cho khi có thao tác chạm).
  // Không làm khi: đã toàn màn hình/app, phiên này đã thoát thủ công, khung nhúng bị chặn, người chơi đang bấm đúng nút toàn màn hình/tắt gợi ý xoay.
  if (isPhone()) {
    const firstTap = (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('#dgt-fs, #dgt-en-fs, #dgt-rot-tip')) return;
      // Phiên 238: đang cầm dọc thì mỗi lần chạm đều thử đưa về ngang (kể cả khi trước đó đã thoát toàn màn hình).
      const portrait = mq('(orientation: portrait)');
      if (fsOn() || isStandalone()) { if (portrait) lockLandscape(); return; }
      if (outsideOnly() || !canFs || (!portrait && store.sget('dgt.fsDeclined') === '1')) return;
      enterFullscreen();
    };
    doc.addEventListener('pointerup', firstTap, true);
  }

  return { enter: enterFullscreen, leave: leaveFullscreen, setThemeColor, place };
}
