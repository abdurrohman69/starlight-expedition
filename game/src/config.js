// Starlight Expedition: tuning constants for the whole game.
// One place for every number a designer would tweak: the world, the ship,
// the hazards, the rewards and the win condition.
const WORLD = {
  size: 5200,
  centre: 2600,
  starRadius: 170,
  starKillRadius: 210,
};

const SHIP = {
  radius: 14,
  thrust: 460,
  maxSpeed: 340,
  drag: 0.55,
  turnRate: 0,
  maxHull: 100,
  maxFuel: 100,
  fuelBurn: 7,
  fireCooldown: 0.22,
  bulletSpeed: 620,
  bulletRange: 520,
  scanRadius: 190,
  scanTime: 1.6,
  pickupRadius: 30,
};

const PLANETS = [
  { name: 'AUREL', orbit: 620, radius: 52, speed: 0.021, colour: '#e07840', land: 'Ember deserts, glass dunes' },
  { name: 'BREKKA', orbit: 980, radius: 38, speed: 0.016, colour: '#7fb069', land: 'Fungal forests, spore seas' },
  { name: 'CYNDRAL', orbit: 1380, radius: 64, speed: 0.012, colour: '#4ea8de', land: 'Ocean world, storm belts' },
  { name: 'DAVOS', orbit: 1780, radius: 44, speed: 0.009, colour: '#c9a227', land: 'Ringed gas giant, ice moons' },
  { name: 'NIMBUS', orbit: 2180, radius: 30, speed: 0.007, colour: '#9b7ede', land: 'Frozen ammonia plains' },
];

const REWARDS = {
  crystalFuel: 25,
  crystalCredit: 40,
  crystalRepair: 20,
  crystalScore: 10,
  droneKill: 50,
  planetScan: 150,
  artifact: 300,
  winBonus: 500,
};

const HAZARDS = {
  asteroidCount: 46,
  asteroidMinRadius: 12,
  asteroidMaxRadius: 34,
  asteroidMaxSpeed: 55,
  droneInterval: 14,
  droneMax: 5,
  droneHull: 30,
  droneSpeed: 150,
  droneFireRange: 380,
  droneFireCooldown: 1.6,
  droneBulletSpeed: 260,
  collisionDamage: 14,
  starDamage: 30,
};

const ECONOMY = {
  crystalsPerCluster: 5,
  clusters: 9,
  artifacts: 3,
};

const VIEW = {
  width: 1280,
  height: 720,
  minimapSize: 168,
  logLines: 6,
};
