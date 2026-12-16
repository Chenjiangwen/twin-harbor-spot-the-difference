// game-state.js — Twin Harbor's rules and state machine.
//
// States: menu -> playing <-> paused -> level-complete -> (next level |
// victory) and playing -> game-over when the clock runs out. Scoring rewards
// speed and streaks: each find is worth 100 plus a combo bonus, hints cost
// points and seconds, and a wrong click burns 5 seconds off the clock —
// the pressure that makes a calm-looking harbour scene feel urgent.

import { LEVELS } from './levels.js';
import { audio } from './audio.js';

export const WRONG_PENALTY_SECONDS = 5;
export const HINT_COST_SECONDS = 8;
export const HINT_COST_POINTS = 60;

export class Game {
  constructor() {
    this.state = 'menu'; // menu | playing | paused | level-complete | game-over | victory
    this.levelIndex = 0;
    this.totalScore = 0;
    this.bestStars = LEVELS.map(() => 0);
    this.unlocked = 1; // levels selectable from the menu
    this.resetLevelFields();
    this.shotMode = false; // deterministic screenshot presets freeze time
    this.elapsed = 0; // seconds in current state, drives animations
  }

  resetLevelFields() {
    this.found = new Set();
    this.timeLeft = 0;
    this.levelScore = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.mistakes = 0;
    this.hintsLeft = 0;
    this.hintTarget = null; // diff id currently pulsing
    this.hintTimer = 0;
    this.wrongFlash = null; // {x, y, panel, t} red X feedback
    this.foundPop = null; // {id, t} ring pop animation
    this.shake = 0;
    this.lastTickSecond = -1;
    this.stars = 0;
    this.message = '';
    this.messageTimer = 0;
  }

  get level() { return LEVELS[this.levelIndex]; }
  get totalDiffs() { return this.level.diffs.length; }
  get foundCount() { return this.found.size; }
  get remaining() { return this.totalDiffs - this.found.size; }

  startLevel(index, { keepTotal = true } = {}) {
    this.levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
    if (!keepTotal) this.totalScore = 0;
    this.resetLevelFields();
    this.timeLeft = this.level.time;
    this.hintsLeft = this.level.hints;
    this.state = 'playing';
    this.elapsed = 0;
  }

  toMenu() {
    this.state = 'menu';
    this.elapsed = 0;
  }

  togglePause() {
    if (this.state === 'playing') { this.state = 'paused'; this.elapsed = 0; }
    else if (this.state === 'paused') { this.state = 'playing'; this.elapsed = 0; }
  }

  // A click in normalised panel coordinates. Returns 'found' | 'wrong' |
  // 'already' | null so input/render can react.
  clickPanel(nx, ny, panel) {
    if (this.state !== 'playing') return null;
    let nearest = null;
    let nearestDist = Infinity;
    for (const diff of this.level.diffs) {
      const dx = nx - diff.x;
      const dy = (ny - diff.y) * 0.9; // panels are slightly wider than tall
      const dist = Math.hypot(dx, dy);
      if (dist < nearestDist) { nearestDist = dist; nearest = diff; }
    }
    if (nearest && nearestDist <= Math.max(nearest.r, 0.045)) {
      if (this.found.has(nearest.id)) return 'already';
      this.found.add(nearest.id);
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const points = 100 + (this.combo - 1) * 25;
      this.levelScore += points;
      this.foundPop = { id: nearest.id, t: 0 };
      if (this.hintTarget === nearest.id) { this.hintTarget = null; this.hintTimer = 0; }
      this.message = `${nearest.label}  +${points}`;
      this.messageTimer = 2.2;
      audio.found(this.combo - 1);
      if (this.remaining === 0) this.completeLevel();
      return 'found';
    }
    // Wrong click: time penalty, streak reset, red X + shake.
    this.mistakes += 1;
    this.combo = 0;
    this.timeLeft = Math.max(0, this.timeLeft - WRONG_PENALTY_SECONDS);
    this.wrongFlash = { x: nx, y: ny, panel, t: 0 };
    this.shake = 0.35;
    this.message = `Not there — minus ${WRONG_PENALTY_SECONDS} seconds`;
    this.messageTimer = 1.6;
    audio.wrong();
    if (this.timeLeft <= 0) this.gameOver();
    return 'wrong';
  }

  useHint() {
    if (this.state !== 'playing' || this.hintsLeft <= 0) return false;
    const unfound = this.level.diffs.filter((d) => !this.found.has(d.id));
    if (unfound.length === 0) return false;
    // Hint the difference the player has had longest to notice: the first
    // unfound one in level order keeps behaviour predictable and fair.
    this.hintTarget = unfound[0].id;
    this.hintTimer = 2.6;
    this.hintsLeft -= 1;
    this.levelScore = Math.max(0, this.levelScore - HINT_COST_POINTS);
    this.timeLeft = Math.max(1, this.timeLeft - HINT_COST_SECONDS);
    this.message = `Hint: look where the ring pulses  (-${HINT_COST_SECONDS}s)`;
    this.messageTimer = 2.0;
    audio.hint();
    return true;
  }

  completeLevel() {
    const timeBonus = Math.round(this.timeLeft) * 5;
    this.levelScore += timeBonus;
    this.totalScore += this.levelScore;
    // Stars: 3 for a clean, fast clear; 2 for a solid one; 1 for finishing.
    const timeFrac = this.timeLeft / this.level.time;
    this.stars = (this.mistakes === 0 && timeFrac > 0.25) || timeFrac > 0.45 ? 3
      : this.mistakes <= 3 ? 2 : 1;
    this.bestStars[this.levelIndex] = Math.max(this.bestStars[this.levelIndex], this.stars);
    this.unlocked = Math.max(this.unlocked, Math.min(this.levelIndex + 2, LEVELS.length));
    this.state = this.levelIndex === LEVELS.length - 1 ? 'victory' : 'level-complete';
    this.elapsed = 0;
    if (this.state === 'victory') audio.victory(); else audio.levelComplete();
  }

  gameOver() {
    this.state = 'game-over';
    this.elapsed = 0;
    audio.gameOver();
  }

  nextLevel() {
    if (this.levelIndex < LEVELS.length - 1) this.startLevel(this.levelIndex + 1);
    else this.toMenu();
  }

  // Advance timers/animations. dt in seconds.
  update(dt) {
    this.elapsed += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.wrongFlash) {
      this.wrongFlash.t += dt;
      if (this.wrongFlash.t > 0.7) this.wrongFlash = null;
    }
    if (this.foundPop) {
      this.foundPop.t += dt;
      if (this.foundPop.t > 0.55) this.foundPop = null;
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintTarget = null;
    }
    if (this.state !== 'playing' || this.shotMode) return;
    this.timeLeft -= dt;
    const whole = Math.ceil(this.timeLeft);
    if (whole <= 10 && whole >= 1 && whole !== this.lastTickSecond) {
      this.lastTickSecond = whole;
      audio.tick();
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.gameOver();
    }
  }
}
