// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is drawn on canvas — the moon phases are
// shapes, not pictures — so the app needs no image or font files at all.

import { BREATH, DIAL, FIELD, FONT_SANS, FONT_SERIF, GATE_ANGLE, PALETTE, PETAL_COUNT, PHASES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_DONE = 'done';

/** The right-hand panel: where the words live, beside the dial. */
const PANEL = { x: 730, width: 500 };

/** Parse a #rrggbb colour into [r, g, b]. */
function rgb(hex) {
  return [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
}

/** Blend two #rrggbb colours: t = 0 gives `a`, t = 1 gives `b`. */
function mix(a, b, t) {
  const ca = rgb(a);
  const cb = rgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)}, ${Math.round(ca[1] + (cb[1] - ca[1]) * t)}, ${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Turn a client pixel into a playfield point, for drag angles. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * FIELD.width,
      y: (clientY - rect.top) / rect.height * FIELD.height,
    };
  }

  const fonts = new Map();
  function font(size, serif) {
    const key = `${size}|${serif ? 'serif' : 'sans'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${serif ? FONT_SERIF : FONT_SANS}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, fill) {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ring(x, y, radius, stroke, width) {
    context.strokeStyle = stroke;
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
  }

  /**
   * One moon phase, drawn as shapes: a shaded disc with the lit part cut by
   * the terminator. `lit` is 0 (new) to 1 (full); waxing lights the right side.
   */
  function drawMoonPhase(x, y, radius, phase, litColor, shadeColor) {
    const { lit, waxing } = phase;
    // The shaded disc underneath.
    circle(x, y, radius, shadeColor);
    if (lit <= 0) return;
    if (lit >= 1) {
      circle(x, y, radius, litColor);
      return;
    }
    const rx = Math.abs(2 * lit - 1) * radius;
    context.fillStyle = litColor;
    context.beginPath();
    if (waxing) {
      // Outer arc down the lit (right) side, top to bottom.
      context.arc(x, y, radius, -Math.PI / 2, Math.PI / 2, false);
      // Terminator back to the top: through the lit side for a crescent, so it
      // bites into the disc; through the dark side for a gibbous, so it bulges out.
      if (lit < 0.5) context.ellipse(x, y, rx, radius, 0, Math.PI / 2, Math.PI * 1.5, true);
      else context.ellipse(x, y, rx, radius, 0, Math.PI / 2, Math.PI * 1.5, false);
    } else {
      // Outer arc down the lit (left) side, bottom to top.
      context.arc(x, y, radius, Math.PI / 2, Math.PI * 1.5, false);
      if (lit < 0.5) context.ellipse(x, y, rx, radius, 0, Math.PI * 1.5, Math.PI / 2, false);
      else context.ellipse(x, y, rx, radius, 0, Math.PI * 1.5, Math.PI / 2, true);
    }
    context.closePath();
    context.fill();
  }

  function drawSky(state, elapsed) {
    const dim = state.dim;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, mix(PALETTE.skyTop, PALETTE.skyTopDim, dim));
    gradient.addColorStop(1, mix(PALETTE.skyBottom, PALETTE.skyBottomDim, dim));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // The stars come out as the room darkens.
    for (let index = 0; index < state.stars.length; index += 1) {
      const star = state.stars[index];
      const twinkle = 0.65 + 0.35 * Math.sin(elapsed * star.speed + star.twinkle);
      context.globalAlpha = (0.25 + 0.6 * dim) * twinkle;
      circle(star.x * FIELD.width, star.y * FIELD.height, star.radius, '#dfe4f5');
    }
    context.globalAlpha = 1;
  }

  function drawDial(state, world, elapsed) {
    const cx = DIAL.centreX;
    const cy = DIAL.centreY;
    const dim = state.dim;
    const bright = 1 - 0.55 * dim;

    // The rim and its resting marks: one faint mark per petal, at its home angle.
    ring(cx, cy, DIAL.rimRadius, mix(PALETTE.ring, PALETTE.ringDim, dim), 2);
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      const angle = state.petals[index].restAngle;
      const mx = cx + Math.cos(angle) * DIAL.rimRadius;
      const my = cy + Math.sin(angle) * DIAL.rimRadius;
      context.globalAlpha = 0.5 * bright;
      ring(mx, my, 13, mix(PALETTE.ring, PALETTE.ringDim, dim), 1.5);
      context.globalAlpha = 1;
    }
    // The ring the petals ride on.
    ring(cx, cy, DIAL.ringRadius, mix(PALETTE.ring, PALETTE.ringDim, dim), 1.5);

    // The settling gate at the top, drawn before the petals so a moon that
    // arrives there sits inside it: a soft ring, and the phase it asks for
    // hovering just inside it, above the central moon.
    const wanted = world.wantedPhase();
    if (wanted !== -1) {
      const gx = cx + Math.cos(GATE_ANGLE) * DIAL.ringRadius;
      const gy = cy + Math.sin(GATE_ANGLE) * DIAL.ringRadius;
      const ready = world.gateReadyPetal() !== null;
      const pulse = 1 + 0.05 * Math.sin(elapsed * 1.2);
      const gateRadius = DIAL.gateRadius * pulse;
      if (ready) {
        context.globalAlpha = 0.35;
        circle(gx, gy, gateRadius + 12, PALETTE.settled);
        context.globalAlpha = 1;
      }
      ring(gx, gy, gateRadius, ready ? PALETTE.settled : mix(PALETTE.gate, PALETTE.ringDim, dim), ready ? 3 : 2);
      const ix = cx + Math.cos(GATE_ANGLE) * (DIAL.ringRadius - 54);
      const iy = cy + Math.sin(GATE_ANGLE) * (DIAL.ringRadius - 54);
      drawMoonPhase(ix, iy, 15, PHASES[wanted], '#f7efdb', '#6d7090');
    }

    // The central moon, softly shaded, dimming with the room.
    context.globalAlpha = bright;
    circle(cx, cy, DIAL.moonRadius, PALETTE.moon);
    context.globalAlpha = 0.12;
    circle(cx - 14, cy - 10, 12, PALETTE.moonShade);
    circle(cx + 16, cy + 12, 8, PALETTE.moonShade);
    circle(cx + 8, cy - 20, 6, PALETTE.moonShade);
    context.globalAlpha = 1;

    // The petals, riding the dial — or drifting out to their resting marks.
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      const petal = state.petals[index];
      const phase = PHASES[petal.phase];
      const angle = world.petalAngle(petal);
      const radius = petal.settled
        ? DIAL.ringRadius + (DIAL.rimRadius - DIAL.ringRadius) * easeOutCubic(petal.drift)
        : DIAL.ringRadius;
      const px = cx + Math.cos(angle) * radius;
      const py = cy + Math.sin(angle) * radius;
      if (petal.glow > 0) {
        context.globalAlpha = petal.glow * 0.4;
        circle(px, py, DIAL.petalRadius + 16, PALETTE.settled);
        context.globalAlpha = 1;
      }
      const fill = petal.settled ? PALETTE.settled : mix(PALETTE.petal, PALETTE.petalEdge, dim * 0.5);
      circle(px, py, DIAL.petalRadius, fill);
      ring(px, py, DIAL.petalRadius, mix(PALETTE.petalEdge, PALETTE.ringDim, dim), 1.5);
      drawMoonPhase(px, py, DIAL.petalRadius * 0.55, phase, '#f7efdb', '#6d7090');
    }
  }

  function drawProgress(state) {
    // Eight small moons in a row: the ones that have settled glow warm, ringed
    // so even the dark new moon reads as resting.
    const y = 268;
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      const x = PANEL.x + 18 + index * 52;
      const settled = state.petals[index].settled;
      context.globalAlpha = settled ? 1 : 0.45;
      drawMoonPhase(x, y, 15, PHASES[index], settled ? PALETTE.settled : '#cfc9a8', '#565b78');
      if (settled) ring(x, y, 19, PALETTE.settled, 1.5);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(state, world, screen, muted) {
    const dim = state.dim;
    const textColor = mix(PALETTE.text, PALETTE.textDim, dim * 0.35);
    const softColor = mix(PALETTE.textSoft, PALETTE.textDim, dim * 0.35);
    const x = PANEL.x;

    if (screen === SCREEN_TITLE) {
      text('Lullock', x, 108, 58, textColor, 'left', true);
      text('a bedtime puzzle that dims you to sleep', x, 146, 20, softColor, 'left', false);
      text('Turn the dial, slowly, and bring each moon', x, 208, 20, textColor, 'left', false);
      text('to the gate at the top. Eight moons settle,', x, 236, 20, textColor, 'left', false);
      text('the room dims, the sound quiets.', x, 264, 20, textColor, 'left', false);
      text('Then three slow breaths — and goodnight.', x, 292, 20, textColor, 'left', false);
      text('click or press Space to begin', x, 372, 22, PALETTE.settled, 'left', false);
      text('no score · no timer · nothing to lose', x, 420, 16, softColor, 'left', false);
      return;
    }

    if (screen === SCREEN_PLAY) {
      const wanted = world.wantedPhase();
      if (wanted !== -1) {
        text('settle the', x, 92, 20, softColor, 'left', false);
        text(PHASES[wanted].label, x, 140, 44, textColor, 'left', true);
      } else {
        text('the last moon is resting', x, 140, 30, textColor, 'left', true);
      }
      drawProgress(state);
      const settled = state.settledCount;
      text(
        settled === 0 ? 'no moons resting yet' : settled === 1 ? 'one moon resting' : `${settled} moons resting`,
        x, 312, 18, softColor, 'left', false,
      );
      text('drag the dial, slowly — or hold ← →', x, 356, 18, softColor, 'left', false);
      text('the gate takes the moon it asks for', x, 384, 18, softColor, 'left', false);
      text(muted ? 'sound off · press M for sound' : 'press M to hush the sound', x, 428, 16, softColor, 'left', false);
      return;
    }

    if (screen === SCREEN_BREATH) {
      const phase = world.breathPhase();
      const big = phase.part === 'in' ? 'breathe in…' : 'breathe out…';
      text(big, x, 150, 40, textColor, 'left', true);
      text(`breath ${Math.min(phase.breathNumber, BREATH.breaths)} of ${BREATH.breaths}`, x, 196, 20, softColor, 'left', false);
      text('let the dial rest. let yourself rest.', x, 260, 18, softColor, 'left', false);
      return;
    }

    // SCREEN_DONE
    text('Goodnight.', x, 150, 48, textColor, 'left', true);
    text('the moons are resting.', x, 200, 20, softColor, 'left', false);
    text('press Space or click to begin again', x, 280, 20, PALETTE.settled, 'left', false);
  }

  function drawBreathCircle(world, elapsed) {
    const phase = world.breathPhase();
    const cx = DIAL.centreX;
    const cy = DIAL.centreY;
    // The circle swells as you breathe in and shrinks as you breathe out.
    const eased = phase.part === 'in' ? easeOutCubic(phase.progress) : 1 - easeOutCubic(phase.progress);
    const radius = 46 + eased * 120;
    context.globalAlpha = 0.25 + 0.35 * eased;
    circle(cx, cy, radius, PALETTE.breathRing);
    context.globalAlpha = 1;
    ring(cx, cy, radius, PALETTE.breathRing, 2);
    // The dial's moons are still there, resting — dimmed right down.
    void elapsed;
  }

  /** Paint one frame: the sky, the dial, then the words for the screen the session is on. */
  function draw(world, screen, muted) {
    const state = world.state;
    const elapsed = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyBottomDim;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, elapsed);
    drawDial(state, world, elapsed);
    if (screen === SCREEN_BREATH) drawBreathCircle(world, elapsed);
    drawPanel(state, world, screen, muted);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
