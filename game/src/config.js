// Ember Coast Grand Prix — the numbers that define the race.
// A sunset coastal circuit: one long start straight, a volcano hairpin,
// a pair of S-curves, and a sweeping west bend. Everything else reads
// these values; nothing else hard-codes a track number.

export const WORLD = { width: 2800, height: 1900 };

/** Closed-loop centreline control points, clockwise, y grows downward. */
export const TRACK_POINTS = [
  [420, 1460], [900, 1510], [1500, 1510], [2100, 1460],
  [2460, 1240], [2520, 900], [2360, 590], [2060, 450],
  [1700, 560], [1400, 380], [1050, 500], [700, 420],
  [450, 660], [360, 1010], [390, 1300],
];

export const TRACK = {
  halfWidth: 88,
  samples: 720,
  /** Start/finish sits on the long straight, sample 0. */
  startSample: 0,
  /** Boost pads: [firstSample, lastSample] on the straights. */
  boostZones: [[46, 78], [392, 424]],
};

export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3,
  /** Display scale: world px/s -> km/h on the HUD. */
  kmhPerPx: 0.46,
};

export const CAR = {
  length: 46,
  width: 24,
  accel: 430,
  brake: 760,
  reverseMax: 140,
  maxSpeed: 560,
  offTrackMax: 210,
  turnRate: 2.55,
  driftTurnRate: 3.9,
  grip: 8.5,
  driftGrip: 2.6,
};

/** The four cars: the player plus three rivals, told apart by silhouette. */
export const RACERS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', number: 7, skill: 1.0, player: true },
  { name: 'MARINA', color: '#19c2b8', dark: '#0d7a74', number: 12, skill: 0.985, player: false },
  { name: 'VOLT', color: '#b45cff', dark: '#7d2fd0', number: 23, skill: 0.965, player: false },
  { name: 'KEIKO', color: '#ffd21f', dark: '#c79a00', number: 88, skill: 0.945, player: false },
];

export const VIEW = { width: 1280, height: 800 };

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  drift: ['Space'],
};
