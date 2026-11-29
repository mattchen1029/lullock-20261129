// Sound, all of it synthesised in the browser with WebAudio — no audio files,
// no network. A very quiet low pad hums underneath, a soft chime rings when a
// petal settles, and a low tone swells and fades with the closing breaths. The
// master volume follows the session's quieting, so the sound fades as the
// scene dims. Audio starts only on the player's first gesture, as browsers require.

import { BREATH, CHIME_NOTES } from './config.js';

/** The pad's base volume: barely there, a hum you notice only when it stops. */
const PAD_GAIN = 0.05;
/** A settle chime's peak volume. */
const CHIME_GAIN = 0.16;
/** The breath tone's peak volume. */
const BREATH_GAIN = 0.07;

export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let breathGain = null;
  let breathOsc = null;
  let muted = false;
  let started = false;

  /** Build the audio graph on the first gesture; safe to call more than once. */
  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') void context.resume();
      return;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    // The pad: two detuned sines a fifth apart, through a low-pass filter, with a
    // slow swell that breathes on its own.
    padGain = context.createGain();
    padGain.gain.value = PAD_GAIN;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(padGain);
    padGain.connect(master);
    const low = context.createOscillator();
    low.type = 'sine';
    low.frequency.value = 130.81;
    const high = context.createOscillator();
    high.type = 'sine';
    high.frequency.value = 196.0;
    high.detune.value = 4;
    low.connect(filter);
    high.connect(filter);
    const swell = context.createOscillator();
    swell.type = 'sine';
    swell.frequency.value = 0.07;
    const swellGain = context.createGain();
    swellGain.gain.value = PAD_GAIN * 0.35;
    swell.connect(swellGain);
    swellGain.connect(padGain.gain);
    low.start();
    high.start();
    swell.start();

    // The breath tone: a low sine whose gain the loop drives with each breath.
    breathGain = context.createGain();
    breathGain.gain.value = 0;
    breathOsc = context.createOscillator();
    breathOsc.type = 'sine';
    breathOsc.frequency.value = 174.61;
    breathOsc.connect(breathGain);
    breathGain.connect(master);
    breathOsc.start();

    started = true;
  }

  /** The session's quieting, 0 to 1: the master gain eases toward its target. */
  function setVolume(quiet) {
    if (!context || !master) return;
    const target = muted ? 0 : 1 - 0.72 * quiet;
    master.gain.setTargetAtTime(target, context.currentTime, 0.8);
  }

  /** A soft chime for a settled petal: the note, then its octave, both fading slowly. */
  function chime(index) {
    if (!context || !master || muted) return;
    const note = CHIME_NOTES[index % CHIME_NOTES.length];
    const now = context.currentTime;
    for (const [frequency, gain] of [[note, CHIME_GAIN], [note * 2, CHIME_GAIN * 0.25]]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const g = context.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 3);
    }
  }

  /**
   * The breath tone follows the cue: it swells through an inhale and fades
   * through an exhale. `level` is 0 to 1 through the current half-breath.
   */
  function breath(part, level) {
    if (!context || !breathGain) return;
    const target = muted ? 0 : part === 'in' ? BREATH_GAIN * (0.25 + 0.75 * level) : BREATH_GAIN * (1 - level);
    breathGain.gain.setTargetAtTime(target, context.currentTime, 0.4);
  }

  function silenceBreath() {
    if (!context || !breathGain) return;
    breathGain.gain.setTargetAtTime(0, context.currentTime, 0.3);
  }

  function toggleMute() {
    muted = !muted;
    if (context && master) {
      master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.2);
    }
    return muted;
  }

  return {
    ensure,
    setVolume,
    chime,
    breath,
    silenceBreath,
    toggleMute,
    isMuted() {
      return muted;
    },
    isStarted() {
      return started;
    },
  };
}
