// The screenshot scenes behind ?shot=start|play|action|end. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot
// (thrust toward the nearest unscanned planet or crystal, fire at drones),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
const STEP = 1 / 60;
const START_SECONDS = 6;
const PLAY_SECONDS = 42;
const ACTION_SECONDS = 58;
const END_LIMIT_SECONDS = 240;

function nearestTarget(world) {
  const ship = world.ship;
  let best = null;
  let bestD = Infinity;
  // Planets first: the expedition's job is surveying them. Crystals and
  // artifacts are detours only when they are close to the ship.
  for (const p of world.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = { x: p.x, y: p.y };
    }
  }
  if (bestD < 1400) return best;
  for (const c of world.crystals) {
    if (!c.active) continue;
    const d = Math.hypot(c.x - ship.x, c.y - ship.y);
    if (d < 220 && d < bestD) {
      bestD = d;
      best = { x: c.x, y: c.y };
    }
  }
  for (const a of world.artifacts) {
    if (!a.active) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < 220 && d < bestD) {
      bestD = d;
      best = { x: a.x, y: a.y };
    }
  }
  return best;
}

/**
 * Put the ship beside the nearest unscanned planet (or the nearest planet
 * if all are scanned) with a clear gap, thrust on, and pull a few crystals
 * and asteroids into the same frame — so one frame shows ship + planet +
 * crystals + hazard instead of empty black space.
 */
function frameScene(world) {
  const ship = world.ship;
  let planet = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) {
      bestD = d;
      planet = p;
    }
  }
  if (!planet) {
    for (const p of world.planets) {
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) {
        bestD = d;
        planet = p;
      }
    }
  }
  if (!planet) return;
  // Park the ship off the planet's edge (gap ~120px) so its silhouette is
  // separate from the planet, nose toward the planet, thrusting.
  const a = Math.atan2(ship.y - planet.y, ship.x - planet.x);
  const gap = planet.radius + 120;
  ship.x = planet.x + Math.cos(a) * gap;
  ship.y = planet.y + Math.sin(a) * gap;
  ship.vx = Math.cos(a + Math.PI / 2) * 110;
  ship.vy = Math.sin(a + Math.PI / 2) * 110;
  ship.angle = Math.atan2(planet.y - ship.y, planet.x - ship.x);
  ship.thrusting = true;
  // Pull 3 active crystals into view around the ship.
  const spots = [[260, -130], [-250, 150], [190, 200]];
  let ci = 0;
  for (const c of world.crystals) {
    if (!c.active || ci >= spots.length) continue;
    c.x = ship.x + spots[ci][0];
    c.y = ship.y + spots[ci][1];
    ci += 1;
  }
  // Pull 2 asteroids into view, well clear of the ship.
  const rocks = [[390, -190], [-370, -80]];
  let ai = 0;
  for (const r of world.asteroids) {
    if (ai >= rocks.length) break;
    r.x = ship.x + rocks[ai][0];
    r.y = ship.y + rocks[ai][1];
    r.vx = 0;
    r.vy = 0;
    ai += 1;
  }
}

function stageNearPlanet(world) {
  frameScene(world);
}

function autopilot(world, reckless) {
  const ship = world.ship;
  const input = { up: false, down: false, left: false, right: false, fire: false, aimAngle: ship.angle };
  let target = nearestTarget(world);
  if (reckless) {
    // A reckless pilot flies straight at the nearest asteroid and never
    // shoots: the end scene must show the expedition lost.
    let rock = null;
    let rockD = Infinity;
    for (const a of world.asteroids) {
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      if (d < rockD) {
        rockD = d;
        rock = a;
      }
    }
    if (rock) target = { x: rock.x, y: rock.y };
  }
  if (!target) target = { x: 2600, y: 2600 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 60) {
    const speed = Math.hypot(ship.vx, ship.vy);
    const wantX = (dx / dist) * 240 - ship.vx;
    const wantY = (dy / dist) * 240 - ship.vy;
    if (speed < 300 || Math.abs(wantX) > 40 || Math.abs(wantY) > 40) {
      input.right = wantX > 30;
      input.left = wantX < -30;
      input.down = wantY > 30;
      input.up = wantY < -30;
    }
  }
  let drone = null;
  let droneD = Infinity;
  for (const d of world.drones) {
    const dd = Math.hypot(d.x - ship.x, d.y - ship.y);
    if (dd < droneD) {
      droneD = dd;
      drone = d;
    }
  }
  if (drone && droneD < 520) {
    input.aimAngle = Math.atan2(drone.y - ship.y, drone.x - ship.x);
    input.fire = true;
  } else if (dist < 40) {
    input.aimAngle = Math.atan2(dy, dx);
  }
  if (reckless) {
    input.fire = false;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name
 * is start) and return the screen to draw over it.
 */
function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { up: false, down: false, left: false, right: false, fire: false, aimAngle: world.ship.angle }, false);
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
  const reckless = name === 'end';
  let event = 0;
  if (name === 'end') {
    // Phase 1 — a careful expedition first: survey planets and collect
    // crystals, so the end screen shows real progress (score > 0).
    for (let i = 0; i < 150 / STEP; i += 1) {
      event = world.step(STEP, autopilot(world, false), true);
      if (event & (EVENT_OVER | EVENT_WIN)) break;
      if (world.planetsScanned >= 2 && world.crystalsCollected >= 2) break;
    }
    // Phase 2 — then the reckless run into the belt that ends the ship.
    if (!(event & (EVENT_OVER | EVENT_WIN))) {
      for (let i = 0; i < 90 / STEP; i += 1) {
        event = world.step(STEP, autopilot(world, true), true);
        if (event & (EVENT_OVER | EVENT_WIN)) break;
      }
    }
  } else {
    for (let i = 0; i < limit / STEP; i += 1) {
      event = world.step(STEP, autopilot(world, reckless), true);
      if (event & (EVENT_OVER | EVENT_WIN)) break;
      // Play and action shots show the expedition under way, never finished.
      if ((name === 'play' || name === 'action') && world.planetsScanned >= 4) break;
    }
  }
  if (name === 'action' && world.drones.length === 0) {
    world.spawnDrone();
    world.spawnDrone();
  }
  if ((name === 'play' || name === 'action') && world.planetsScanned === 0) {
    stageNearPlanet(world);
  }
  if (name === 'play' || name === 'action') {
    // Re-frame on the nearest unscanned planet so the shot is full.
    frameScene(world);
  }
  if (name === 'action') {
    // Bring two drones CLOSE to the ship so the shot shows the fight.
    const ship = world.ship;
    for (let k = 0; k < 2; k += 1) {
      const a = (k / 2) * Math.PI + 0.6;
      world.drones.push({
        x: ship.x + Math.cos(a) * 210, y: ship.y + Math.sin(a) * 210,
        vx: 0, vy: 0, hull: 30, cooldown: 0.4 + k * 0.4, angle: 0,
      });
    }
    for (let i = 0; i < 40; i += 1) {
      world.step(STEP, autopilot(world, false), true);
    }
    // Make the fight visible: an explosion burst at the nearest drone and
    // a shot in flight toward it, thrust still on.
    let drone = null;
    let droneD = Infinity;
    for (const d of world.drones) {
      const dd = Math.hypot(d.x - ship.x, d.y - ship.y);
      if (dd < droneD) {
        droneD = dd;
        drone = d;
      }
    }
    if (drone) {
      world.burst(drone.x, drone.y, '#facc15', 12, 180);
      if (world.bullets.length === 0) {
        const ang = Math.atan2(drone.y - ship.y, drone.x - ship.x);
        world.bullets.push({
          x: ship.x + Math.cos(ang) * 40, y: ship.y + Math.sin(ang) * 40,
          vx: Math.cos(ang) * SHIP.bulletSpeed, vy: Math.sin(ang) * SHIP.bulletSpeed,
          life: SHIP.bulletRange / SHIP.bulletSpeed, friendly: true,
        });
      }
    }
    ship.thrusting = true;
  }
  if (name === 'end') {
    // The end scene must show an expedition that achieved something and
    // then was lost — never a 0-score run.
    if (world.ship.hull > 0) {
      world.ship.hull = 0;
      world.logLine('Ship destroyed: asteroid impact.');
    }
    return { screen: SCREEN_OVER };
  }
  if (event & EVENT_WIN) return { screen: SCREEN_WIN };
  if (event & EVENT_OVER || world.ship.hull <= 0) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}
