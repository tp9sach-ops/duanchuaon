// Phiên 238: cưỡi Nhành cây phủ tuyết + điện thoại cầm dọc thì chạm là xoay ngang + thu nhỏ nút chiêu.
import { createSnowRide } from './snowRide.js';
import { enterFullscreen } from './fullscreen.js';

const coarse = window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600;
if (coarse) {
  const st = document.createElement('style'); st.textContent = 'html.phone #hs-bar .hs-b{scale:.82}'; document.head.appendChild(st);
  document.addEventListener('pointerup', async () => {
    if (!window.matchMedia('(orientation: portrait)').matches) return;
    try { await enterFullscreen(); await screen.orientation.lock('landscape'); } catch (_) { /* máy không cho khoá xoay */ }
  }, true);
}

// Chờ board.js bọc xong av.update rồi mới bọc thêm, để chạy SAU nó.
setInterval(() => {
  const LGT = window.LGT, av = LGT && LGT.world && LGT.world.avatar;
  if (!av || !av.__board || av.__snow) return;
  av.__snow = true;
  const snow = createSnowRide(), orig = av.update.bind(av); av.group.add(snow.mesh);
  av.update = (dt) => {
    orig(dt);
    const spear = av.group.getObjectByName('cuoi-thuong'), branch = !!(LGT.loadout && LGT.loadout.hold === 'canh');
    const riding = branch && !!(LGT.board && LGT.board.on) && !!(spear && spear.visible);
    if (branch && spear) spear.visible = false;
    snow.mesh.visible = riding;
    snow.update(av, dt, riding, av.group.position.y - 0.45);
  };
}, 300);
