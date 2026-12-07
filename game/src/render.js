// Starlight Expedition: everything drawn on the canvas — the star system,
// the ship, the hazards, the HUD (fuel, hull, score, credits), the minimap,
// the expedition log, and the title / game-over / victory screens.
const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_OVER = 'over';
const SCREEN_WIN = 'win';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function bar(ctx, x, y, w, h, frac, colour, label, text) {
  ctx.fillStyle = 'rgba(2, 8, 23, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

function drawShip(ctx, x, y, angle, invulnerable, time, thrusting, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  if (thrusting) {
    // Orange thrust flame flickering behind the ship.
    const flick = 1 + 0.25 * Math.sin(time * 31) + 0.12 * Math.sin(time * 57);
    const len = 26 * s * flick;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-14 * s, -7 * s);
    ctx.lineTo(-14 * s - len, 0);
    ctx.lineTo(-14 * s, 7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-14 * s, -3.5 * s);
    ctx.lineTo(-14 * s - len * 0.55, 0);
    ctx.lineTo(-14 * s, 3.5 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32 * s, 0);
  ctx.lineTo(-18 * s, -20 * s);
  ctx.lineTo(-9 * s, 0);
  ctx.lineTo(-18 * s, 20 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(4 * s, 0, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.angle);
  ctx.fillStyle = `rgb(${Math.floor(120 * a.shade)}, ${Math.floor(113 * a.shade)}, ${Math.floor(108 * a.shade)})`;
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i += 1) {
    const ang = (i / n) * Math.PI * 2;
    const r = a.radius * (0.78 + 0.22 * Math.sin(ang * 3 + a.radius));
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, world, w, h) {
  const size = VIEW.minimapSize;
  const x = w - size - 14;
  const y = 14;
  const scale = size / WORLD.size;
  ctx.fillStyle = 'rgba(2, 8, 23, 0.78)';
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size, size);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(x + WORLD.centre * scale, y + WORLD.centre * scale, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    ctx.fillStyle = p.scanned ? p.colour : '#94a3b8';
    ctx.beginPath();
    ctx.arc(x + p.x * scale, y + p.y * scale, p.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const art of world.artifacts) {
    if (!art.active) continue;
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(x + art.x * scale - 2, y + art.y * scale - 2, 4, 4);
  }
  ctx.fillStyle = '#4ade80';
  for (const c of world.crystals) {
    if (c.active) ctx.fillRect(x + c.x * scale - 1, y + c.y * scale - 1, 2, 2);
  }
  const ship = world.ship;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(x + ship.x * scale, y + ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STAR CHART', x, y + size + 15);
}

function drawLog(ctx, world, w, h) {
  const lines = world.log.slice(-VIEW.logLines);
  const panelW = 560;
  const panelH = 22 + lines.length * 17;
  const x = 14;
  const y = h - panelH - 14;
  ctx.fillStyle = 'rgba(2, 8, 23, 0.72)';
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.strokeRect(x + 0.5, y + 0.5, panelW, panelH);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('EXPEDITION LOG', x + 10, y + 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  lines.forEach((line, i) => {
    ctx.fillText(line.length > 78 ? line.slice(0, 78) + '…' : line, x + 10, y + 36 + i * 17);
  });
}

function drawHud(ctx, world, w, h) {
  const ship = world.ship;
  ctx.fillStyle = 'rgba(2, 8, 23, 0.72)';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STARLIGHT EXPEDITION', 14, 24);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(world.objective, 14, 44);
  bar(ctx, 330, 12, 180, 18, ship.fuel / SHIP.maxFuel, ship.fuel < 25 ? '#ef4444' : '#4ade80', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 330, 34, 180, 18, ship.hull / SHIP.maxHull, ship.hull < 30 ? '#ef4444' : '#38bdf8', 'HULL', `${Math.ceil(ship.hull)}`);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${world.score}`, 530, 24);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`◈ ${world.credits} credits`, 530, 44);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`◆ ${world.crystalsCollected} crystals   ☄ ${world.dronesDestroyed} drones down`, 660, 24);
  drawMinimap(ctx, world, w, h);
  drawLog(ctx, world, w, h);
  const scanning = world.scanning;
  if (scanning) {
    const cx = w / 2;
    const cy = h - 170;
    ctx.fillStyle = 'rgba(2, 8, 23, 0.78)';
    ctx.fillRect(cx - 150, cy - 16, 300, 32);
    ctx.strokeStyle = '#4ea8de';
    ctx.strokeRect(cx - 150.5, cy - 16.5, 300, 32);
    ctx.fillStyle = '#4ea8de';
    ctx.fillRect(cx - 140, cy - 6, 280 * clamp(scanning.scanProgress, 0, 1), 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${scanning.name}…`, cx, cy - 22);
  }
  if (ship.fuel <= 0) {
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ FUEL EMPTY — FIND A GREEN CRYSTAL', w / 2, 84);
  }
}

function drawWorld(ctx, world, cam, w, h, time) {
  ctx.fillStyle = '#04071a';
  ctx.fillRect(0, 0, w, h);
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * s.twinkle + s.phase);
    ctx.fillStyle = `rgba(226, 232, 240, ${tw.toFixed(2)})`;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  const sunX = WORLD.centre - cam.x;
  const sunY = WORLD.centre - cam.y;
  const grad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, WORLD.starRadius * 2.4);
  grad.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
  grad.addColorStop(0.35, 'rgba(249, 115, 22, 0.45)');
  grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, WORLD.starRadius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(sunX, sunY, WORLD.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(sunX - WORLD.starRadius * 0.25, sunY - WORLD.starRadius * 0.25, WORLD.starRadius * 0.55, 0, Math.PI * 2);
  ctx.fill();

  for (const p of world.planets) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of world.planets) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(px, py, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.arc(px - p.radius * 0.25, py - p.radius * 0.2, p.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.scanned ? '#4ade80' : 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, p.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name + (p.scanned ? ' ✓' : ''), px, py - p.radius - 10);
    if (!p.scanned) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('fly close to scan', px, py + p.radius + 16);
    }
  }

  for (const a of world.asteroids) {
    const ax = a.x - cam.x;
    const ay = a.y - cam.y;
    if (ax < -60 || ax > w + 60 || ay < -60 || ay > h + 60) continue;
    drawAsteroid(ctx, { ...a, x: ax, y: ay });
  }

  for (const c of world.crystals) {
    if (!c.active) continue;
    const cx = c.x - cam.x;
    const cy = c.y - cam.y + Math.sin(c.bob) * 3;
    if (cx < -20 || cx > w + 20 || cy < -20 || cy > h + 20) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.strokeRect(-6.5, -6.5, 13, 13);
    ctx.restore();
  }

  for (const art of world.artifacts) {
    if (!art.active) continue;
    const ax = art.x - cam.x;
    const ay = art.y - cam.y + Math.sin(art.bob) * 3;
    if (ax < -20 || ax > w + 20 || ay < -20 || ay > h + 20) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e879f9';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 0.5);
    ctx.restore();
    // Label the mystery marker so it reads as a goal, not a glitch.
    ctx.save();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText('ARTIFACT ?', ax, ay + 30);
    ctx.fillStyle = '#e879f9';
    ctx.fillText('ARTIFACT ?', ax, ay + 30);
    ctx.restore();
  }

  for (const d of world.drones) {
    const dx = d.x - cam.x;
    const dy = d.y - cam.y;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(d.angle);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -9);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(dx - 12, dy - 20, 24 * clamp(d.hull / 30, 0, 1), 3);
  }

  for (const b of world.bullets) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(b.x - cam.x, b.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of world.enemyBullets) {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(b.x - cam.x, b.y - cam.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  const ship = world.ship;
  drawShip(ctx, ship.x - cam.x, ship.y - cam.y, ship.angle, ship.invulnerable, time, ship.thrusting);
}

function drawTitle(ctx, world, w, h, time) {
  // Fixed camera (no drift): the cover must frame the same way every time,
  // with the bottom-right planet fully inside the frame.
  const cam = { x: WORLD.centre - w / 2, y: WORLD.centre - h / 2 + 40 };
  drawWorld(ctx, world, cam, w, h, time);
  // Darken the star behind the title so white/yellow text reads on it.
  const sunX = WORLD.centre - cam.x;
  const sunY = WORLD.centre - cam.y;
  const dim = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, 340);
  dim.addColorStop(0, 'rgba(2, 8, 23, 0.72)');
  dim.addColorStop(0.6, 'rgba(2, 8, 23, 0.55)');
  dim.addColorStop(1, 'rgba(2, 8, 23, 0)');
  ctx.fillStyle = dim;
  ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
  ctx.fillStyle = 'rgba(2, 8, 23, 0.42)';
  ctx.fillRect(0, 0, w, h);
  // Heavy black outline under every centre line: readable over any planet.
  function titleText(text, x, y, font, fill) {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }
  titleText('STARLIGHT', w / 2, 210, 'bold 64px system-ui, sans-serif', '#fde047');
  titleText('EXPEDITION', w / 2, 280, 'bold 64px system-ui, sans-serif', '#e2e8f0');
  titleText('Chart a living star system. Survey five planets. Recover the lost artifacts.', w / 2, 322, '20px system-ui, sans-serif', '#7dd3fc');
  titleText('WASD / arrows — thrust      Mouse — aim      Click / Space — fire', w / 2, 392, '16px system-ui, sans-serif', '#e2e8f0');
  titleText('Collect crystals for fuel, credits and repairs. Dodge asteroids. Beware the drones.', w / 2, 420, '16px system-ui, sans-serif', '#e2e8f0');
  titleText('Fly close to a planet to scan it. Do not fly into the star.', w / 2, 448, '16px system-ui, sans-serif', '#e2e8f0');
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  ctx.strokeText('▶  CLICK OR PRESS ENTER TO LAUNCH', w / 2, 520);
  ctx.fillStyle = `rgba(74, 222, 128, ${pulse.toFixed(2)})`;
  ctx.fillText('▶  CLICK OR PRESS ENTER TO LAUNCH', w / 2, 520);
  titleText('An original game — no network, no downloads, just this star system.', w / 2, 680, '13px system-ui, sans-serif', '#94a3b8');
  // A survey ship with thrust flame in front of the star, plus crystals:
  // the cover itself should read as an exploration game.
  drawShip(ctx, 905, 545, -0.45, 0, time, true, 1.5);
  for (const [cx, cy, col] of [[815, 470, '#4ade80'], [985, 585, '#fbbf24'], [845, 610, '#38bdf8']]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = col;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-8.5, -8.5, 17, 17);
    ctx.restore();
  }
}

function drawEnd(ctx, world, w, h, won) {
  ctx.fillStyle = 'rgba(2, 8, 23, 0.84)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#4ade80' : '#f87171';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(won ? 'EXPEDITION COMPLETE' : 'SHIP LOST', w / 2, 240);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  if (won) {
    ctx.fillText('Every planet surveyed. The artifacts are home. The stars are yours.', w / 2, 290);
  } else {
    ctx.fillText('Your ship is gone, but the log survives. The system waits for the next pilot.', w / 2, 290);
  }
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${world.score}`, w / 2, 350);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`Planets surveyed ${world.planetsScanned}/5   ·   Artifacts ${world.artifactsFound}/3   ·   Crystals ${world.crystalsCollected}   ·   Drones destroyed ${world.dronesDestroyed}   ·   Credits ${world.credits}`, w / 2, 392);
  const last = world.log.slice(-4);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  last.forEach((line, i) => ctx.fillText(line, w / 2, 440 + i * 22));
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  ctx.fillStyle = `rgba(74, 222, 128, ${pulse.toFixed(2)})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', w / 2, 560);
}

function cameraFor(world, w, h) {
  const ship = world.ship;
  return {
    x: clamp(ship.x - w / 2, 0, WORLD.size - w),
    y: clamp(ship.y - h / 2, 0, WORLD.size - h),
  };
}

function render(ctx, world, screen, w, h, time) {
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world, w, h, time);
    return;
  }
  const cam = cameraFor(world, w, h);
  drawWorld(ctx, world, cam, w, h, time);
  drawHud(ctx, world, w, h);
  if (screen === SCREEN_OVER) drawEnd(ctx, world, w, h, false);
  if (screen === SCREEN_WIN) drawEnd(ctx, world, w, h, true);
}
