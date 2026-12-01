// Ember Forge — every tuning number and colour in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Height of the HUD strip at the top; the chutes start just below it. */
export const HUD_HEIGHT = 56;

/** The three forge chutes down which glowing ingots slide. */
export const CHUTES = [300, 640, 980];
export const CHUTE_WIDTH = 120;
export const CHUTE_TOP = 64;

/** The strike line across the anvil: an ingot's centre must be near this y when struck. */
export const STRIKE_Y = 392;
/** Below this y an ingot has fallen off the anvil and is lost. */
export const MISS_Y = 470;
/** Top of the anvil block the hammer slides along. */
export const ANVIL_Y = 400;

export const HAMMER = {
  width: 96,
  height: 34,
  speed: 820,
  /** Seconds between swings; a swing in progress blocks the next one. */
  cooldown: 0.22,
  /** How close (px, centre to centre) the hammer must be to a chute to work it. */
  reach: 88,
};

export const LIVES = 3;

export const INGOT = {
  width: 88,
  height: 24,
  speed: 165,
  speedPerWave: 22,
  speedJitter: 35,
  interval: 0.62,
  intervalPerWave: 0.05,
  minInterval: 0.36,
  /** Chance an ingot is gold (double points). */
  goldChance: 0.12,
  perfectPoints: 25,
  goodPoints: 10,
  goldPerfectPoints: 50,
  goldGoodPoints: 20,
};

/** Timing windows (px from the strike line) for a struck ingot's centre. */
export const TIMING = { perfect: 14, good: 34, crack: 62 };

/** Consecutive perfects grow the multiplier, up to this. */
export const MAX_MULTIPLIER = 5;

export const IMP = {
  size: 38,
  speed: 115,
  /** First wave imps appear. */
  firstWave: 2,
  interval: 8,
  intervalJitter: 3,
  /** Seconds an imp stays on the anvil before scurrying off. */
  lifetime: 7,
  bonkPoints: 15,
};

/** Seconds of play per wave; speed and spawn rate stop growing at the last wave. */
export const WAVE = { seconds: 20, max: 12 };

/** How many ingots / imps / sparks / popups can exist at once; pools are allocated once, at boot. */
export const POOL = { ingots: 24, imps: 8, sparks: 120, popups: 16 };

export const PALETTE = {
  backdrop: '#160a08',
  wall: '#201210',
  brick: '#2c1a14',
  brickDark: '#241410',
  mortar: '#180d0a',
  chute: '#1c0e12',
  chuteEdge: '#ff7a1a',
  furnace: '#ffb347',
  furnaceCore: '#ffe08a',
  ingot: '#ff8c1a',
  ingotCore: '#ffd166',
  gold: '#ffd94a',
  goldCore: '#fff3b0',
  anvil: '#3a3f4a',
  anvilDark: '#262a33',
  anvilEdge: '#7d8598',
  hammerHead: '#9aa2b2',
  hammerFace: '#c7cddb',
  handle: '#8a5a2b',
  imp: '#e5484d',
  impDark: '#a92e33',
  impHorn: '#ffd166',
  spark: '#ffcf5c',
  panel: '#241310',
  panelEdge: '#ff7a1a',
  text: '#f5ead9',
  muted: '#c9a98a',
  accent: '#ffb347',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-forge.best';
