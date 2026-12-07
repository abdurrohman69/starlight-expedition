// Starlight Expedition: keyboard, mouse and touch input, reduced to one
// plain object the world steps with: thrust directions, an aim angle and fire.
function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    fire: false, aimAngle: 0,
    mouseX: 0, mouseY: 0,
  };
  let touchActive = false;
  let touchX = 0;
  let touchY = 0;
  let mouseDown = false;

  function refresh() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.fire = keys.has('Space') || mouseDown || touchActive;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    refresh();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
    refresh();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouseDown = true;
      refresh();
    }
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
    refresh();
  });

  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const t = event.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchX = t.clientX - rect.left;
    touchY = t.clientY - rect.top;
    touchActive = true;
    refresh();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const t = event.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchX = t.clientX - rect.left;
    touchY = t.clientY - rect.top;
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    touchActive = false;
    refresh();
  });

  // Aim follows the mouse (or the touch point); touch also steers the ship
  // toward the finger, so the game is playable with one hand.
  input.updateAim = function updateAim(ship, w, h) {
    const camX = Math.max(0, Math.min(5200 - w, ship.x - w / 2));
    const camY = Math.max(0, Math.min(5200 - h, ship.y - h / 2));
    const aimX = touchActive ? touchX : input.mouseX;
    const aimY = touchActive ? touchY : input.mouseY;
    input.aimAngle = Math.atan2(aimY + camY - ship.y, aimX + camX - ship.x);
    if (touchActive) {
      const dx = aimX - w / 2;
      const dy = aimY - h / 2;
      if (Math.hypot(dx, dy) > 24) {
        input.up = dy < -24;
        input.down = dy > 24;
        input.left = dx < -24;
        input.right = dx > 24;
      }
    }
  };

  return input;
}
