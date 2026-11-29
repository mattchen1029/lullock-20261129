// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that turns
// the dial toward the gate at a gentle pace and lets each wanted moon settle,
// so the frame is what a real session looks like and the same seed always
// gives the same frame.
import { GATE_ANGLE, STEP, TURN } from './config.js';
import { EVENT_BREATH_DONE } from './world.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Seconds of idle drift behind the title scene. */
const START_SECONDS = 6;
/** The play scene stops after this many moons have settled. */
const PLAY_SETTLED = 4;
/** The end scene breathes this far into the closing cue, seconds. */
const END_BREATH_SECONDS = 3;
/** The longest a scene is allowed to run, seconds. */
const LIMIT_SECONDS = 900;

function wrapDelta(angle) {
  let d = angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Turn the dial toward the gate: the wanted moon's distance to the gate, eased
 * down as it arrives so the dial is slow when the moon reaches the gate.
 */
function autopilot(world) {
  const wanted = world.wantedPhase();
  if (wanted === -1) return 0;
  const petal = world.state.petals[wanted];
  const angle = world.petalAngle(petal);
  const delta = wrapDelta(GATE_ANGLE - angle);
  if (Math.abs(delta) < 0.02) return 0;
  const asked = delta * 1.5;
  return Math.max(-TURN.keys, Math.min(TURN.keys, asked));
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let index = 0; index < LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world));
      if (world.state.settledCount >= PLAY_SETTLED) break;
    }
    return { screen: SCREEN_PLAY };
  }
  // end: settle every moon, then breathe a little way into the closing cue.
  for (let index = 0; index < LIMIT_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilot(world)) & EVENT_BREATH_DONE) break;
    if (world.state.breath === 'breathing' && world.state.breathTime >= END_BREATH_SECONDS) break;
  }
  return { screen: SCREEN_BREATH };
}
