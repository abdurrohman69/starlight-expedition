// Starlight Expedition: the world. One star system, generated from a seed:
// a burning star, five planets on their orbits, an asteroid belt, crystal
// clusters, three lost artifacts and the drones that guard them. The step
// function moves everything one tick and answers with what happened.
const EVENT_OVER = 1;
const EVENT_WIN = 2;
const KIND_CRYSTAL = 'crystal';
const KIND_ARTIFACT = 'artifact';

const CRYSTAL_TYPES = [
  { kind: 'fuel', colour: '#4ade80', label: 'Fuel crystal' },
  { kind: 'credit', colour: '#fbbf24', label: 'Credit shard' },
  { kind: 'repair', colour: '#38bdf8', label: 'Nanite cluster' },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlanet(def, angle) {
  return {
    name: def.name,
    orbit: def.orbit,
    radius: def.radius,
    speed: def.speed,
    colour: def.colour,
    land: def.land,
    angle,
    x: WORLD.centre + Math.cos(angle) * def.orbit,
    y: WORLD.centre + Math.sin(angle) * def.orbit,
    scanned: false,
    scanProgress: 0,
  };
}

function scatter(rng, count, minR, maxR, avoidStar) {
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, minR, maxR);
    const x = WORLD.centre + Math.cos(angle) * radius;
    const y = WORLD.centre + Math.sin(angle) * radius;
    if (avoidStar && distance(x, y, WORLD.centre, WORLD.centre) < WORLD.starKillRadius + 120) continue;
    points.push({ x, y });
  }
  return points;
}

class World {
  constructor(seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const rng = makeRng(this.seed);
    this.rng = rng;
    this.time = 0;
    this.won = false;
    this.score = 0;
    this.credits = 0;
    this.fuelCollected = 0;
    this.crystalsCollected = 0;
    this.dronesDestroyed = 0;
    this.planetsScanned = 0;
    this.artifactsFound = 0;
    this.nextDroneAt = 12;
    this.log = [];
    this.logLine('Expedition launched. Survey 5 planets, recover 3 artifacts.');
    this.logLine('WASD/arrows thrust · Mouse aim · Click/Space fire.');

    this.ship = {
      x: WORLD.centre + 620, y: WORLD.centre - 620,
      vx: 0, vy: 0, angle: Math.PI * 0.75,
      hull: SHIP.maxHull, fuel: SHIP.maxFuel,
      cooldown: 0, invulnerable: 0,
    };

    this.planets = PLANETS.map((def, i) => makePlanet(def, (i / PLANETS.length) * Math.PI * 2 + rng() * 0.8));
    this.asteroids = scatter(rng, HAZARDS.asteroidCount, 420, 2350, true).map((p) => ({
      x: p.x, y: p.y,
      radius: range(rng, HAZARDS.asteroidMinRadius, HAZARDS.asteroidMaxRadius),
      vx: range(rng, -HAZARDS.asteroidMaxSpeed, HAZARDS.asteroidMaxSpeed),
      vy: range(rng, -HAZARDS.asteroidMaxSpeed, HAZARDS.asteroidMaxSpeed),
      spin: range(rng, -0.8, 0.8), angle: rng() * Math.PI * 2,
      shade: 0.55 + rng() * 0.45,
    }));

    this.crystals = [];
    const clusters = scatter(rng, ECONOMY.clusters, 500, 2250, true);
    for (const c of clusters) {
      for (let i = 0; i < ECONOMY.crystalsPerCluster; i += 1) {
        const type = pick(rng, CRYSTAL_TYPES);
        this.crystals.push({
          x: c.x + range(rng, -90, 90), y: c.y + range(rng, -90, 90),
          kind: KIND_CRYSTAL, type: type.kind, colour: type.colour, label: type.label,
          radius: 9, active: true, bob: rng() * Math.PI * 2,
        });
      }
    }

    this.artifacts = scatter(rng, ECONOMY.artifacts, 700, 2100, true).map((p, i) => ({
      x: p.x, y: p.y, kind: KIND_ARTIFACT, radius: 13, active: true,
      name: ['VOYAGER RELIC', 'FIRST SIGNAL', 'SLEEPER PROBE'][i % 3],
      bob: rng() * Math.PI * 2,
    }));

    this.drones = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.stars = [];
    for (let i = 0; i < 260; i += 1) {
      this.stars.push({
        x: rng() * WORLD.size, y: rng() * WORLD.size,
        size: range(rng, 0.6, 2.2), twinkle: range(rng, 0.5, 2.5), phase: rng() * Math.PI * 2,
      });
    }
  }

  logLine(text) {
    const clock = Math.floor(this.time);
    const stamp = `${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`;
    this.log.push(`[${stamp}] ${text}`);
    if (this.log.length > 40) this.log.shift();
  }

  spawnDrone() {
    const ship = this.ship;
    const angle = this.rng() * Math.PI * 2;
    const dist = range(this.rng, 520, 700);
    const x = Math.max(80, Math.min(WORLD.size - 80, ship.x + Math.cos(angle) * dist));
    const y = Math.max(80, Math.min(WORLD.size - 80, ship.y + Math.sin(angle) * dist));
    this.drones.push({ x, y, vx: 0, vy: 0, hull: HAZARDS.droneHull, cooldown: range(this.rng, 0.5, 1.5), angle: 0 });
    this.logLine('Warning: hostile drone detected.');
  }

  burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const v = range(this.rng, speed * 0.3, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: range(this.rng, 0.3, 0.8), max: 0.8, colour, size: range(this.rng, 1.5, 3.5) });
    }
  }

  damageShip(amount, cause) {
    const ship = this.ship;
    if (ship.invulnerable > 0) return;
    ship.hull -= amount;
    ship.invulnerable = 0.7;
    this.burst(ship.x, ship.y, '#f87171', 10, 160);
    if (ship.hull <= 0) {
      ship.hull = 0;
      this.logLine(`Ship destroyed: ${cause}.`);
    }
  }

  step(dt, input, autopilot) {
    const ship = this.ship;
    this.time += dt;
    if (ship.hull <= 0) return EVENT_OVER;

    for (const p of this.planets) {
      p.angle += p.speed * dt;
      p.x = WORLD.centre + Math.cos(p.angle) * p.orbit;
      p.y = WORLD.centre + Math.sin(p.angle) * p.orbit;
    }

    const thrusting = (input.up || input.down || input.left || input.right) && ship.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const len = Math.hypot(ax, ay) || 1;
      ship.vx += (ax / len) * SHIP.thrust * dt;
      ship.vy += (ay / len) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      const back = Math.atan2(ay, ax) + Math.PI;
      this.particles.push({
        x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
        vx: Math.cos(back) * 90 + range(this.rng, -20, 20), vy: Math.sin(back) * 90 + range(this.rng, -20, 20),
        life: 0.35, max: 0.35, colour: '#fb923c', size: 2.5,
      });
    }
    ship.vx *= Math.exp(-SHIP.drag * dt);
    ship.vy *= Math.exp(-SHIP.drag * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = Math.max(30, Math.min(WORLD.size - 30, ship.x + ship.vx * dt));
    ship.y = Math.max(30, Math.min(WORLD.size - 30, ship.y + ship.vy * dt));
    ship.angle = input.aimAngle;
    ship.cooldown -= dt;
    ship.invulnerable -= dt;

    if (input.fire && ship.cooldown <= 0) {
      ship.cooldown = SHIP.fireCooldown;
      this.bullets.push({
        x: ship.x + Math.cos(ship.angle) * 20, y: ship.y + Math.sin(ship.angle) * 20,
        vx: Math.cos(ship.angle) * SHIP.bulletSpeed + ship.vx,
        vy: Math.sin(ship.angle) * SHIP.bulletSpeed + ship.vy,
        life: SHIP.bulletRange / SHIP.bulletSpeed, friendly: true,
      });
    }

    if (ship.fuel <= 0 && this.time % 1 < dt) {
      this.logLine('Fuel empty — find a green crystal.');
    }

    if (distance(ship.x, ship.y, WORLD.centre, WORLD.centre) < WORLD.starKillRadius) {
      this.damageShip(HAZARDS.starDamage * dt * 2, 'flew into the star');
      if (ship.hull <= 0) return EVENT_OVER;
    }

    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < 0) a.x += WORLD.size;
      if (a.x > WORLD.size) a.x -= WORLD.size;
      if (a.y < 0) a.y += WORLD.size;
      if (a.y > WORLD.size) a.y -= WORLD.size;
      const d = distance(ship.x, ship.y, a.x, a.y);
      if (d < a.radius + SHIP.radius - 2) {
        this.damageShip(HAZARDS.collisionDamage, 'asteroid impact');
        const push = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(push) * 220;
        ship.vy += Math.sin(push) * 220;
        if (ship.hull <= 0) return EVENT_OVER;
      }
    }

    for (const c of this.crystals) {
      if (!c.active) continue;
      c.bob += dt * 2;
      if (distance(ship.x, ship.y, c.x, c.y) < SHIP.pickupRadius + c.radius) {
        c.active = false;
        this.crystalsCollected += 1;
        this.score += REWARDS.crystalScore;
        if (c.type === 'fuel') {
          ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + REWARDS.crystalFuel);
          this.fuelCollected += 1;
          this.logLine(`Fuel crystal +${REWARDS.crystalFuel} fuel.`);
        } else if (c.type === 'credit') {
          this.credits += REWARDS.crystalCredit;
          this.logLine(`Credit shard +${REWARDS.crystalCredit} credits.`);
        } else {
          ship.hull = Math.min(SHIP.maxHull, ship.hull + REWARDS.crystalRepair);
          this.logLine(`Nanite cluster +${REWARDS.crystalRepair} hull.`);
        }
        this.burst(c.x, c.y, c.colour, 8, 120);
      }
    }

    for (const art of this.artifacts) {
      if (!art.active) continue;
      art.bob += dt * 1.5;
      if (distance(ship.x, ship.y, art.x, art.y) < SHIP.pickupRadius + art.radius + 6) {
        art.active = false;
        this.artifactsFound += 1;
        this.score += REWARDS.artifact;
        this.logLine(`Artifact recovered: ${art.name} +${REWARDS.artifact}.`);
        this.burst(art.x, art.y, '#e879f9', 18, 180);
      }
    }

    let scanning = null;
    for (const p of this.planets) {
      if (p.scanned) continue;
      if (distance(ship.x, ship.y, p.x, p.y) < SHIP.scanRadius + p.radius) {
        scanning = p;
        p.scanProgress += dt / SHIP.scanTime;
        if (p.scanProgress >= 1) {
          p.scanned = true;
          this.planetsScanned += 1;
          this.score += REWARDS.planetScan;
          this.logLine(`${p.name} surveyed +${REWARDS.planetScan}.`);
          this.burst(p.x, p.y, p.colour, 14, 200);
        }
      } else {
        p.scanProgress = Math.max(0, p.scanProgress - dt * 0.5);
      }
    }
    this.scanning = scanning && !scanning.scanned ? scanning : null;

    if (this.time >= this.nextDroneAt && this.drones.length < HAZARDS.droneMax) {
      this.nextDroneAt = this.time + HAZARDS.droneInterval;
      this.spawnDrone();
    }

    for (const d of this.drones) {
      const dx = ship.x - d.x;
      const dy = ship.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      d.vx += (dx / dist) * HAZARDS.droneSpeed * dt * 2;
      d.vy += (dy / dist) * HAZARDS.droneSpeed * dt * 2;
      const ds = Math.hypot(d.vx, d.vy);
      if (ds > HAZARDS.droneSpeed) {
        d.vx = (d.vx / ds) * HAZARDS.droneSpeed;
        d.vy = (d.vy / ds) * HAZARDS.droneSpeed;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle = Math.atan2(dy, dx);
      d.cooldown -= dt;
      if (dist < HAZARDS.droneFireRange && d.cooldown <= 0) {
        d.cooldown = HAZARDS.droneFireCooldown;
        this.enemyBullets.push({
          x: d.x + Math.cos(d.angle) * 14, y: d.y + Math.sin(d.angle) * 14,
          vx: Math.cos(d.angle) * HAZARDS.droneBulletSpeed,
          vy: Math.sin(d.angle) * HAZARDS.droneBulletSpeed,
          life: 2.2, friendly: false,
        });
      }
      if (dist < 26) {
        this.damageShip(HAZARDS.collisionDamage, 'drone ram');
        if (ship.hull <= 0) return EVENT_OVER;
      }
    }

    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      for (const d of this.drones) {
        if (d.hull > 0 && distance(b.x, b.y, d.x, d.y) < 16) {
          d.hull -= 10;
          b.life = 0;
          this.burst(b.x, b.y, '#facc15', 5, 100);
          if (d.hull <= 0) {
            this.dronesDestroyed += 1;
            this.score += REWARDS.droneKill;
            this.logLine(`Drone destroyed +${REWARDS.droneKill}.`);
            this.burst(d.x, d.y, '#fb7185', 16, 200);
          }
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.drones = this.drones.filter((d) => d.hull > 0);

    for (const b of this.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (distance(b.x, b.y, ship.x, ship.y) < SHIP.radius) {
        b.life = 0;
        this.damageShip(8, 'drone fire');
        if (ship.hull <= 0) return EVENT_OVER;
      }
    }
    this.enemyBullets = this.enemyBullets.filter((b) => b.life > 0);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (this.won) return EVENT_WIN;
    if (this.planetsScanned >= PLANETS.length && this.artifactsFound >= 1) {
      this.won = true;
      this.score += REWARDS.winBonus;
      this.logLine(`Expedition complete! +${REWARDS.winBonus} bonus.`);
      return EVENT_WIN;
    }
    return 0;
  }

  get objective() {
    if (this.planetsScanned < PLANETS.length) {
      return `Survey planets: ${this.planetsScanned}/${PLANETS.length}  ·  Artifacts: ${this.artifactsFound}/${ECONOMY.artifacts}`;
    }
    return `All planets surveyed — recover an artifact to finish!`;
  }
}
