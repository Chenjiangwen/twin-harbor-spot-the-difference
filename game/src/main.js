// main.js — boot Twin Harbor, run the frame loop, and serve the
// deterministic screenshot presets used for the entry's cover images.
//
// Normal play starts at the level menu. A ?shot=<name> query instead drops
// straight into a frozen mid-level moment — some differences already found
// and ringed, the counter and timer mid-drain — so screenshots always show
// real gameplay, identically on every capture:
//   ?shot=cover   Harbor Dawn, 3 found, 5 still hiding
//   ?shot=market  Night Market, 2 found, hint ring pulsing
//   ?shot=garden  Botanical Garden, 4 found
//   ?shot=snow    Snowy Village, 3 found, clock nearly out (red bar)

import { Game } from './game-state.js';
import { render } from './render.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new Game();

const SHOTS = {
  cover: { level: 0, found: 3, timeLeft: 96, score: 375, combo: 3, hintsLeft: 3 },
  market: { level: 1, found: 2, timeLeft: 88, score: 225, combo: 2, hintsLeft: 2, hint: true },
  garden: { level: 2, found: 4, timeLeft: 74, score: 550, combo: 4, hintsLeft: 3 },
  snow: { level: 3, found: 3, timeLeft: 12, score: 340, combo: 0, hintsLeft: 1 },
};

function applyShot(name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  game.shotMode = true;
  game.unlocked = 6;
  game.startLevel(shot.level, { keepTotal: false });
  game.shotMode = true; // startLevel keeps flags, but be explicit
  for (let i = 0; i < shot.found; i++) game.found.add(game.level.diffs[i].id);
  game.timeLeft = shot.timeLeft;
  game.levelScore = shot.score;
  game.combo = shot.combo;
  game.bestCombo = shot.combo;
  game.hintsLeft = shot.hintsLeft;
  game.message = '';
  game.messageTimer = 0;
  if (shot.hint) {
    const unfound = game.level.diffs.filter((d) => !game.found.has(d.id));
    game.hintTarget = unfound[0].id;
    game.hintTimer = 2.6;
    game.message = 'Hint: look where the ring pulses  (-8s)';
    game.messageTimer = 99;
  }
  // Freeze animation time at a frame where the hint ring is near full size.
  game.elapsed = 1.05;
  return true;
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (!applyShot(shotName)) {
  attachInput(canvas, game);
} else {
  // Still allow poking around a shot scene, but the clock stays frozen.
  attachInput(canvas, game);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shotMode) game.update(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
