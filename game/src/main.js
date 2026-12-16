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
  cover: { level: 1, found: 4, timeLeft: 88, score: 525, combo: 4, hintsLeft: 2,
    message: 'One lantern turned blue  +175' },
  menu: { menu: true },
  garden: { level: 2, found: 3, timeLeft: 74, score: 375, combo: 0, hintsLeft: 2, hint: true, wrong: true },
  complete: { level: 0, found: 8, timeLeft: 64, score: 1425, combo: 8, hintsLeft: 2, complete: true },
};

function applyShot(name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  game.shotMode = true;
  if (shot.menu) {
    game.unlocked = 6;
    game.bestStars = [3, 3, 2, 2, 0, 0];
    game.totalScore = 4850;
    game.state = 'menu';
    game.elapsed = 1.05;
    return true;
  }
  game.unlocked = 6;
  game.startLevel(shot.level, { keepTotal: false });
  game.shotMode = true; // startLevel keeps flags, but be explicit
  for (let i = 0; i < shot.found; i++) game.found.add(game.level.diffs[i].id);
  game.timeLeft = shot.timeLeft;
  game.levelScore = shot.score;
  game.combo = shot.combo;
  game.bestCombo = shot.combo;
  game.hintsLeft = shot.hintsLeft;
  game.message = shot.message || '';
  game.messageTimer = shot.message ? 99 : 0;
  if (shot.wrong) {
    game.wrongFlash = { x: 0.58, y: 0.86, panel: 'right', t: 0.18 };
    game.mistakes = 1;
  }
  if (shot.complete) {
    game.state = 'level-complete';
    game.stars = 3;
    game.bestStars = [3, 0, 0, 0, 0, 0];
    game.totalScore = 1425;
    game.mistakes = 0;
    game.elapsed = 1.4;
  }
  if (shot.hint) {
    const unfound = game.level.diffs.filter((d) => !game.found.has(d.id));
    game.hintTarget = unfound[0].id;
    game.hintTimer = 2.6;
    game.message = 'Hint: look where the ring pulses  (-8s)';
    game.messageTimer = 99;
  }
  // Freeze animation time at a frame where the hint ring is near full size.
  if (!shot.complete) game.elapsed = 1.05;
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
