// Khung trò chuyện (Phiên 15b): mở từ nút "Cộng đồng". Gửi qua LGT.room.say (lọc link/số điện thoại và giới hạn 80 ký tự ở engines/room.js
// và gas/Room.gs); nhận lời người khác qua sự kiện 'lgt:chat'. Mọi chữ hiển thị đều dùng textContent, không chèn HTML.
const MAX_LINES = 40;

export function initChat(hud, { toast }) {
  const box = document.createElement('section');
  box.className = 'ch-box'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trò chuyện');
  box.innerHTML = `<header><h3>Trò chuyện trong chùa</h3><button type="button" class="ch-on" aria-expanded="false">👥 Online</button><button type="button" class="ch-x" aria-label="Đóng">×</button></header>
    <div class="ch-who" hidden></div>
    <ol class="ch-log" aria-live="polite"></ol>
    <form class="ch-form" autocomplete="off"><input class="ch-in" type="text" maxlength="80" placeholder="Viết lời chào…" enterkeyhint="send" aria-label="Lời nhắn"><button type="submit" class="ch-send">Gửi</button></form>
    <p class="ch-note">Lời nhắn hiện trên đầu bạn vài giây; tin bắt đầu bằng "/" là lệnh và chỉ mình bạn thấy. Hãy nói lời hiền hòa; không đăng đường link hay số điện thoại.</p>`;
  hud.appendChild(box);
  const log = box.querySelector('.ch-log'), form = box.querySelector('.ch-form'), input = box.querySelector('.ch-in');

  function add(name, text, mine) {
    const li = document.createElement('li'); if (mine) li.className = 'me';
    const b = document.createElement('b'); b.textContent = name; const s = document.createElement('span'); s.textContent = text;
    li.append(b, s); log.appendChild(li);
    while (log.children.length > MAX_LINES) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  document.addEventListener('lgt:chat', (e) => { const d = e.detail || {}; add(String(d.name || 'Khách').slice(0, 20), String(d.text || '').slice(0, 80), !!d.mine); });

  // Phiên 240: danh sách đang online (người thật + người ảo, ghi rõ số ảo).
  const onBtn = box.querySelector('.ch-on'), who = box.querySelector('.ch-who');
  function paintWho() {
    const L = window.LGT || {}, room = L.room, bots = L.virtual ? L.virtual.players() : [];
    const real = room && room.players ? room.players() : [];
    const rows = [[`${(room && room.name && room.name()) || 'Bạn'} (bạn)`, ''], ...real.map((p) => [p.n || 'Khách', '']), ...bots.map((p) => [p.name, `Cấp ${p.lv} · ${p.doing}`])];
    who.textContent = '';
    const head = document.createElement('p'); head.textContent = `Đang online: ${rows.length}${bots.length ? ` (gồm ${bots.length} người chơi ảo do máy điều khiển)` : ''}`; who.appendChild(head);
    for (const [n, info] of rows) { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'); b.textContent = n; s.textContent = info; d.append(b, s); who.appendChild(d); }
  }
  const showWho = (v) => { who.hidden = !v; onBtn.setAttribute('aria-expanded', String(v)); if (v) paintWho(); };
  onBtn.addEventListener('click', () => showWho(who.hidden));

  const open = () => { box.hidden = false; setTimeout(() => input.focus({ preventScroll: true }), 30); };
  const close = () => { box.hidden = true; input.blur(); };
  box.querySelector('.ch-x').addEventListener('click', close);
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim(); if (!v) return;
    if (v.startsWith('/')) {   // Phiên 235: tin bắt đầu bằng "/" là LỆNH — chỉ người gõ thấy, KHÔNG gửi lên phòng, không hiện bong bóng cho ai
      input.value = '';
      const show = (out) => add('Hệ thống', out || 'Lệnh không hợp lệ.', true);
      const L = window.LGT; if (L && L.virtual) { show(L.virtual.command(v)); return; }
      import('./virtualPlayers.js').then((m) => { const vr = (window.LGT && window.LGT.virtual) || m.initVirtual(); show(vr ? vr.command(v) : 'Lệnh chưa dùng được lúc này.'); }).catch(() => show('Lệnh chưa dùng được lúc này.'));   // nạp lười lần đầu gõ lệnh
      return;
    }
    const room = window.LGT && window.LGT.room;
    if (!room) {
      const vr = window.LGT && window.LGT.virtual;
      if (vr && vr.count) { input.value = ''; add('Bạn', v, true); vr.hear(v); return; }
      toast('Chưa kết nối được phòng trò chuyện.', 3000); return;
    }
    const sent = room.say(v);
    if (!sent) toast('Lời nhắn chưa gửi được: đừng kèm đường link hay số điện thoại nhé.', 4200); else { input.value = ''; if (window.LGT.virtual) window.LGT.virtual.hear(v); }
  });
  const chip = document.getElementById('online-tx');
  if (chip && chip.parentElement) { const c = chip.parentElement; c.style.cursor = 'pointer'; c.style.pointerEvents = 'auto'; c.title = 'Xem ai đang online'; c.addEventListener('click', () => { open(); showWho(true); }); }
  return { open, close, toggle: () => (box.hidden ? open() : close()), get isOpen() { return !box.hidden; } };
}
