// Starlight Expedition: the game loop. Owns the canvas, the screen state
// (title, play, over, win), the frame timer and the screenshot hook:
// ?shot=start|play|action|end stages a real scene, ?seed=N picks the system,
// and window.__shotReady tells the screenshot tool the frame is ready.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') || '1';
const seed = hashSeed(seedText);
const shotName = params.get('shot');
const world = new World(seed);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let shotReady = false;
let lastStatus = '';

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  if (text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

function startGame() {
  world.reset();
  screen = SCREEN_PLAY;
  announce('Expedition launched. Survey the planets.');
}

function markShotReady() {
  if (!shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const w = canvas.width;
  const h = canvas.height;
  const time = now / 1000;

  if (shotName) {
    // Screenshot mode: the scene is already staged; draw it once and stop.
    render(ctx, world, screen, w, h, time);
    markShotReady();
    return;
  }

  if (screen === SCREEN_TITLE) {
    world.step(dt, { up: false, down: false, left: false, right: false, fire: false, aimAngle: world.ship.angle }, false);
    render(ctx, world, screen, w, h, time);
    announce('Starlight Expedition. Press Enter or click to launch.');
  } else if (screen === SCREEN_PLAY) {
    input.updateAim(world.ship, w, h);
    const event = world.step(dt, input, false);
    render(ctx, world, screen, w, h, time);
    announce(`${world.objective} Score ${world.score}. Hull ${Math.ceil(world.ship.hull)}. Fuel ${Math.ceil(world.ship.fuel)}.`);
    if (event & EVENT_OVER) screen = SCREEN_OVER;
    else if (event & EVENT_WIN) screen = SCREEN_WIN;
  } else {
    render(ctx, world, screen, w, h, time);
    announce(screen === SCREEN_WIN
      ? `Expedition complete. Final score ${world.score}. Press R to fly again.`
      : `Ship lost. Final score ${world.score}. Press R to fly again.`);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (screen === SCREEN_TITLE && (event.code === 'Enter' || event.code === 'Space')) {
    event.preventDefault();
    startGame();
  } else if ((screen === SCREEN_OVER || screen === SCREEN_WIN) && event.code === 'KeyR') {
    startGame();
  }
});
canvas.addEventListener('mousedown', () => {
  if (screen === SCREEN_TITLE) startGame();
  else if (screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
});

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  // Draw one staged frame right away (no requestAnimationFrame: a
  // background tab never fires it) so the screenshot tool can read it.
  frame(performance.now());
} else {
  requestAnimationFrame(frame);
}
