// Keyboard and pointer input. The dial is turned two ways: drag around it with
// the mouse (the pointer's angle about the dial's centre turns it, gently), or
// hold an arrow key for a slow steady turn. One-shot presses (begin, begin
// again, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

import { DIAL, TURN } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_MUTE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const MUTE = new Set(['KeyM']);

/**
 * `toLogical` turns a client pixel into a playfield point, so a drag's angle
 * about the dial's centre is right at any window size.
 */
export function createInput(target, toLogical) {
  let left = false;
  let right = false;
  let actions = 0;

  // The drag: the pointer angle about the dial's centre, and the speed the drag
  // is asking for, eased toward the pointer so the dial feels weighted, never twitchy.
  let dragging = false;
  let lastPointerAngle = 0;
  let lastPointerTime = 0;
  let dragSpeed = 0;

  function pointerAngle(event) {
    const point = toLogical(event.clientX, event.clientY);
    return Math.atan2(point.y - DIAL.centreY, point.x - DIAL.centreX);
  }

  function wrapDelta(angle) {
    let d = angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d <= -Math.PI) d += Math.PI * 2;
    return d;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragging = false;
    dragSpeed = 0;
  });

  target.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastPointerAngle = pointerAngle(event);
    lastPointerTime = performance.now();
    dragSpeed = 0;
    target.setPointerCapture(event.pointerId);
    // A click is also a confirm (begin, begin again): the loop decides whether it counts.
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = pointerAngle(event);
    const now = performance.now();
    const delta = wrapDelta(angle - lastPointerAngle);
    const dt = Math.max(1, now - lastPointerTime) / 1000;
    lastPointerAngle = angle;
    lastPointerTime = now;
    // The drag asks for a speed from this movement, capped gentle.
    const asked = delta / dt;
    dragSpeed = Math.max(-TURN.dragMax, Math.min(TURN.dragMax, asked));
  });
  function endDrag() {
    dragging = false;
  }
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);

  return {
    /**
     * The turning speed to ask for this step, radians per second, or null when
     * nothing is turning the dial and it may drift on its own. A drag's momentum
     * fades after release; the keys give a slow steady turn.
     */
    turn(dt) {
      if (dragging) return dragSpeed;
      if (Math.abs(dragSpeed) > 0.01) {
        dragSpeed *= Math.max(0, 1 - TURN.damping * dt);
        return dragSpeed;
      }
      dragSpeed = 0;
      if (left && !right) return -TURN.keys;
      if (right && !left) return TURN.keys;
      return null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
