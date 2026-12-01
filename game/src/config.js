// Starlight Salvage: every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, deckY: 692 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const DRONE = {
  width: 56,
  height: 34,
  speed: 520,
  /** Vertical band the drone may fly in, measured from the top of the field. */
  minY: 470,
  maxY: 652,
  fireInterval: 0.24,
  surgeFireInterval: 0.09,
  invulnerable: 2.0,
};

export const LIVES = 3;

export const BOLT = {
  width: 6,
  height: 18,
  speed: 780,
};

/** Enemy kinds, each with its own shape, speed, health and points. */
export const MITE = { size: 30, speed: 140, speedPerWave: 14, hp: 1, points: 10 };
export const SPINNER = { size: 36, speed: 175, speedPerWave: 18, hp: 1, points: 25, weave: 45 };
export const HULK = { size: 64, speed: 78, speedPerWave: 7, hp: 3, points: 60 };
export const SURGE_CELL = { size: 30, speed: 110, points: 50, rapidSeconds: 5 };

/** A wave is a budget of scrap plus the mix that may appear in it. */
export const WAVE = {
  baseBudget: 8,
  budgetPerWave: 4,
  spinnerFromWave: 2,
  hulkFromWave: 3,
  spawnInterval: 0.9,
  intervalScale: 0.95,
  minInterval: 0.35,
  betweenWaves: 2.6,
  maxWave: 99,
};

/** Combo: every 4 chained kills raise the multiplier by one, up to x5. */
export const COMBO = { killsPerStep: 4, maxMultiplier: 5, pointBlankRange: 210 };

export const POOL_SIZE = 96;

export const PALETTE = {
  space: '#0a0e1a',
  nebulaA: '#1c2b52',
  nebulaB: '#3a1c4d',
  star: '#dfe8ff',
  deck: '#232c42',
  deckStripe: '#f2c94c',
  drone: '#57e6c9',
  droneTrim: '#f4f7ff',
  bolt: '#ffe066',
  mite: '#ff7a59',
  spinner: '#c77dff',
  hulk: '#ff5470',
  surge: '#ffd94d',
  particle: '#9fb4ff',
  panel: '#141a2c',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff5470',
  good: '#57e6c9',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best salvage total is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
