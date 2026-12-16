// render.js — everything the player sees, drawn on one 1280x800 canvas.
//
// Layout: a title header, a HUD strip (level name, the big found counter,
// score, hint + pause buttons), a full-width timer bar that drains and
// turns red under 15 seconds, then the two scene panels side by side in
// gilt frames — "Original" on the left, "Find the changes" on the right.
// Found differences get a green ring and check badge on BOTH panels so the
// eye can confirm the pair. Menu, pause and end-of-level overlays are
// drawn here too; input.js imports the geometry constants below so clicks
// always land where the pixels are.

import { LEVELS } from './levels.js';
import { paintScene } from './scene-painters.js';
import { audio } from './audio.js';

export const VIEW = { w: 1280, h: 800 };
export const PANEL = { w: 600, h: 540, y: 138, leftX: 28, rightX: 652 };
export const HINT_BTN = { x: 1032, y: 64, w: 118, h: 40 };
export const PAUSE_BTN = { x: 1162, y: 64, w: 90, h: 40 };
export const MUTE_BTN = { x: 1152, y: 14, w: 100, h: 32 };
export const PRIMARY_BTN = { x: 490, y: 512, w: 300, h: 54 };
export const SECONDARY_BTN = { x: 530, y: 580, w: 220, h: 42 };

export function menuCardRect(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: 70 + col * 395, y: 218 + row * 238, w: 365, h: 212 };
}

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 18, color = '#eef2f8', weight = 400, align = 'left', font = FONT, spacing = 0 } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function background(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#13263f');
  g.addColorStop(0.55, '#0d1b2e');
  g.addColorStop(1, '#0a1524');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // faint harbour-chart dots
  ctx.fillStyle = 'rgba(150,190,230,0.10)';
  for (let x = 24; x < VIEW.w; x += 48) {
    for (let y = 20; y < VIEW.h; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function button(ctx, rect, label, { fill = '#1d3a5c', stroke = '#3d6390', color = '#eef2f8', size = 17 } = {}) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, { size, color, weight: 600, align: 'center' });
}

function header(ctx, game) {
  text(ctx, 'TWIN HARBOR', 28, 32, { size: 30, weight: 700, font: SERIF, color: '#f2d492', spacing: 2 });
  text(ctx, 'spot the difference', 308, 34, { size: 17, color: '#9db8d4', font: SERIF });
  if (game.state !== 'menu') {
    text(ctx, `SCORE  ${game.state === 'level-complete' || game.state === 'victory' ? game.totalScore : game.totalScore + game.levelScore}`, 1128, 32,
      { size: 19, weight: 700, color: '#eef2f8', align: 'right' });
  }
  button(ctx, MUTE_BTN, audio.muted ? 'Sound: off' : 'Sound: on', { size: 14, fill: '#16293f' });
}

function hud(ctx, game) {
  const level = game.level;
  text(ctx, `Level ${game.levelIndex + 1} · ${level.name}`, 28, 84, { size: 22, weight: 700, font: SERIF });
  // level progress dots: cleared / current / ahead
  for (let i = 0; i < LEVELS.length; i++) {
    ctx.beginPath();
    ctx.arc(36 + i * 26, 106, i === game.levelIndex ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = i < game.levelIndex ? '#3fae6a' : i === game.levelIndex ? '#f2c14e' : 'rgba(140,165,195,0.4)';
    ctx.fill();
    if (i === game.levelIndex) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  text(ctx, `${game.levelIndex + 1} / ${LEVELS.length}`, 36 + LEVELS.length * 26 + 6, 107,
    { size: 14, weight: 700, color: '#9db8d4' });
  // the big counter pill, dead centre
  const pill = { x: 440, y: 60, w: 400, h: 48 };
  roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 24);
  ctx.fillStyle = '#0a1828';
  ctx.fill();
  ctx.strokeStyle = '#c9a24c';
  ctx.lineWidth = 2;
  ctx.stroke();
  const counter = `Found ${game.foundCount}/${game.totalDiffs}`;
  const left = ` · ${game.remaining} left`;
  ctx.font = `700 27px ${FONT}`;
  const cw = ctx.measureText(counter).width;
  ctx.font = `600 22px ${FONT}`;
  const lw = ctx.measureText(left).width;
  const startX = VIEW.w / 2 - (cw + lw) / 2;
  text(ctx, counter, startX, 85, { size: 27, weight: 700, color: '#7fe8a8' });
  text(ctx, left, startX + cw, 86, { size: 22, weight: 600, color: '#f2c14e' });
  if (game.combo >= 2 && game.state === 'playing') {
    text(ctx, `Combo ×${game.combo}`, 856, 85, { size: 17, weight: 700, color: '#ff9d5c' });
  }
  button(ctx, HINT_BTN, `Hint (H) ×${game.hintsLeft}`,
    game.hintsLeft > 0 ? { fill: '#5c4310', stroke: '#c9a24c', color: '#ffe9a8' }
      : { fill: '#233246', stroke: '#3a4a61', color: '#7d8ea3' });
  button(ctx, PAUSE_BTN, game.state === 'paused' ? 'Resume' : 'Pause');
  // timer bar
  const bar = { x: 28, y: 118, w: 1224, h: 12 };
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 6);
  ctx.fillStyle = '#1a2c44';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, game.timeLeft / level.time));
  const low = game.timeLeft <= 15;
  const pulse = low && !game.shotMode ? 0.75 + 0.25 * Math.sin(game.elapsed * 10) : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  roundRect(ctx, bar.x, bar.y, Math.max(12, bar.w * frac), bar.h, 6);
  ctx.fillStyle = low ? '#e05252' : game.timeLeft <= 30 ? '#f2a03c' : '#3fae6a';
  ctx.fill();
  ctx.restore();
  const secs = Math.max(0, Math.ceil(game.timeLeft));
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  text(ctx, clock, bar.x + bar.w - 8, bar.y + 6,
    { size: 15, weight: 700, color: low ? '#ff8a8a' : '#cfe0f2', align: 'right' });
}

function panelFrame(ctx, x, label, accent) {
  // gilt frame with a soft shadow (stroke only — the scene is already
  // painted underneath and must stay visible)
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x - 5, PANEL.y - 5, PANEL.w + 10, PANEL.h + 10, 14);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  roundRect(ctx, x - 1, PANEL.y - 1, PANEL.w + 2, PANEL.h + 2, 11);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // label chip
  ctx.font = `700 15px ${FONT}`;
  const tw = ctx.measureText(label).width;
  roundRect(ctx, x + 14, PANEL.y + 12, tw + 28, 30, 15);
  ctx.fillStyle = 'rgba(8,20,36,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, label, x + 28, PANEL.y + 28, { size: 15, weight: 700, color: '#f2ead8', spacing: 1 });
}

function foundMarker(ctx, cx, cy, r, popScale = 1) {
  const rr = r * popScale;
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10,40,22,0.85)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  ctx.strokeStyle = '#2ee66b';
  ctx.lineWidth = 4;
  ctx.stroke();
  // check badge at the ring's shoulder
  const bx = cx + rr * 0.72;
  const by = cy - rr * 0.72;
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#1d9e4b';
  ctx.fill();
  ctx.strokeStyle = '#eafff0';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 5.5, by + 0.5);
  ctx.lineTo(bx - 1.5, by + 4.5);
  ctx.lineTo(bx + 6, by - 4.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function hintPulse(ctx, cx, cy, game) {
  // Two expanding amber rings + a steady inner ring. In shot mode elapsed
  // is preset so a ring sits near maximum radius in the still frame.
  const phase = (game.elapsed % 1.3) / 1.3;
  for (const offset of [0, 0.5]) {
    const p = (phase + offset) % 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 16 + p * 52, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,196,64,${(1 - p) * 0.95})`;
    ctx.lineWidth = 4.5 - p * 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffc440';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc440';
  ctx.fill();
}

function drawPanels(ctx, game) {
  const mutations = new Set(game.level.diffs.map((d) => d.id));
  const shakeX = game.shake > 0 ? Math.sin(game.elapsed * 75) * game.shake * 14 : 0;
  const panels = [
    { x: PANEL.leftX, label: 'ORIGINAL', accent: '#8fa8c4', mut: new Set() },
    { x: PANEL.rightX, label: 'FIND THE CHANGES', accent: '#c9a24c', mut: mutations },
  ];
  for (const panel of panels) {
    ctx.save();
    ctx.translate(shakeX, 0);
    roundRect(ctx, panel.x, PANEL.y, PANEL.w, PANEL.h, 10);
    ctx.clip();
    ctx.translate(panel.x, PANEL.y);
    paintScene(ctx, game.levelIndex, PANEL.w, PANEL.h, panel.mut);
    ctx.restore();
    ctx.save();
    ctx.translate(shakeX, 0);
    panelFrame(ctx, panel.x, panel.label, panel.accent);
    // markers (clipped to the panel so edge rings stay tidy)
    ctx.save();
    roundRect(ctx, panel.x, PANEL.y, PANEL.w, PANEL.h, 10);
    ctx.clip();
    for (const diff of game.level.diffs) {
      if (!game.found.has(diff.id)) continue;
      const cx = panel.x + diff.x * PANEL.w;
      const cy = PANEL.y + diff.y * PANEL.h;
      const r = Math.max(21, diff.r * PANEL.w * 0.68);
      let scale = 1;
      if (game.foundPop && game.foundPop.id === diff.id) {
        const t = game.foundPop.t / 0.55;
        scale = 1 + Math.sin(Math.min(t, 1) * Math.PI) * 0.35;
      }
      foundMarker(ctx, cx, cy, r, scale);
    }
    if (game.hintTarget) {
      const diff = game.level.diffs.find((d) => d.id === game.hintTarget);
      if (diff) hintPulse(ctx, panel.x + diff.x * PANEL.w, PANEL.y + diff.y * PANEL.h, game);
    }
    if (game.wrongFlash) {
      const wf = game.wrongFlash;
      const isThisPanel = (wf.panel === 'left') === (panel.x === PANEL.leftX);
      if (isThisPanel) {
        const cx = panel.x + wf.x * PANEL.w;
        const cy = PANEL.y + wf.y * PANEL.h;
        const a = Math.max(0, 1 - wf.t / 0.7);
        ctx.strokeStyle = `rgba(255,70,60,${a})`;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const s = 17;
        ctx.beginPath();
        ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
        ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 26 + wf.t * 30, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,70,60,${a * 0.6})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.save();
        ctx.globalAlpha = a;
        text(ctx, '−5s', cx + 34, cy - 26 - wf.t * 36,
          { size: 26, weight: 800, color: '#ff6b5e', align: 'center' });
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
  }
}

function footer(ctx, game) {
  if (game.messageTimer > 0 && game.message) {
    ctx.font = `600 21px ${FONT}`;
    const mw = ctx.measureText(game.message).width;
    roundRect(ctx, VIEW.w / 2 - mw / 2 - 22, 686, mw + 44, 40, 20);
    ctx.fillStyle = 'rgba(10,24,42,0.92)'; ctx.fill();
    ctx.strokeStyle = '#c9a24c'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, game.message, VIEW.w / 2, 707, { size: 21, weight: 600, color: '#ffe9a8', align: 'center' });
  } else if (game.state === 'playing') {
    text(ctx, 'Click a difference on either picture', VIEW.w / 2, 706,
      { size: 19, color: '#9db8d4', align: 'center' });
  }
  text(ctx,
    'H hint  ·  P pause  ·  R restart level  ·  M mute  ·  wrong click −5s  ·  hint −8s',
    VIEW.w / 2, 744, { size: 16, color: '#6d86a3', align: 'center' });
  if (game.bestCombo >= 2) {
    text(ctx, `Best combo ×${game.bestCombo}`, 28, 744, { size: 15, color: '#6d86a3' });
  }
  text(ctx, `Level score ${game.levelScore}`, VIEW.w - 28, 744,
    { size: 15, color: '#6d86a3', align: 'right' });
}

function star(ctx, cx, cy, r, filled, scale = 1) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = (i % 2 ? r * 0.45 : r) * scale;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#f2c14e' : 'rgba(120,140,165,0.35)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#c9922e' : 'rgba(120,140,165,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function overlayCard(ctx, title, titleColor = '#f2d492') {
  ctx.fillStyle = 'rgba(5,12,22,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const card = { x: 390, y: 196, w: 500, h: 452 };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  roundRect(ctx, card.x, card.y, card.w, card.h, 20);
  ctx.fillStyle = '#12263f';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, card.x, card.y, card.w, card.h, 20);
  ctx.strokeStyle = '#c9a24c';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, title, VIEW.w / 2, card.y + 58, { size: 40, weight: 700, font: SERIF, color: titleColor, align: 'center' });
  return card;
}

function drawMenu(ctx, game) {
  text(ctx, 'TWIN HARBOR', VIEW.w / 2, 78, { size: 58, weight: 700, font: SERIF, color: '#f2d492', align: 'center', spacing: 3 });
  text(ctx, 'Two pictures. A handful of sneaky changes. One ticking clock.',
    VIEW.w / 2, 128, { size: 21, color: '#cfe0f2', align: 'center' });
  text(ctx, 'Click every difference before time runs out — wrong clicks cost 5 seconds, hints cost 8.',
    VIEW.w / 2, 160, { size: 17, color: '#9db8d4', align: 'center' });
  LEVELS.forEach((level, i) => {
    const card = menuCardRect(i);
    const locked = i >= game.unlocked;
    roundRect(ctx, card.x, card.y, card.w, card.h, 14);
    ctx.fillStyle = '#12263f';
    ctx.fill();
    ctx.strokeStyle = locked ? '#2c4258' : '#c9a24c';
    ctx.lineWidth = locked ? 1.6 : 2.2;
    ctx.stroke();
    // live miniature of the scene (original side)
    ctx.save();
    roundRect(ctx, card.x + 10, card.y + 10, card.w - 20, 118, 9);
    ctx.clip();
    ctx.translate(card.x + 10, card.y + 10);
    paintScene(ctx, i, card.w - 20, 118, new Set());
    if (locked) {
      ctx.fillStyle = 'rgba(8,16,28,0.62)';
      ctx.fillRect(0, 0, card.w - 20, 118);
    }
    ctx.restore();
    text(ctx, `${i + 1}. ${level.name}`, card.x + 18, card.y + 152,
      { size: 21, weight: 700, font: SERIF, color: locked ? '#7d8ea3' : '#f2ead8' });
    text(ctx, locked ? 'Finish the previous level to unlock'
      : `${level.diffs.length} differences · ${level.time}s · ${level.hints} hints`,
      card.x + 18, card.y + 182, { size: 15, color: '#9db8d4' });
    for (let s = 0; s < 3; s++) {
      star(ctx, card.x + card.w - 88 + s * 32, card.y + 158, 13, game.bestStars[i] > s);
    }
    text(ctx, `Press ${i + 1}`, card.x + card.w - 18, card.y + 188,
      { size: 13, color: '#6d86a3', align: 'right' });
  });
  text(ctx, 'Keys: 1–6 choose level · H hint · P pause · R restart · M mute',
    VIEW.w / 2, 758, { size: 16, color: '#6d86a3', align: 'center' });
  if (game.totalScore > 0) {
    text(ctx, `Total score ${game.totalScore}`, VIEW.w / 2, 190, { size: 17, weight: 700, color: '#7fe8a8', align: 'center' });
  }
}

function drawOverlay(ctx, game) {
  if (game.state === 'paused') {
    overlayCard(ctx, 'Paused');
    text(ctx, `${game.level.name} — ${game.remaining} difference${game.remaining === 1 ? '' : 's'} still hiding.`,
      VIEW.w / 2, 330, { size: 19, color: '#cfe0f2', align: 'center' });
    text(ctx, 'The clock is stopped. Take a breath.', VIEW.w / 2, 364,
      { size: 17, color: '#9db8d4', align: 'center' });
    button(ctx, PRIMARY_BTN, 'Resume  (P)', { fill: '#1d6b3c', stroke: '#3fae6a', size: 21 });
    button(ctx, SECONDARY_BTN, 'Back to menu', { size: 17 });
  } else if (game.state === 'level-complete') {
    overlayCard(ctx, 'Level complete!');
    for (let s = 0; s < 3; s++) {
      const appear = Math.max(0, Math.min(1, (game.elapsed - 0.25 - s * 0.28) / 0.3));
      const scale = appear <= 0 ? 0.01 : 0.6 + 0.4 * appear + Math.sin(appear * Math.PI) * 0.25;
      star(ctx, VIEW.w / 2 - 74 + s * 74, 338, 34, game.stars > s, scale);
    }
    text(ctx, `Level score ${game.levelScore}   ·   Total ${game.totalScore}`,
      VIEW.w / 2, 404, { size: 21, weight: 700, color: '#eef2f8', align: 'center' });
    text(ctx, game.mistakes === 0 ? 'Flawless — not one wrong click.'
      : `${game.mistakes} wrong click${game.mistakes === 1 ? '' : 's'} · best combo ×${game.bestCombo}`,
      VIEW.w / 2, 440, { size: 17, color: '#9db8d4', align: 'center' });
    button(ctx, PRIMARY_BTN, `Next: ${LEVELS[game.levelIndex + 1].name}  (Enter)`,
      { fill: '#1d6b3c', stroke: '#3fae6a', size: 20 });
    button(ctx, SECONDARY_BTN, 'Back to menu', { size: 17 });
  } else if (game.state === 'game-over') {
    overlayCard(ctx, 'Out of time', '#ff9d8a');
    text(ctx, `${game.remaining} difference${game.remaining === 1 ? ' was' : 's were'} still hiding in ${game.level.name}.`,
      VIEW.w / 2, 340, { size: 20, color: '#cfe0f2', align: 'center' });
    text(ctx, `You found ${game.foundCount} of ${game.totalDiffs}. The harbour keeps its secrets… this time.`,
      VIEW.w / 2, 378, { size: 17, color: '#9db8d4', align: 'center' });
    button(ctx, PRIMARY_BTN, 'Try again  (Enter)', { fill: '#8c3a26', stroke: '#e07a5c', size: 21 });
    button(ctx, SECONDARY_BTN, 'Back to menu', { size: 17 });
  } else if (game.state === 'victory') {
    overlayCard(ctx, 'Harbour master!');
    const totalStars = game.bestStars.reduce((a, b) => a + b, 0);
    for (let s = 0; s < 3; s++) {
      const appear = Math.max(0, Math.min(1, (game.elapsed - 0.25 - s * 0.28) / 0.3));
      star(ctx, VIEW.w / 2 - 74 + s * 74, 338, 34, true, appear <= 0 ? 0.01 : 0.6 + 0.4 * appear);
    }
    text(ctx, `All six scenes cleared · ${totalStars}/18 stars`,
      VIEW.w / 2, 404, { size: 21, weight: 700, color: '#eef2f8', align: 'center' });
    text(ctx, `Final score ${game.totalScore}`, VIEW.w / 2, 440,
      { size: 19, color: '#7fe8a8', align: 'center' });
    button(ctx, PRIMARY_BTN, 'Play again  (Enter)', { fill: '#1d6b3c', stroke: '#3fae6a', size: 21 });
    button(ctx, SECONDARY_BTN, 'Back to menu', { size: 17 });
  }
}

export function render(ctx, game) {
  background(ctx);
  if (game.state === 'menu') {
    drawMenu(ctx, game);
    button(ctx, MUTE_BTN, audio.muted ? 'Sound: off' : 'Sound: on', { size: 14, fill: '#16293f' });
    return;
  }
  header(ctx, game);
  hud(ctx, game);
  drawPanels(ctx, game);
  footer(ctx, game);
  if (game.state !== 'playing') drawOverlay(ctx, game);
}
