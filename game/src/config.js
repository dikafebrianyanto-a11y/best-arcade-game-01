// SENJA ORBIT — every tuning number, colour and label in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const PLANET = {
  x: 640,
  y: 360,
  radius: 46,
  /** Distance from the planet centre where the cannon rides its orbit ring. */
  orbit: 84,
  /** How close to the planet a kill must be to pay the close-call bonus. */
  closeRadius: 190,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const CANNON = {
  /** Bullets a second at base fire rate. */
  fireInterval: 0.16,
  bulletSpeed: 640,
  bulletRadius: 4,
  /** Radians per second the cannon turns toward the mouse or the arrow keys. */
  turnSpeed: 9,
};

export const SHIELDS = 3;

/** One entry per foe kind: hit points, size, speed, score and colour. */
export const FOES = {
  ember:    { hp: 1, radius: 14, speed: 68,  score: 10, color: '#ff9a3d', core: '#ffd23d' },
  dart:     { hp: 1, radius: 10, speed: 150, score: 20, color: '#37e0d8', core: '#b8fff9' },
  splitter: { hp: 2, radius: 20, speed: 46,  score: 30, color: '#c86bff', core: '#e9c2ff' },
  bulwark:  { hp: 4, radius: 27, speed: 33,  score: 50, color: '#ff5d7a', core: '#ffc2cf' },
};

/** Which foe kinds may appear from which wave on. */
export const FOE_UNLOCK = { ember: 1, dart: 2, splitter: 3, bulwark: 4 };
/** Relative spawn weight of each kind once unlocked. */
export const FOE_WEIGHT = { ember: 10, dart: 7, splitter: 5, bulwark: 3 };

export const WAVE = {
  /** Foes in wave n (before the wave-clear bonus). */
  count: (n) => 8 + 4 * n,
  /** Seconds between spawns at the start of wave n. */
  interval: (n) => Math.max(0.35, 0.8 - 0.05 * (n - 1)),
  /** Speed multiplier for wave n. */
  speed: (n) => 1 + 0.06 * (n - 1),
  /** Seconds of quiet between one wave's last foe and the next wave's banner. */
  lull: 2.6,
  /** Bonus points for clearing wave n. */
  clearBonus: (n) => 100 * n,
};

export const COMBO = {
  /** Seconds a kill stays "recent" for the combo chain. */
  window: 2.5,
  /** Extra multiplier per chained kill, capped. */
  perKill: 0.1,
  maxBonus: 1.0,
};

export const POWERUP = {
  /** Chance a kill drops a power-up capsule. */
  dropChance: 0.12,
  radius: 13,
  /** Seconds a capsule drifts before it fades out. */
  lifetime: 9,
  spreadSeconds: 12,
  rapidSeconds: 10,
};

export const PARTICLES = { max: 420, sparkLife: 0.55, ringLife: 0.4 };

export const PALETTE = {
  spaceTop: '#070b1d',
  spaceBottom: '#160a2e',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 140, 0.16)',
  nebulaC: 'rgba(220, 90, 60, 0.10)',
  star: '#dfe8ff',
  planet: '#2e7d5b',
  planetDark: '#17503a',
  planetLight: '#7ed6a8',
  planetGlow: 'rgba(90, 220, 160, 0.35)',
  orbitRing: 'rgba(150, 190, 255, 0.28)',
  cannon: '#e8ecf4',
  cannonAccent: '#ffb02e',
  bullet: '#ffe9a8',
  text: '#f2f5ff',
  muted: '#9aa7c4',
  panel: 'rgba(10, 16, 36, 0.72)',
  danger: '#ff5d5d',
  gold: '#ffd23d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'senja-orbit.best';
