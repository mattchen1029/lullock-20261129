// Lullock — the moon dial. Every number that shapes the session lives here:
// the eight moon phases, the slow turning speeds, the dimming and quieting
// curves, and the breathing cue's pace. Nothing here is a score or a timer.

/** The eight moon phases, in the order they sit around the dial. `lit` is how
 *  much of the disc is lit, from 0 (new) to 1 (full); `waxing` says which side. */
export const PHASES = [
  { name: 'new', lit: 0.0, waxing: true, label: 'new moon' },
  { name: 'crescent', lit: 0.25, waxing: true, label: 'waxing crescent' },
  { name: 'quarter', lit: 0.5, waxing: true, label: 'first quarter' },
  { name: 'gibbous', lit: 0.75, waxing: true, label: 'waxing gibbous' },
  { name: 'full', lit: 1.0, waxing: true, label: 'full moon' },
  { name: 'waning-gibbous', lit: 0.75, waxing: false, label: 'waning gibbous' },
  { name: 'last-quarter', lit: 0.5, waxing: false, label: 'last quarter' },
  { name: 'waning-crescent', lit: 0.25, waxing: false, label: 'waning crescent' },
];

/** The order the settling gate asks for the phases in — always the same. */
export const WANTED_ORDER = [4, 0, 2, 6, 1, 5, 3, 7];

/** How many petals there are to settle in one session. */
export const PETAL_COUNT = 8;

/** The playfield is a fixed logical area; the renderer scales it to the window. */
export const FIELD = { width: 1280, height: 480 };

/** Dial geometry, in logical pixels. */
export const DIAL = {
  /** Centre of the dial in the playfield. */
  centreX: 430,
  centreY: 240,
  /** Radius of the ring the petals ride on. */
  ringRadius: 150,
  /** Radius of one petal disc. */
  petalRadius: 34,
  /** Radius of the outer rim where settled petals rest. */
  rimRadius: 214,
  /** Radius of the central moon. */
  moonRadius: 56,
  /** Radius of the settling gate's ring at the top of the dial. */
  gateRadius: 46,
};

/** The gate sits at the top of the dial (12 o'clock). */
export const GATE_ANGLE = -Math.PI / 2;
/** A petal settles when it is this close to the gate, in radians. */
export const GATE_WINDOW = 0.11;
/** A petal settles only while the dial turns slower than this, radians per second. */
export const SETTLE_MAX_SPEED = 0.35;

/** Turning speeds, radians per second: everything turns gently. */
export const TURN = {
  /** Arrow keys turn the dial at this rate. */
  keys: 0.22,
  /** A drag can turn it no faster than this. */
  dragMax: 0.55,
  /** The dial's own barely-felt idle drift when untouched. */
  idle: 0.008,
  /** How fast a drag's momentum fades (per second). */
  damping: 2.2,
};

/** How long a settled petal takes to drift out to its resting mark, seconds. */
export const SETTLE_DRIFT_SECONDS = 1.4;

/** The session's dimming: brightness falls from 1 to this as petals settle. */
export const DIM_FLOOR = 0.42;
/** The session's quieting: volume falls from 1 to this as petals settle. */
export const QUIET_FLOOR = 0.28;

/** The closing breathing cue: three slow breaths, this long each way. */
export const BREATH = {
  inSeconds: 5,
  outSeconds: 5,
  breaths: 3,
};

/** Soft chime notes for the eight settles, low to high, in hertz. */
export const CHIME_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 493.88, 523.25, 587.33];

/** The palette: dusky blues and warm ambers, low contrast, readable as it darkens. */
export const PALETTE = {
  skyTop: '#2e3552',
  skyBottom: '#1b2036',
  skyTopDim: '#151a30',
  skyBottomDim: '#0b0e1d',
  ring: '#4d5578',
  ringDim: '#33395a',
  petal: '#e6d5a8',
  petalEdge: '#b3a37a',
  settled: '#f4c96b',
  moon: '#f2e6c4',
  moonShade: '#8b8fa8',
  text: '#dddaf0',
  textSoft: '#a09dbd',
  textDim: '#716f8e',
  breathRing: '#a8b8d8',
  gate: '#c9b98a',
};

/** The fonts: system faces only, so the app needs no network and no files. */
export const FONT_SERIF = 'Georgia, "Times New Roman", serif';
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Fixed step for the simulation, seconds. */
export const STEP = 1 / 60;
