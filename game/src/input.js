// input.js — mouse and keyboard, mapped onto the game state machine.
//
// Clicks are tested against the same geometry constants render.js draws
// with: HUD buttons first, then overlay buttons, then the two scene panels
// (a difference can be clicked on either picture). Keyboard mirrors every
// button: H hint, P pause, R restart, M mute, Enter to advance, 1-6 to
// pick a level from the menu, Esc back to the menu.

import { PANEL, HINT_BTN, PAUSE_BTN, MUTE_BTN, PRIMARY_BTN, SECONDARY_BTN, menuCardRect } from './render.js';
import { LEVELS } from './levels.js';
import { audio } from './audio.js';

function inside(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function attachInput(canvas, game) {
  function toCanvas(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  }

  function primaryAction() {
    if (game.state === 'paused') game.togglePause();
    else if (game.state === 'level-complete') game.nextLevel();
    else if (game.state === 'game-over') game.startLevel(game.levelIndex);
    else if (game.state === 'victory') game.startLevel(0, { keepTotal: false });
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toCanvas(event);
    if (inside(x, y, MUTE_BTN)) { audio.toggleMute(); audio.click(); return; }
    if (game.state === 'menu') {
      for (let i = 0; i < LEVELS.length; i++) {
        if (inside(x, y, menuCardRect(i)) && i < game.unlocked) {
          audio.click();
          game.startLevel(i, { keepTotal: false });
          return;
        }
      }
      return;
    }
    if (game.state !== 'playing') {
      if (inside(x, y, PRIMARY_BTN)) { audio.click(); primaryAction(); }
      else if (inside(x, y, SECONDARY_BTN)) { audio.click(); game.toMenu(); }
      else if (inside(x, y, PAUSE_BTN) && game.state === 'paused') game.togglePause();
      return;
    }
    if (inside(x, y, HINT_BTN)) { game.useHint(); return; }
    if (inside(x, y, PAUSE_BTN)) { audio.click(); game.togglePause(); return; }
    // Scene panels: either picture accepts the click.
    const panels = [
      { x: PANEL.leftX, side: 'left' },
      { x: PANEL.rightX, side: 'right' },
    ];
    for (const panel of panels) {
      if (x >= panel.x && x <= panel.x + PANEL.w && y >= PANEL.y && y <= PANEL.y + PANEL.h) {
        game.clickPanel((x - panel.x) / PANEL.w, (y - PANEL.y) / PANEL.h, panel.side);
        return;
      }
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'm') { audio.toggleMute(); return; }
    if (game.state === 'menu') {
      const n = Number.parseInt(key, 10);
      if (n >= 1 && n <= LEVELS.length && n <= game.unlocked) {
        audio.click();
        game.startLevel(n - 1, { keepTotal: false });
      }
      return;
    }
    if (key === 'h') game.useHint();
    else if (key === 'p') game.togglePause();
    else if (key === 'r' && game.state !== 'victory') game.startLevel(game.levelIndex);
    else if (key === 'escape') game.toMenu();
    else if (key === 'enter') primaryAction();
  });
}
