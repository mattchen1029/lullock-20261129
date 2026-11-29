// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The session moves between four screens: title, play,
// the closing breathing cue, and goodnight. There is no score, no timer and no
// fail state anywhere in the loop.
//
// ?seed=N fixes the star field. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { PHASES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BREATH_DONE, EVENT_SETTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_BREATH, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each settle.
  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    announce('Lullock. Turn the dial, slowly, and bring each moon to the gate at the top.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_DONE) beginSession();
    }
  }

  function step() {
    // On the title screen the dial drifts on its own behind the words.
    const turn = screen === SCREEN_PLAY ? input.turn(STEP) : null;
    const wantedBefore = world.wantedPhase();
    const events = world.step(STEP, turn);
    if (events & EVENT_SETTLE) {
      audio.ensure();
      audio.chime(world.state.settledCount - 1);
      const phase = PHASES[wantedBefore];
      announce(`The ${phase.label} is resting. ${world.state.settledCount} of 8 moons resting.`);
      if (world.state.settledCount === 8) {
        screen = SCREEN_BREATH;
        announce('All eight moons are resting. Breathe in… breathe out…');
      }
    }
    if (events & EVENT_BREATH_DONE) {
      audio.silenceBreath();
      screen = SCREEN_DONE;
      announce('Goodnight. The moons are resting.');
    }
    // The sound follows the session: it quiets as the scene dims, and the breath
    // tone swells and fades with the closing cue.
    audio.setVolume(world.state.quiet);
    if (screen === SCREEN_BREATH) {
      const phase = world.breathPhase();
      audio.breath(phase.part, phase.progress);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world, screen, muted);
  }

  // Leaving the tab stops the dial rather than letting it turn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Lullock, a bedtime puzzle that dims you to sleep. Click or press Space to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
