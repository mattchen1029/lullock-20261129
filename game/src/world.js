// The session's rules and state, with no drawing and no browser in it: the dial
// and its eight phase petals, the settling gate, the slow dimming and quieting
// as petals settle, and the closing breathing cue. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import {
  BREATH,
  DIAL,
  DIM_FLOOR,
  GATE_ANGLE,
  GATE_WINDOW,
  PETAL_COUNT,
  PHASES,
  QUIET_FLOOR,
  SETTLE_DRIFT_SECONDS,
  SETTLE_MAX_SPEED,
  TURN,
  WANTED_ORDER,
} from './config.js';

export const EVENT_SETTLE = 1;
export const EVENT_BREATH_DONE = 2;

/** How far around the dial one petal sits from the next, radians. */
const PETAL_STEP = (Math.PI * 2) / PETAL_COUNT;

/** Wrap an angle to (-PI, PI]. */
function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Where a petal sits: its angle on the dial, whether it has settled, and how far
 * along its drift out to the rim it is (0 before it starts, 1 when it rests).
 * A settled petal keeps its own world angle and glides around the rim to its
 * resting mark, the angle its slot holds when the dial is at rest.
 */
function makePetal(phaseIndex) {
  return {
    phase: phaseIndex,
    /** Angle of the petal's slot on the dial, radians. */
    slot: 0,
    /** The petal's world angle once settled; its resting mark's angle. */
    angle: 0,
    restAngle: 0,
    settled: false,
    drift: 0,
    /** A soft glow pulse after settling, 1 fading to 0. */
    glow: 0,
  };
}

export function createWorld(random) {
  const petals = [];
  for (let index = 0; index < PETAL_COUNT; index += 1) petals.push(makePetal(index));

  // The fixed star field, drawn from the seeded random so it never changes.
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({
      x: random(),
      y: random(),
      radius: 0.5 + random() * 1.3,
      twinkle: random() * Math.PI * 2,
      speed: 0.3 + random() * 0.7,
    });
  }

  const state = {
    petals,
    stars,
    /** The dial's rotation, radians. */
    angle: 0,
    /** The dial's current turning speed, radians per second. */
    speed: 0,
    /** How many petals have settled. */
    settledCount: 0,
    /** Which phase the gate is asking for next (index into WANTED_ORDER). */
    wantedAt: 0,
    /** 0 to 1: how far the scene has dimmed (settledCount / PETAL_COUNT). */
    dim: 0,
    /** 0 to 1: how far the sound has quieted. */
    quiet: 0,
    /** The breathing cue: 'idle' | 'breathing' | 'done'. */
    breath: 'idle',
    /** Seconds into the breathing cue. */
    breathTime: 0,
    /** Seconds since the session began. */
    elapsed: 0,
  };

  /** The phase the gate is asking for now, or -1 when every petal has settled. */
  function wantedPhase() {
    if (state.wantedAt >= WANTED_ORDER.length) return -1;
    return WANTED_ORDER[state.wantedAt];
  }

  /** The angle of a petal on the dial right now, in world space. */
  function petalAngle(petal) {
    if (petal.settled) return petal.angle;
    return wrapAngle(state.angle + petal.slot);
  }

  /** The petal the gate is asking for, if it is at the gate and the dial is slow. */
  function gateReadyPetal() {
    const wanted = wantedPhase();
    if (wanted === -1) return null;
    const petal = petals[wanted];
    if (petal.settled) return null;
    if (Math.abs(wrapAngle(petalAngle(petal) - GATE_ANGLE)) > GATE_WINDOW) return null;
    if (Math.abs(state.speed) > SETTLE_MAX_SPEED) return null;
    return petal;
  }

  function reset() {
    // The petals start turned away from home: the dial begins a third of a turn off.
    state.angle = Math.PI * 0.62;
    state.speed = 0;
    state.settledCount = 0;
    state.wantedAt = 0;
    state.dim = 0;
    state.quiet = 0;
    state.breath = 'idle';
    state.breathTime = 0;
    state.elapsed = 0;
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      petals[index].slot = index * PETAL_STEP;
      petals[index].restAngle = index * PETAL_STEP;
      petals[index].angle = index * PETAL_STEP;
      petals[index].settled = false;
      petals[index].drift = 0;
      petals[index].glow = 0;
    }
  }

  /**
   * One fixed step. `turn` is the turning input for this step: a target speed in
   * radians per second (from a drag's momentum or the arrow keys), or null to let
   * the dial drift on its own. Returns EVENT_* flags.
   */
  function step(dt, turn) {
    let events = 0;
    state.elapsed += dt;

    // The dial turns where the player turns it, gently; untouched, it barely drifts.
    if (turn === null || turn === undefined) {
      state.speed += (TURN.idle - state.speed) * Math.min(1, dt * 1.5);
    } else {
      const target = Math.max(-TURN.dragMax, Math.min(TURN.dragMax, turn));
      state.speed += (target - state.speed) * Math.min(1, dt * 6);
    }
    state.angle = wrapAngle(state.angle + state.speed * dt);

    // A petal at the gate, when the dial is slow, settles: it leaves the dial and
    // drifts out to its resting mark on the rim.
    const ready = gateReadyPetal();
    if (ready !== null) {
      ready.angle = petalAngle(ready);
      ready.settled = true;
      ready.drift = 0;
      ready.glow = 1;
      state.settledCount += 1;
      state.wantedAt += 1;
      events |= EVENT_SETTLE;
    }

    // Settled petals drift outward and glide around the rim to their resting
    // marks, unhurried; their glow fades.
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      const petal = petals[index];
      if (petal.settled && petal.drift < 1) {
        petal.drift = Math.min(1, petal.drift + dt / SETTLE_DRIFT_SECONDS);
      }
      if (petal.settled) {
        const delta = wrapAngle(petal.restAngle - petal.angle);
        petal.angle = wrapAngle(petal.angle + delta * Math.min(1, dt * 0.7));
      }
      if (petal.glow > 0) petal.glow = Math.max(0, petal.glow - dt * 0.5);
    }

    // The scene dims and the sound quiets a step with every settled petal, easing
    // toward the target so there is never a sudden jump in light or volume.
    const target = state.settledCount / PETAL_COUNT;
    state.dim += (target - state.dim) * Math.min(1, dt * 1.2);
    state.quiet += (target - state.quiet) * Math.min(1, dt * 1.2);

    // When the last petal settles, the dial stills and the breathing cue begins.
    if (state.settledCount === PETAL_COUNT && state.breath === 'idle') {
      state.breath = 'breathing';
      state.breathTime = 0;
    }
    if (state.breath === 'breathing') {
      state.breathTime += dt;
      const total = (BREATH.inSeconds + BREATH.outSeconds) * BREATH.breaths;
      if (state.breathTime >= total) {
        state.breath = 'done';
        events |= EVENT_BREATH_DONE;
      }
    }
    return events;
  }

  /** Brightness now, 1 at the start falling to DIM_FLOOR when all petals settle. */
  function brightness() {
    return 1 - (1 - DIM_FLOOR) * state.dim;
  }

  /** Volume now, 1 at the start falling to QUIET_FLOOR when all petals settle. */
  function volume() {
    return 1 - (1 - QUIET_FLOOR) * state.quiet;
  }

  /** The breathing cue's phase: 0 to 1 through one in-and-out breath, and which breath. */
  function breathPhase() {
    const cycle = BREATH.inSeconds + BREATH.outSeconds;
    const t = state.breathTime % cycle;
    const breathNumber = Math.floor(state.breathTime / cycle) + 1;
    if (t < BREATH.inSeconds) return { part: 'in', progress: t / BREATH.inSeconds, breathNumber };
    return { part: 'out', progress: (t - BREATH.inSeconds) / BREATH.outSeconds, breathNumber };
  }

  reset();
  return {
    state,
    reset,
    step,
    wantedPhase,
    petalAngle,
    gateReadyPetal,
    brightness,
    volume,
    breathPhase,
  };
}
