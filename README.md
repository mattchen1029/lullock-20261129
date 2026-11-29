[![Lullock](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![Rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/mattchen1029/lullock-20261129/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![Reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/mattchen1029/lullock-20261129/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

# Lullock — the bedtime puzzle that dims you to sleep

An original slow wind-down game built for make.fun's
[“Lullock: the bedtime puzzle that dims you to sleep” bounty](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
($2 in USDC, winner takes all). One session, one slow rotating puzzle: turn
the moon dial and bring each of the eight moon phases to the gate at the top.
Every moon that settles dims the room a step and quiets the sound a step.
When all eight are resting, three slow breaths close the session — and then
goodnight. No score, no timer, no fail state, no fast action.

## How to play

- **Turn the dial:** drag around it with the mouse, or hold ← → (A / D).
  It turns gently on purpose — a moon settles only when the dial is slow.
- **Settle a moon:** the gate at the top asks for one phase at a time. Bring
  that moon to the gate and it drifts out to its resting mark on the rim with
  a soft chime. The room dims and the sound quiets a little more each time.
- **Breathe:** after the eighth moon, a circle swells and fades — breathe in
  as it grows, out as it shrinks — three slow breaths, then goodnight.
- **Sound:** M hushes or restores it. **Begin again:** Space or click after
  goodnight.

The eight moons are the eight phases, new to full and back; the gate asks for
them in the same order every session. The dial drifts on its own, barely, when
you let go. All art is hand-drawn on canvas and all sound (a low pad, settle
chimes, the breath tone) is synthesised with WebAudio — no external assets, no
network requests at run time.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

`game/` is plain static files: `game/index.html` opens in desktop Chrome with
no install and no network. `main.ts` hands the entry in (`screenshots/` holds
three real renders of the app: the title, a session half-way dimmed, and the
closing breathing cue).

## Files

- `game/index.html` — the page: a canvas and a status line for screen readers.
- `game/src/config.js` — every tuning number: the phases, the slow turning
  speeds, the dimming and quieting curves, the breathing cue's pace, the palette.
- `game/src/world.js` — the session's rules: the dial, the settling gate, the
  dimming and quieting as moons settle, the breathing cue.
- `game/src/input.js` — dragging the dial and the arrow keys, kept gentle.
- `game/src/audio.js` — the synthesised pad, chimes and breath tone.
- `game/src/render.js` — all the drawing: the sky, the dial, the gate, the
  moons, the breathing circle, the words beside it.
- `game/src/shots.js` — the staged screenshot scenes, played from the real rules.
- `game/src/main.js` — boot and the one loop; the title, play, breathing and
  goodnight screens.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
