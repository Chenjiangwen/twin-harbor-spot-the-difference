// scene-painters.js — every Twin Harbor scene, painted procedurally.
//
// No images, no fonts, no network: each level is drawn from gradients,
// shapes and a seeded random generator. paintScene() is called twice per
// frame — once for the left "Original" panel with an empty mutation set,
// once for the right panel with the level's difference ids. Because the
// generator is re-seeded from the level seed on every call, both panels get
// byte-for-byte the same base scene; the only differences on the right are
// the deliberate mutations, each guarded by `mut.has('<id>')`.
//
// Scenes are intentionally busy — rows of windows, strings of lanterns,
// beds of flowers — so a single changed element hides in plain sight.
// Mutated elements are drawn at the exact normalised coordinates declared
// in levels.js (via diffDef), so markers and hit-tests always line up.

import { LEVELS, diffDef } from './levels.js';

// ---- deterministic randomness -------------------------------------------
// mulberry32: tiny, fast, and identical across browsers for a given seed.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- small drawing helpers (all coordinates normalised 0..1) ------------

function skyGrad(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function disc(ctx, w, h, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x * w, y * h, r * w, 0, Math.PI * 2);
  ctx.fill();
}

function glow(ctx, w, h, x, y, r, color) {
  const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect((x - r) * w, (y - r) * h, r * 2 * w, r * 2 * h);
}

function cloud(ctx, w, h, x, y, s, color) {
  ctx.fillStyle = color;
  for (const [dx, dy, r] of [[0, 0, 0.045], [-0.04, 0.012, 0.033], [0.042, 0.01, 0.036], [0.005, -0.02, 0.034]]) {
    ctx.beginPath();
    ctx.arc((x + dx * s) * w, (y + dy * s) * h, r * s * w, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect((x - 0.062 * s) * w, y * h, 0.124 * s * w, 0.026 * s * h);
}

function stars(ctx, w, h, rand, count, maxY = 0.55) {
  for (let i = 0; i < count; i++) {
    const x = rand(), y = rand() * maxY, r = 0.8 + rand() * 1.7;
    ctx.fillStyle = `rgba(255,255,240,${0.35 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x * w, y * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function gull(ctx, w, h, x, y, s, color = 'rgba(40,55,75,0.85)') {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, 0.004 * w);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc((x - 0.016 * s) * w, y * h, 0.017 * s * w, Math.PI * 1.15, Math.PI * 1.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((x + 0.016 * s) * w, y * h, 0.017 * s * w, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
}

function pine(ctx, w, h, x, baseY, s, trunk, leaf, snow = null) {
  ctx.fillStyle = trunk;
  ctx.fillRect((x - 0.008 * s) * w, (baseY - 0.05 * s) * h, 0.016 * s * w, 0.05 * s * h);
  for (let i = 0; i < 3; i++) {
    const tierY = baseY - 0.04 * s - i * 0.085 * s;
    const half = (0.075 - i * 0.018) * s;
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.moveTo((x - half) * w, tierY * h);
    ctx.lineTo(x * w, (tierY - 0.13 * s) * h);
    ctx.lineTo((x + half) * w, tierY * h);
    ctx.closePath();
    ctx.fill();
    if (snow) {
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo((x - half * 0.55) * w, (tierY - 0.055 * s) * h);
      ctx.lineTo(x * w, (tierY - 0.13 * s) * h);
      ctx.lineTo((x + half * 0.55) * w, (tierY - 0.055 * s) * h);
      ctx.quadraticCurveTo(x * w, (tierY - 0.03 * s) * h, (x - half * 0.55) * w, (tierY - 0.055 * s) * h);
      ctx.fill();
    }
  }
}

function roundTree(ctx, w, h, x, baseY, s, trunk, leafA, leafB, rand) {
  ctx.fillStyle = trunk;
  ctx.beginPath();
  ctx.moveTo((x - 0.014 * s) * w, baseY * h);
  ctx.quadraticCurveTo(x * w, (baseY - 0.14 * s) * h, (x + 0.012 * s) * w, (baseY - 0.2 * s) * h);
  ctx.lineTo((x + 0.02 * s) * w, baseY * h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.5;
    const cx = x + Math.cos(a) * 0.055 * s;
    const cy = baseY - 0.27 * s + Math.sin(a) * 0.075 * s;
    disc(ctx, w, h, cx, cy, (0.052 + rand() * 0.025) * s, i % 2 ? leafA : leafB);
  }
  disc(ctx, w, h, x, baseY - 0.28 * s, 0.07 * s, leafA);
}

function house(ctx, w, h, x, baseY, s, wall, roof, winLit, rand, litChance = 0.45) {
  const bw = 0.13 * s, bh = 0.17 * s;
  ctx.fillStyle = wall;
  ctx.fillRect((x - bw / 2) * w, (baseY - bh) * h, bw * w, bh * h);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo((x - bw * 0.62) * w, (baseY - bh) * h);
  ctx.lineTo(x * w, (baseY - bh - 0.085 * s) * h);
  ctx.lineTo((x + bw * 0.62) * w, (baseY - bh) * h);
  ctx.closePath();
  ctx.fill();
  // door
  ctx.fillStyle = 'rgba(60,40,30,0.9)';
  ctx.fillRect((x - 0.016 * s) * w, (baseY - 0.075 * s) * h, 0.032 * s * w, 0.075 * s * h);
  // windows: two columns, two rows
  for (const dx of [-0.038, 0.038]) {
    for (const dy of [0.115, 0.055]) {
      const lit = rand() < litChance;
      ctx.fillStyle = lit ? winLit : 'rgba(35,50,70,0.85)';
      ctx.fillRect((x + dx * s - 0.014 * s) * w, (baseY - dy * s - 0.02 * s) * h, 0.028 * s * w, 0.04 * s * h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect((x + dx * s - 0.014 * s) * w, (baseY - dy * s - 0.02 * s) * h, 0.028 * s * w, 0.04 * s * h);
    }
  }
}

function lampPost(ctx, w, h, x, baseY, s, lit) {
  ctx.strokeStyle = '#2c3440';
  ctx.lineWidth = Math.max(2, 0.005 * w);
  ctx.beginPath();
  ctx.moveTo(x * w, baseY * h);
  ctx.lineTo(x * w, (baseY - 0.19 * s) * h);
  ctx.stroke();
  if (lit) glow(ctx, w, h, x, baseY - 0.205 * s, 0.075 * s, 'rgba(255,214,120,0.55)');
  disc(ctx, w, h, x, baseY - 0.205 * s, 0.017 * s, lit ? '#ffe3a1' : '#5a6675');
  ctx.strokeStyle = '#2c3440';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x * w, (baseY - 0.205 * s) * h, 0.017 * s * w, 0, Math.PI * 2);
  ctx.stroke();
}

function barrel(ctx, w, h, x, baseY, s, body = '#8a5a34') {
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x * w, (baseY - 0.035 * s) * h, 0.026 * s * w, 0.037 * s * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,30,15,0.65)';
  ctx.lineWidth = 2;
  for (const dy of [0.012, 0.058]) {
    ctx.beginPath();
    ctx.ellipse(x * w, (baseY - dy * s) * h, 0.026 * s * w, 0.008 * s * h, 0, 0, Math.PI);
    ctx.stroke();
  }
}

function buoy(ctx, w, h, x, y, s, colorA, colorB) {
  ctx.fillStyle = colorA;
  ctx.beginPath();
  ctx.moveTo((x - 0.024 * s) * w, (y + 0.028 * s) * h);
  ctx.lineTo((x - 0.012 * s) * w, (y - 0.03 * s) * h);
  ctx.lineTo((x + 0.012 * s) * w, (y - 0.03 * s) * h);
  ctx.lineTo((x + 0.024 * s) * w, (y + 0.028 * s) * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colorB;
  ctx.fillRect((x - 0.019 * s) * w, (y - 0.006 * s) * h, 0.038 * s * w, 0.016 * s * h);
  disc(ctx, w, h, x, y - 0.042 * s, 0.009 * s, colorA);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x * w, (y + 0.034 * s) * h, 0.038 * s * w, 0.009 * s * h, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function waterSparkles(ctx, w, h, rand, y0, y1, count, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand(), y = y0 + rand() * (y1 - y0), len = 0.012 + rand() * 0.035;
    ctx.lineWidth = 1 + rand() * 1.8;
    ctx.globalAlpha = 0.25 + rand() * 0.55;
    ctx.beginPath();
    ctx.moveTo(x * w, y * h);
    ctx.lineTo((x + len) * w, y * h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- Level 1: Harbor Dawn ------------------------------------------------

function paintHarbor(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(0, id);
  skyGrad(ctx, w, h, [[0, '#2e4a7a'], [0.34, '#7d7fb8'], [0.52, '#e8907c'], [0.62, '#f7c873']]);
  // rising sun + halo, low over the water
  glow(ctx, w, h, 0.5, 0.60, 0.34, 'rgba(255,190,110,0.65)');
  disc(ctx, w, h, 0.5, 0.60, 0.052, '#ffd98a');
  disc(ctx, w, h, 0.5, 0.60, 0.044, '#fff0bd');
  // clouds (one small one is a difference)
  cloud(ctx, w, h, 0.16, 0.10, 1.15, 'rgba(255,205,190,0.85)');
  cloud(ctx, w, h, 0.42, 0.07, 0.9, 'rgba(240,195,205,0.8)');
  cloud(ctx, w, h, 0.90, 0.09, 1.0, 'rgba(255,210,195,0.85)');
  if (!mut.has('cloud-gone')) {
    const c = P('cloud-gone');
    cloud(ctx, w, h, c.x, c.y, 0.72, 'rgba(255,220,200,0.9)');
  }
  // gulls (one is a difference)
  gull(ctx, w, h, 0.30, 0.20, 1.0);
  gull(ctx, w, h, 0.38, 0.16, 0.8);
  gull(ctx, w, h, 0.60, 0.22, 0.9);
  gull(ctx, w, h, 0.74, 0.28, 0.7);
  if (!mut.has('gull-missing')) {
    const g = P('gull-missing');
    gull(ctx, w, h, g.x, g.y, 1.05);
  }
  // distant headland
  ctx.fillStyle = '#46557e';
  ctx.beginPath();
  ctx.moveTo(0, 0.60 * h);
  ctx.quadraticCurveTo(0.14 * w, 0.50 * h, 0.30 * w, 0.585 * h);
  ctx.quadraticCurveTo(0.70 * w, 0.545 * h, 0.84 * w, 0.575 * h);
  ctx.lineTo(w, 0.60 * h);
  ctx.lineTo(w, 0.64 * h);
  ctx.lineTo(0, 0.64 * h);
  ctx.closePath();
  ctx.fill();
  // sea
  const sea = ctx.createLinearGradient(0, 0.62 * h, 0, h);
  sea.addColorStop(0, '#e8a06a');
  sea.addColorStop(0.18, '#7d7fae');
  sea.addColorStop(1, '#2c4a72');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0.62 * h, w, 0.38 * h);
  // sun glitter path
  for (let i = 0; i < 46; i++) {
    const y = 0.635 + rand() * 0.33;
    const spread = 0.03 + (y - 0.62) * 0.22;
    const x = 0.5 + (rand() - 0.5) * 2 * spread;
    ctx.strokeStyle = `rgba(255,205,130,${0.35 + rand() * 0.5})`;
    ctx.lineWidth = 1.4 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x * w, y * h);
    ctx.lineTo((x + 0.015 + rand() * 0.03) * w, y * h);
    ctx.stroke();
  }
  waterSparkles(ctx, w, h, rand, 0.65, 0.97, 60, 'rgba(200,220,255,0.8)');
  // harbour houses along the shore (right of centre)
  const houseCols = [['#e8d8c8', '#9c4a3c'], ['#dcc7a8', '#7a4a5e'], ['#e5e0d0', '#4a6a7a'], ['#d8b898', '#8c3f34']];
  const houseX = [0.545, 0.628, 0.712, 0.788];
  houseX.forEach((hx, i) => {
    house(ctx, w, h, hx, 0.625, 0.92, houseCols[i][0], houseCols[i][1], '#ffd98a', rand, 0.35);
  });
  // the difference window: one specific pane of the second house
  const win = P('window-lit');
  ctx.fillStyle = mut.has('window-lit') ? '#ffe9a8' : 'rgba(35,50,70,0.9)';
  ctx.fillRect((win.x - 0.013) * w, (win.y - 0.018) * h, 0.026 * w, 0.036 * h);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.strokeRect((win.x - 0.013) * w, (win.y - 0.018) * h, 0.026 * w, 0.036 * h);
  if (mut.has('window-lit')) glow(ctx, w, h, win.x, win.y, 0.045, 'rgba(255,220,140,0.6)');
  // lighthouse on its rock (right)
  ctx.fillStyle = '#3d4a63';
  ctx.beginPath();
  ctx.moveTo(0.795 * w, 0.66 * h);
  ctx.quadraticCurveTo(0.862 * w, 0.60 * h, 0.93 * w, 0.66 * h);
  ctx.lineTo(0.945 * w, 0.70 * h);
  ctx.lineTo(0.785 * w, 0.70 * h);
  ctx.closePath();
  ctx.fill();
  const lx = 0.862;
  for (let i = 0; i < 4; i++) {
    const yTop = 0.315 + i * 0.072, yBot = yTop + 0.072;
    const halfTop = 0.020 + i * 0.0035, halfBot = 0.020 + (i + 1) * 0.0035;
    ctx.fillStyle = i % 2 ? '#c8452f' : '#f2ead8';
    ctx.beginPath();
    ctx.moveTo((lx - halfTop) * w, yTop * h);
    ctx.lineTo((lx + halfTop) * w, yTop * h);
    ctx.lineTo((lx + halfBot) * w, yBot * h);
    ctx.lineTo((lx - halfBot) * w, yBot * h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2c3440';
  ctx.fillRect((lx - 0.027) * w, 0.300 * h, 0.054 * w, 0.016 * h); // gallery
  const lamp = P('lamp-dark');
  if (!mut.has('lamp-dark')) glow(ctx, w, h, lamp.x, lamp.y, 0.11, 'rgba(255,230,160,0.75)');
  ctx.fillStyle = mut.has('lamp-dark') ? '#46505e' : '#ffe9a8';
  ctx.fillRect((lx - 0.016) * w, 0.268 * h, 0.032 * w, 0.033 * h);
  ctx.fillStyle = '#2c3440';
  ctx.beginPath();
  ctx.moveTo((lx - 0.024) * w, 0.268 * h);
  ctx.lineTo(lx * w, 0.238 * h);
  ctx.lineTo((lx + 0.024) * w, 0.268 * h);
  ctx.closePath();
  ctx.fill();
  // dock (left foreground)
  ctx.fillStyle = '#5e4630';
  ctx.fillRect(0, 0.765 * h, 0.30 * w, 0.022 * h);
  ctx.fillStyle = '#4a3826';
  for (const px of [0.03, 0.12, 0.21, 0.285]) ctx.fillRect(px * w, 0.765 * h, 0.014 * w, 0.09 * h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const px of [0.03, 0.12, 0.21, 0.285]) {
    ctx.beginPath();
    ctx.ellipse((px + 0.007) * w, 0.862 * h, 0.024 * w, 0.007 * h, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  barrel(ctx, w, h, 0.045, 0.768, 1.0);
  barrel(ctx, w, h, 0.205, 0.768, 0.92, '#7a4e2c');
  barrel(ctx, w, h, 0.252, 0.768, 1.05);
  if (mut.has('extra-barrel')) {
    const b = P('extra-barrel');
    barrel(ctx, w, h, b.x, 0.768, 0.98, '#96683c');
  }
  // crates + coiled rope on the dock
  ctx.fillStyle = '#a87c4c';
  ctx.fillRect(0.145 * w, 0.722 * h, 0.042 * w, 0.043 * h);
  ctx.strokeStyle = 'rgba(70,45,20,0.7)';
  ctx.strokeRect(0.145 * w, 0.722 * h, 0.042 * w, 0.043 * h);
  ctx.beginPath();
  ctx.moveTo(0.145 * w, 0.722 * h); ctx.lineTo(0.187 * w, 0.765 * h);
  ctx.moveTo(0.187 * w, 0.722 * h); ctx.lineTo(0.145 * w, 0.765 * h);
  ctx.stroke();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0.275 * w, 0.758 * h, 0.020 * w, 0.008 * h, 0, 0, Math.PI * 2);
  ctx.stroke();
  // the big fishing boat (centre-left) — sail + pennant are differences
  const bx = 0.315, by = 0.700;
  ctx.strokeStyle = 'rgba(30,35,50,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx * w, 0.352 * h);
  ctx.lineTo(bx * w, by * h);
  ctx.stroke();
  const sail = P('sail-color');
  ctx.fillStyle = mut.has('sail-color') ? '#2e8b8b' : '#c8452f';
  ctx.beginPath();
  ctx.moveTo((bx + 0.008) * w, 0.385 * h);
  ctx.quadraticCurveTo((bx + 0.115) * w, sail.y * h, (bx + 0.008) * w, 0.668 * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo((bx + 0.008) * w, 0.385 * h);
  ctx.quadraticCurveTo((bx + 0.06) * w, sail.y * h, (bx + 0.008) * w, 0.668 * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo((bx - 0.008) * w, 0.405 * h);
  ctx.quadraticCurveTo((bx - 0.085) * w, 0.54 * h, (bx - 0.008) * w, 0.668 * h);
  ctx.closePath();
  ctx.fill();
  const pen = P('pennant');
  ctx.fillStyle = mut.has('pennant') ? '#f2c14e' : '#2e8b8b';
  ctx.beginPath();
  ctx.moveTo(bx * w, (pen.y - 0.016) * h);
  ctx.lineTo((bx + 0.052) * w, pen.y * h);
  ctx.lineTo(bx * w, (pen.y + 0.016) * h);
  ctx.closePath();
  ctx.fill();
  // hull
  ctx.fillStyle = '#6a3b2a';
  ctx.beginPath();
  ctx.moveTo((bx - 0.105) * w, by * h);
  ctx.lineTo((bx + 0.115) * w, by * h);
  ctx.quadraticCurveTo((bx + 0.085) * w, (by + 0.055) * h, bx * w, (by + 0.062) * h);
  ctx.quadraticCurveTo((bx - 0.075) * w, (by + 0.055) * h, (bx - 0.105) * w, by * h);
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect((bx - 0.105) * w, by * h, 0.22 * w, 0.010 * h);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(bx * w, (by + 0.068) * h, 0.115 * w, 0.012 * h, 0, 0, Math.PI * 2);
  ctx.stroke();
  // small boat far right + buoy (difference) + another buoy for cover
  ctx.fillStyle = '#4a5a74';
  ctx.beginPath();
  ctx.moveTo(0.665 * w, 0.715 * h);
  ctx.lineTo(0.735 * w, 0.715 * h);
  ctx.lineTo(0.718 * w, 0.742 * h);
  ctx.lineTo(0.680 * w, 0.742 * h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#333e52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.700 * w, 0.640 * h);
  ctx.lineTo(0.700 * w, 0.715 * h);
  ctx.stroke();
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.moveTo(0.704 * w, 0.648 * h);
  ctx.lineTo(0.732 * w, 0.712 * h);
  ctx.lineTo(0.704 * w, 0.712 * h);
  ctx.closePath();
  ctx.fill();
  const bu = P('buoy-color');
  buoy(ctx, w, h, bu.x, bu.y, 1.0, mut.has('buoy-color') ? '#e8a13c' : '#c8452f', '#f2ead8');
  buoy(ctx, w, h, 0.855, 0.845, 0.85, '#2e8b8b', '#f2ead8');
  buoy(ctx, w, h, 0.150, 0.905, 0.8, '#c8452f', '#f2ead8');
}

// ---- Level 2: Night Market -----------------------------------------------

function lantern(ctx, w, h, x, y, s, color, lit = true) {
  if (lit) glow(ctx, w, h, x, y, 0.062 * s, 'rgba(255,190,110,0.40)');
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x * w, y * h, 0.021 * s * w, 0.027 * s * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,20,0.45)';
  ctx.lineWidth = 1;
  for (const f of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x * w, y * h, Math.abs(f) * 0.021 * s * w + 0.001, 0.027 * s * h, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect((x - 0.009 * s) * w, (y - 0.033 * s) * h, 0.018 * s * w, 0.007 * s * h);
  ctx.strokeStyle = '#e8b34c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x * w, (y + 0.027 * s) * h);
  ctx.lineTo(x * w, (y + 0.048 * s) * h);
  ctx.stroke();
}

function stall(ctx, w, h, x, baseY, s, awningA, awningB, goods, rand) {
  // counter
  ctx.fillStyle = '#5e4630';
  ctx.fillRect((x - 0.105 * s) * w, (baseY - 0.11 * s) * h, 0.21 * s * w, 0.11 * s * h);
  ctx.fillStyle = '#77593a';
  ctx.fillRect((x - 0.112 * s) * w, (baseY - 0.125 * s) * h, 0.224 * s * w, 0.018 * s * h);
  // posts
  ctx.fillStyle = '#4a3826';
  ctx.fillRect((x - 0.10 * s) * w, (baseY - 0.34 * s) * h, 0.012 * s * w, 0.34 * s * h);
  ctx.fillRect((x + 0.088 * s) * w, (baseY - 0.34 * s) * h, 0.012 * s * w, 0.34 * s * h);
  // striped awning with scalloped edge
  const aw = 0.125 * s, ay = baseY - 0.40 * s;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? awningA : awningB;
    const sx = x - aw + (i * 2 * aw) / 7;
    ctx.beginPath();
    ctx.moveTo(sx * w, (ay + 0.055 * s) * h);
    ctx.lineTo((sx + aw * 0.28) * w, ay * h);
    ctx.lineTo((sx + (2 * aw) / 7 + aw * 0.28) * w, ay * h);
    ctx.lineTo((sx + (2 * aw) / 7) * w, (ay + 0.055 * s) * h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc((sx + aw / 7) * w, (ay + 0.055 * s) * h, (aw / 7) * w, 0, Math.PI);
    ctx.fill();
  }
  // goods: little piles of round things on the counter
  for (let pile = 0; pile < 3; pile++) {
    const gx = x - 0.065 * s + pile * 0.065 * s;
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect((gx - 0.028 * s) * w, (baseY - 0.145 * s) * h, 0.056 * s * w, 0.022 * s * h);
    for (let i = 0; i < 7; i++) {
      disc(ctx, w, h, gx + (rand() - 0.5) * 0.04 * s, baseY - 0.152 * s - rand() * 0.02 * s,
        0.011 * s, goods[(pile + i) % goods.length]);
    }
  }
}

function paintMarket(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(1, id);
  skyGrad(ctx, w, h, [[0, '#141c3a'], [0.45, '#2a2a55'], [0.72, '#4a3560'], [1, '#33264a']]);
  stars(ctx, w, h, rand, 90, 0.5);
  // crescent moon (flip is a difference)
  const moon = P('moon-flip');
  glow(ctx, w, h, moon.x, moon.y, 0.10, 'rgba(240,240,200,0.35)');
  disc(ctx, w, h, moon.x, moon.y, 0.034, '#f5eeda');
  disc(ctx, w, h, moon.x + (mut.has('moon-flip') ? -0.016 : 0.016), moon.y - 0.006, 0.030, '#1d2447');
  // rooftops silhouette
  ctx.fillStyle = '#1c1f3d';
  const roofs = [[0, 0.34, 0.16], [0.14, 0.30, 0.15], [0.30, 0.36, 0.17], [0.48, 0.31, 0.15], [0.64, 0.35, 0.16], [0.81, 0.30, 0.19]];
  for (const [rx, ry, rw] of roofs) {
    ctx.fillRect(rx * w, ry * h, rw * w, (0.62 - ry) * h);
    ctx.beginPath();
    ctx.moveTo((rx - 0.012) * w, ry * h);
    ctx.lineTo((rx + rw / 2) * w, (ry - 0.055) * h);
    ctx.lineTo((rx + rw + 0.012) * w, ry * h);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      if (rand() < 0.55) {
        ctx.fillStyle = 'rgba(255,205,120,0.85)';
        ctx.fillRect((rx + 0.02 + rand() * (rw - 0.05)) * w, (ry + 0.04 + rand() * 0.16) * h, 0.016 * w, 0.026 * h);
        ctx.fillStyle = '#1c1f3d';
      }
    }
  }
  // street
  const street = ctx.createLinearGradient(0, 0.62 * h, 0, h);
  street.addColorStop(0, '#4a3a52');
  street.addColorStop(1, '#2a2138');
  ctx.fillStyle = street;
  ctx.fillRect(0, 0.62 * h, w, 0.38 * h);
  // warm light pools on the street
  for (const px of [0.18, 0.5, 0.82]) glow(ctx, w, h, px, 0.86, 0.24, 'rgba(255,180,100,0.20)');
  // cobble hints
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const x = rand(), y = 0.80 + rand() * 0.19;
    ctx.beginPath();
    ctx.ellipse(x * w, y * h, (0.02 + rand() * 0.025) * w, 0.008 * h, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // string lights: two catenary swags (one bulb out is a difference)
  const bulbOut = P('bulb-out');
  for (const [x0, x1, yTop, sag] of [[0.02, 0.52, 0.10, 0.10], [0.48, 0.98, 0.08, 0.11]]) {
    ctx.strokeStyle = 'rgba(20,16,30,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = x0 + (x1 - x0) * t;
      const y = yTop + Math.sin(t * Math.PI) * sag;
      if (i === 0) ctx.moveTo(x * w, y * h); else ctx.lineTo(x * w, y * h);
    }
    ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const x = x0 + (x1 - x0) * t;
      const y = yTop + Math.sin(t * Math.PI) * sag + 0.016;
      const isOut = mut.has('bulb-out') && Math.abs(x - bulbOut.x) < 0.02 && Math.abs(y - bulbOut.y) < 0.03;
      const cols = ['#ffd98a', '#ff9d7a', '#a8e6c9', '#9dc4ff'];
      if (!isOut) glow(ctx, w, h, x, y, 0.030, 'rgba(255,210,140,0.45)');
      disc(ctx, w, h, x, y, 0.0075, isOut ? '#4a4a5e' : cols[i % 4]);
    }
  }
  // hanging lantern rows (colour + missing are differences)
  const lanternRow = [
    [0.085, 0.235, '#e05252'], [0.160, 0.255, '#f2a03c'], [0.315, 0.240, '#e05252'],
    [0.400, 0.262, '#f2c14e'], [0.600, 0.240, '#e05252'], [0.685, 0.262, '#f2a03c'],
    [0.845, 0.235, '#e05252'], [0.925, 0.255, '#f2c14e'],
  ];
  ctx.strokeStyle = 'rgba(20,16,30,0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0.205 * h);
  ctx.quadraticCurveTo(0.5 * w, 0.265 * h, w, 0.205 * h);
  ctx.stroke();
  for (const [lx, ly, col] of lanternRow) lantern(ctx, w, h, lx, ly, 0.95, col);
  const lb = P('lantern-blue');
  lantern(ctx, w, h, lb.x, lb.y, 1.0, mut.has('lantern-blue') ? '#4a7fd4' : '#e05252');
  if (!mut.has('lantern-gone')) {
    const lg = P('lantern-gone');
    lantern(ctx, w, h, lg.x, lg.y, 1.0, '#f2a03c');
  }
  // three stalls; left awning stripes + centre sign number are differences
  const awn = P('awning-stripe');
  stall(ctx, w, h, 0.180, 0.845, 1.0,
    mut.has('awning-stripe') ? '#3f7d6b' : '#c8452f', '#f2ead8',
    ['#e05252', '#f2a03c', '#a8c95e'], rand);
  stall(ctx, w, h, 0.500, 0.865, 1.06, '#3f6d9e', '#f2ead8',
    ['#f2c14e', '#e87aa1', '#8fd0c5'], rand);
  stall(ctx, w, h, 0.820, 0.845, 1.0, '#7a4a8c', '#f2ead8',
    ['#e8e2d2', '#e05252', '#f2a03c'], rand);
  // hanging sign with a big number over the centre stall
  const sign = P('sign-number');
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo((sign.x - 0.03) * w, (sign.y - 0.075) * h);
  ctx.lineTo((sign.x - 0.03) * w, (sign.y - 0.045) * h);
  ctx.moveTo((sign.x + 0.03) * w, (sign.y - 0.075) * h);
  ctx.lineTo((sign.x + 0.03) * w, (sign.y - 0.045) * h);
  ctx.stroke();
  ctx.fillStyle = '#8c2f26';
  ctx.fillRect((sign.x - 0.042) * w, (sign.y - 0.045) * h, 0.084 * w, 0.09 * h);
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  ctx.strokeRect((sign.x - 0.042) * w, (sign.y - 0.045) * h, 0.084 * w, 0.09 * h);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.round(0.062 * h)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mut.has('sign-number') ? '3' : '8', sign.x * w, (sign.y + 0.004) * h);
  // jars by the left stall (one recoloured)
  const jar = P('jar-color');
  const jarCols = ['#7a5a8c', '#4a7d8c', '#a85a3c'];
  [0.295, 0.360, 0.425].forEach((jx, i) => {
    const isDiff = Math.abs(jx - jar.x) < 0.01;
    ctx.fillStyle = isDiff && mut.has('jar-color') ? '#5e8c4a' : jarCols[i];
    ctx.beginPath();
    ctx.ellipse(jx * w, (0.845 - 0.038) * h, 0.027 * w, 0.040 * h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect((jx - 0.014) * w, (0.845 - 0.088) * h, 0.028 * w, 0.016 * h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse((jx - 0.010) * w, (0.845 - 0.048) * h, 0.007 * w, 0.024 * h, 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
  // crates + stools for clutter
  ctx.fillStyle = '#6a4e30';
  ctx.fillRect(0.625 * w, 0.795 * h, 0.05 * w, 0.05 * h);
  ctx.fillRect(0.640 * w, 0.750 * h, 0.042 * w, 0.045 * h);
  ctx.strokeStyle = 'rgba(40,26,14,0.7)';
  ctx.strokeRect(0.625 * w, 0.795 * h, 0.05 * w, 0.05 * h);
  ctx.strokeRect(0.640 * w, 0.750 * h, 0.042 * w, 0.045 * h);
  for (const sx of [0.115, 0.545, 0.905]) {
    ctx.fillStyle = '#8c3f34';
    ctx.fillRect((sx - 0.026) * w, 0.885 * h, 0.052 * w, 0.014 * h);
    ctx.fillRect((sx - 0.020) * w, 0.899 * h, 0.010 * w, 0.035 * h);
    ctx.fillRect((sx + 0.010) * w, 0.899 * h, 0.010 * w, 0.035 * h);
  }
  // steam wisps over the centre stall
  ctx.strokeStyle = 'rgba(240,240,255,0.35)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const sx of [0.46, 0.50, 0.54]) {
    ctx.beginPath();
    ctx.moveTo(sx * w, 0.685 * h);
    ctx.bezierCurveTo((sx - 0.012) * w, 0.645 * h, (sx + 0.014) * w, 0.620 * h, (sx - 0.004) * w, 0.580 * h);
    ctx.stroke();
  }
  // the cat (extra on the right panel)
  if (mut.has('extra-cat')) {
    const cat = P('extra-cat');
    ctx.fillStyle = '#23202e';
    ctx.beginPath();
    ctx.ellipse(cat.x * w, (cat.y + 0.012) * h, 0.030 * w, 0.020 * h, 0, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, w, h, cat.x - 0.030, cat.y - 0.012, 0.016, '#23202e');
    for (const dx of [-0.040, -0.022]) {
      ctx.beginPath();
      ctx.moveTo((cat.x + dx) * w, (cat.y - 0.022) * h);
      ctx.lineTo((cat.x + dx + 0.006) * w, (cat.y - 0.040) * h);
      ctx.lineTo((cat.x + dx + 0.012) * w, (cat.y - 0.022) * h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#23202e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo((cat.x + 0.028) * w, (cat.y + 0.008) * h);
    ctx.quadraticCurveTo((cat.x + 0.055) * w, (cat.y - 0.010) * h, (cat.x + 0.048) * w, (cat.y - 0.038) * h);
    ctx.stroke();
    disc(ctx, w, h, cat.x - 0.035, cat.y - 0.014, 0.0028, '#ffd98a');
    disc(ctx, w, h, cat.x - 0.025, cat.y - 0.014, 0.0028, '#ffd98a');
  }
}

// ---- Level 3: Botanical Garden -------------------------------------------

function flowerBed(ctx, w, h, x, y, s, cols, rand) {
  ctx.fillStyle = '#4a7d3c';
  ctx.beginPath();
  ctx.ellipse(x * w, y * h, 0.085 * s * w, 0.035 * s * h, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const fx = x + (rand() - 0.5) * 0.15 * s;
    const fy = y + (rand() - 0.5) * 0.05 * s;
    const col = cols[i % cols.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      disc(ctx, w, h, fx + Math.cos(a) * 0.006 * s, fy + Math.sin(a) * 0.006 * s, 0.0055 * s, col);
    }
    disc(ctx, w, h, fx, fy, 0.0035 * s, '#ffe9a8');
  }
}

function butterfly(ctx, w, h, x, y, s, colA, colB) {
  for (const dir of [-1, 1]) {
    ctx.fillStyle = colA;
    ctx.beginPath();
    ctx.ellipse((x + dir * 0.016 * s) * w, (y - 0.008 * s) * h, 0.017 * s * w, 0.011 * s * h, dir * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colB;
    ctx.beginPath();
    ctx.ellipse((x + dir * 0.013 * s) * w, (y + 0.009 * s) * h, 0.013 * s * w, 0.009 * s * h, dir * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.ellipse(x * w, y * h, 0.004 * s * w, 0.016 * s * h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintGarden(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(2, id);
  skyGrad(ctx, w, h, [[0, '#7ec8e8'], [0.4, '#bfe8f2'], [0.62, '#e8f6e0']]);
  glow(ctx, w, h, 0.88, 0.12, 0.20, 'rgba(255,240,180,0.8)');
  disc(ctx, w, h, 0.88, 0.12, 0.038, '#fff3b0');
  cloud(ctx, w, h, 0.18, 0.10, 1.0, 'rgba(255,255,255,0.95)');
  cloud(ctx, w, h, 0.52, 0.07, 0.8, 'rgba(255,255,255,0.9)');
  cloud(ctx, w, h, 0.70, 0.16, 0.65, 'rgba(255,255,255,0.85)');
  gull(ctx, w, h, 0.34, 0.18, 0.8, 'rgba(60,90,110,0.7)');
  gull(ctx, w, h, 0.42, 0.14, 0.65, 'rgba(60,90,110,0.7)');
  // rolling lawn
  const lawn = ctx.createLinearGradient(0, 0.52 * h, 0, h);
  lawn.addColorStop(0, '#8fce62');
  lawn.addColorStop(1, '#4e9e42');
  ctx.fillStyle = lawn;
  ctx.beginPath();
  ctx.moveTo(0, 0.58 * h);
  ctx.quadraticCurveTo(0.3 * w, 0.50 * h, 0.55 * w, 0.56 * h);
  ctx.quadraticCurveTo(0.8 * w, 0.60 * h, w, 0.54 * h);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // distant hedge + topiary cones
  ctx.fillStyle = '#3f7d3c';
  for (let i = 0; i < 12; i++) disc(ctx, w, h, 0.03 + i * 0.085, 0.565 + (i % 2) * 0.012, 0.038, i % 2 ? '#478a42' : '#3f7d3c');
  for (const tx of [0.06, 0.94]) {
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.moveTo((tx - 0.035) * w, 0.66 * h);
    ctx.lineTo(tx * w, 0.40 * h);
    ctx.lineTo((tx + 0.035) * w, 0.66 * h);
    ctx.closePath();
    ctx.fill();
    disc(ctx, w, h, tx, 0.395, 0.016, '#357a3a');
  }
  // apple tree (left) — one apple is a difference
  roundTree(ctx, w, h, 0.205, 0.72, 1.15, '#6a4a2e', '#4e9e42', '#63b34e', rand);
  const appleSpots = [[0.155, 0.42], [0.255, 0.40], [0.180, 0.50], [0.245, 0.52], [0.205, 0.335], [0.135, 0.50], [0.275, 0.47]];
  for (const [ax, ay] of appleSpots) {
    disc(ctx, w, h, ax, ay, 0.011, '#d63c30');
    disc(ctx, w, h, ax - 0.004, ay - 0.004, 0.0035, 'rgba(255,255,255,0.65)');
  }
  if (!mut.has('apple-missing')) {
    const ap = P('apple-missing');
    disc(ctx, w, h, ap.x, ap.y, 0.0115, '#d63c30');
    disc(ctx, w, h, ap.x - 0.004, ap.y - 0.004, 0.0035, 'rgba(255,255,255,0.65)');
  }
  // blossom tree (right) with birdhouse — roof colour is a difference
  roundTree(ctx, w, h, 0.845, 0.70, 1.05, '#6a4a2e', '#f2b8c6', '#f7ccd8', rand);
  for (let i = 0; i < 16; i++) {
    disc(ctx, w, h, 0.845 + (rand() - 0.5) * 0.17, 0.70 - 0.29 + (rand() - 0.5) * 0.16, 0.008, '#fff0f4');
  }
  const bh = P('birdhouse-roof');
  ctx.fillStyle = '#a87c4c';
  ctx.fillRect((bh.x - 0.024) * w, (bh.y - 0.005) * h, 0.048 * w, 0.055 * h);
  ctx.fillStyle = mut.has('birdhouse-roof') ? '#3f7d8c' : '#c8452f';
  ctx.beginPath();
  ctx.moveTo((bh.x - 0.032) * w, (bh.y - 0.005) * h);
  ctx.lineTo(bh.x * w, (bh.y - 0.048) * h);
  ctx.lineTo((bh.x + 0.032) * w, (bh.y - 0.005) * h);
  ctx.closePath();
  ctx.fill();
  disc(ctx, w, h, bh.x, bh.y + 0.018, 0.0095, '#3a2c1c');
  ctx.strokeStyle = '#6a4a2e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo((bh.x - 0.016) * w, (bh.y + 0.038) * h);
  ctx.lineTo((bh.x + 0.016) * w, (bh.y + 0.038) * h);
  ctx.stroke();
  // fountain (centre) — one arc is a difference
  const fx = 0.5;
  ctx.fillStyle = '#b8c4cc';
  ctx.beginPath();
  ctx.ellipse(fx * w, 0.735 * h, 0.135 * w, 0.038 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ec8e8';
  ctx.beginPath();
  ctx.ellipse(fx * w, 0.728 * h, 0.118 * w, 0.030 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  waterSparkles(ctx, w, h, rand, 0.712, 0.745, 14, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = '#9fb2bc';
  ctx.fillRect((fx - 0.014) * w, 0.585 * h, 0.028 * w, 0.135 * h);
  ctx.beginPath();
  ctx.ellipse(fx * w, 0.588 * h, 0.058 * w, 0.016 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ec8e8';
  ctx.beginPath();
  ctx.ellipse(fx * w, 0.584 * h, 0.048 * w, 0.012 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  disc(ctx, w, h, fx, 0.552, 0.013, '#9fb2bc');
  // water arcs
  ctx.strokeStyle = 'rgba(190,230,250,0.9)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const arc = (dir) => {
    ctx.beginPath();
    ctx.moveTo(fx * w, 0.552 * h);
    ctx.quadraticCurveTo((fx + dir * 0.075) * w, 0.470 * h, (fx + dir * 0.105) * w, 0.720 * h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx * w, 0.560 * h);
    ctx.quadraticCurveTo((fx + dir * 0.045) * w, 0.520 * h, (fx + dir * 0.052) * w, 0.600 * h);
    ctx.stroke();
  };
  arc(-1);
  if (!mut.has('fountain-arc')) arc(1);
  else { // right side only the small inner arc remains
    ctx.beginPath();
    ctx.moveTo(fx * w, 0.560 * h);
    ctx.quadraticCurveTo((fx + 0.045) * w, 0.520 * h, (fx + 0.052) * w, 0.600 * h);
    ctx.stroke();
  }
  for (let i = 0; i < 20; i++) {
    disc(ctx, w, h, fx + (rand() - 0.5) * 0.22, 0.55 + rand() * 0.17, 0.0028, 'rgba(220,245,255,0.9)');
  }
  // frog on the fountain rim (just for charm)
  disc(ctx, w, h, 0.405, 0.712, 0.013, '#58a83c');
  disc(ctx, w, h, 0.399, 0.700, 0.005, '#58a83c');
  disc(ctx, w, h, 0.411, 0.700, 0.005, '#58a83c');
  disc(ctx, w, h, 0.399, 0.700, 0.0022, '#1c2a14');
  disc(ctx, w, h, 0.411, 0.700, 0.0022, '#1c2a14');
  // winding path + stepping stones (extra stone is a difference)
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(0.44 * w, h);
  ctx.quadraticCurveTo(0.47 * w, 0.86 * h, 0.475 * w, 0.775 * h);
  ctx.lineTo(0.525 * w, 0.775 * h);
  ctx.quadraticCurveTo(0.545 * w, 0.88 * h, 0.58 * w, h);
  ctx.closePath();
  ctx.fill();
  const stones = [[0.505, 0.815], [0.495, 0.875], [0.515, 0.940]];
  for (const [sx, sy] of stones) {
    ctx.fillStyle = '#c9bda6';
    ctx.beginPath();
    ctx.ellipse(sx * w, sy * h, 0.030 * w, 0.013 * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (mut.has('extra-stone')) {
    const st = P('extra-stone');
    ctx.fillStyle = '#c9bda6';
    ctx.beginPath();
    ctx.ellipse(st.x * w, st.y * h, 0.030 * w, 0.013 * h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,105,80,0.5)';
    ctx.stroke();
  }
  // flower beds (left bed colour is a difference)
  const fb = P('flower-color');
  flowerBed(ctx, w, h, fb.x, fb.y, 1.15,
    mut.has('flower-color') ? ['#8c6fd6', '#b49ae8', '#6a4fb8'] : ['#e87aa1', '#f2a7c3', '#d63c6e'], rand);
  flowerBed(ctx, w, h, 0.665, 0.855, 1.05, ['#f2c14e', '#f28c3c', '#fff3b0'], rand);
  flowerBed(ctx, w, h, 0.330, 0.735, 0.8, ['#7ab8e8', '#a8d4f2', '#4a7fd4'], rand);
  // bench (repaint is a difference)
  const bench = P('bench-color');
  const benchCol = mut.has('bench-color') ? '#3f7d6b' : '#8c5a34';
  ctx.fillStyle = benchCol;
  for (const dy of [0, 0.026]) ctx.fillRect((bench.x - 0.062) * w, (bench.y - 0.045 + dy) * h, 0.124 * w, 0.013 * h);
  ctx.fillRect((bench.x - 0.062) * w, (bench.y + 0.008) * h, 0.124 * w, 0.014 * h);
  ctx.fillStyle = '#3a3f46';
  for (const dx of [-0.052, 0.042]) {
    ctx.fillRect((bench.x + dx) * w, (bench.y - 0.045) * h, 0.010 * w, 0.095 * h);
  }
  // butterflies (one leaves)
  butterfly(ctx, w, h, 0.30, 0.30, 1.0, '#f28c3c', '#f2c14e');
  butterfly(ctx, w, h, 0.60, 0.24, 0.85, '#7ab8e8', '#b49ae8');
  if (!mut.has('butterfly-gone')) {
    const bf = P('butterfly-gone');
    butterfly(ctx, w, h, bf.x, bf.y, 1.05, '#e87aa1', '#f2a7c3');
  }
  // mushrooms (extra one pops up)
  const mushroom = (mx, my, s) => {
    ctx.fillStyle = '#f2ead8';
    ctx.fillRect((mx - 0.008 * s) * w, (my - 0.020 * s) * h, 0.016 * s * w, 0.022 * s * h);
    ctx.fillStyle = '#d63c30';
    ctx.beginPath();
    ctx.arc(mx * w, (my - 0.018 * s) * h, 0.021 * s * w, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    disc(ctx, w, h, mx - 0.009 * s, my - 0.028 * s, 0.0035 * s, '#fff');
    disc(ctx, w, h, mx + 0.008 * s, my - 0.024 * s, 0.0028 * s, '#fff');
  };
  mushroom(0.075, 0.915, 1.0);
  mushroom(0.115, 0.930, 0.7);
  if (mut.has('extra-mushroom')) {
    const mu = P('extra-mushroom');
    mushroom(mu.x, mu.y + 0.020, 1.05);
  }
  // grass tufts everywhere
  ctx.strokeStyle = 'rgba(46,110,52,0.8)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 60; i++) {
    const x = rand(), y = 0.66 + rand() * 0.33;
    ctx.beginPath();
    ctx.moveTo(x * w, y * h);
    ctx.quadraticCurveTo((x + 0.004) * w, (y - 0.018) * h, (x + 0.009) * w, (y - 0.026) * h);
    ctx.stroke();
  }
}

// ---- Level 4: Snowy Village ----------------------------------------------

function smokePuffs(ctx, w, h, x, y, s) {
  for (let i = 0; i < 4; i++) {
    disc(ctx, w, h, x + i * 0.016 * s, y - i * 0.038 * s, (0.014 + i * 0.007) * s,
      `rgba(235,240,248,${0.75 - i * 0.14})`);
  }
}

function paintSnow(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(3, id);
  skyGrad(ctx, w, h, [[0, '#8fb4d8'], [0.45, '#c3d9ec'], [0.7, '#e8f0f8']]);
  glow(ctx, w, h, 0.12, 0.12, 0.18, 'rgba(255,246,210,0.85)');
  disc(ctx, w, h, 0.12, 0.12, 0.034, '#fff6d8');
  cloud(ctx, w, h, 0.45, 0.10, 1.1, 'rgba(255,255,255,0.9)');
  cloud(ctx, w, h, 0.78, 0.08, 0.9, 'rgba(250,252,255,0.9)');
  // far snowy hills
  ctx.fillStyle = '#dbe9f5';
  ctx.beginPath();
  ctx.moveTo(0, 0.52 * h);
  ctx.quadraticCurveTo(0.25 * w, 0.38 * h, 0.5 * w, 0.50 * h);
  ctx.quadraticCurveTo(0.75 * w, 0.40 * h, w, 0.50 * h);
  ctx.lineTo(w, 0.62 * h);
  ctx.lineTo(0, 0.62 * h);
  ctx.closePath();
  ctx.fill();
  // ground snow
  const snow = ctx.createLinearGradient(0, 0.60 * h, 0, h);
  snow.addColorStop(0, '#f4f9fd');
  snow.addColorStop(1, '#cfdff0');
  ctx.fillStyle = snow;
  ctx.fillRect(0, 0.60 * h, w, 0.40 * h);
  // blue shadow drifts
  ctx.fillStyle = 'rgba(160,190,225,0.35)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(rand() * w, (0.72 + rand() * 0.26) * h, (0.06 + rand() * 0.09) * w, 0.016 * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // decorated pine (left) — star colour is a difference
  pine(ctx, w, h, 0.085, 0.78, 1.55, '#5e4630', '#2e6b4a', 'rgba(255,255,255,0.85)');
  const star = P('star-color');
  ctx.fillStyle = mut.has('star-color') ? '#e87aa1' : '#f2c14e';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.010 : 0.024;
    const px = (star.x + Math.cos(a) * r) * w;
    const py = (star.y + Math.sin(a) * r * 1.15) * h;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  const baubleCols = ['#d63c30', '#f2c14e', '#4a7fd4', '#e87aa1'];
  for (let i = 0; i < 14; i++) {
    const t = rand();
    const bx = 0.085 + (rand() - 0.5) * 0.11 * t;
    const by = 0.40 + t * 0.33;
    disc(ctx, w, h, bx, by, 0.0075, baubleCols[i % 4]);
  }
  // main cottage (centre-left) with chimney smoke difference + icicle
  house(ctx, w, h, 0.335, 0.72, 1.35, '#e8dcc8', '#8c4a3c', '#ffd98a', rand, 0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(0.335 * w - 0.085 * w, 0.72 * h - 0.23 * h);
  ctx.lineTo(0.335 * w, 0.72 * h - 0.345 * h);
  ctx.lineTo(0.335 * w + 0.085 * w, 0.72 * h - 0.23 * h);
  ctx.quadraticCurveTo(0.335 * w, 0.72 * h - 0.265 * h, 0.335 * w - 0.085 * w, 0.72 * h - 0.23 * h);
  ctx.fill();
  ctx.fillStyle = '#9c6a52';
  ctx.fillRect(0.288 * w, 0.375 * h, 0.026 * w, 0.055 * h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0.286 * w, 0.368 * h, 0.030 * w, 0.010 * h);
  if (!mut.has('smoke-gone')) smokePuffs(ctx, w, h, 0.300, 0.345, 1.0);
  // icicles along the eave (one falls)
  ctx.fillStyle = 'rgba(200,230,250,0.95)';
  for (const ix of [0.272, 0.300, 0.368, 0.396]) {
    ctx.beginPath();
    ctx.moveTo((ix - 0.005) * w, 0.492 * h);
    ctx.lineTo((ix + 0.005) * w, 0.492 * h);
    ctx.lineTo(ix * w, 0.532 * h);
    ctx.closePath();
    ctx.fill();
  }
  if (!mut.has('icicle-gone')) {
    const ic = P('icicle-gone');
    ctx.beginPath();
    ctx.moveTo((ic.x - 0.006) * w, 0.492 * h);
    ctx.lineTo((ic.x + 0.006) * w, 0.492 * h);
    ctx.lineTo(ic.x * w, (ic.y + 0.020) * h);
    ctx.closePath();
    ctx.fill();
  }
  // middle cottage (its door carries the wreath)
  house(ctx, w, h, 0.500, 0.745, 1.2, '#dcc7b0', '#6a4a5e', '#ffd98a', rand, 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo((0.500 - 0.078) * w, (0.745 - 0.204) * h);
  ctx.lineTo(0.500 * w, (0.745 - 0.306) * h);
  ctx.lineTo((0.500 + 0.078) * w, (0.745 - 0.204) * h);
  ctx.quadraticCurveTo(0.500 * w, (0.745 - 0.235) * h, (0.500 - 0.078) * w, (0.745 - 0.204) * h);
  ctx.fill();
  // wreath on the cottage door (bow colour is a difference)
  const wreath = P('wreath-bow');
  ctx.strokeStyle = '#2e6b4a';
  ctx.lineWidth = 0.014 * w;
  ctx.beginPath();
  ctx.arc(wreath.x * w, wreath.y * h, 0.026 * w, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disc(ctx, w, h, wreath.x + Math.cos(a) * 0.026, wreath.y + Math.sin(a) * 0.029, 0.0045, '#d63c30');
  }
  const bowY = wreath.y + 0.030;
  ctx.fillStyle = mut.has('wreath-bow') ? '#4a7fd4' : '#d63c30';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(wreath.x * w, bowY * h);
    ctx.lineTo((wreath.x + dir * 0.024) * w, (bowY - 0.014) * h);
    ctx.lineTo((wreath.x + dir * 0.024) * w, (bowY + 0.014) * h);
    ctx.closePath();
    ctx.fill();
  }
  disc(ctx, w, h, wreath.x, bowY, 0.006, mut.has('wreath-bow') ? '#2e5aa8' : '#a82a20');
  // right cottage — one window goes dark
  house(ctx, w, h, 0.700, 0.715, 1.25, '#e2d4c2', '#4a6a7a', '#ffd98a', rand, 0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo((0.700 - 0.081) * w, (0.715 - 0.213) * h);
  ctx.lineTo(0.700 * w, (0.715 - 0.319) * h);
  ctx.lineTo((0.700 + 0.081) * w, (0.715 - 0.213) * h);
  ctx.quadraticCurveTo(0.700 * w, (0.715 - 0.245) * h, (0.700 - 0.081) * w, (0.715 - 0.213) * h);
  ctx.fill();
  const winD = P('window-dark');
  if (!mut.has('window-dark')) glow(ctx, w, h, winD.x, winD.y, 0.045, 'rgba(255,220,140,0.55)');
  ctx.fillStyle = mut.has('window-dark') ? 'rgba(35,50,70,0.9)' : '#ffe9a8';
  ctx.fillRect((winD.x - 0.013) * w, (winD.y - 0.018) * h, 0.026 * w, 0.036 * h);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.strokeRect((winD.x - 0.013) * w, (winD.y - 0.018) * h, 0.026 * w, 0.036 * h);
  // background pines (one small pine vanishes)
  pine(ctx, w, h, 0.205, 0.66, 0.95, '#5e4630', '#356b4e', 'rgba(255,255,255,0.8)');
  pine(ctx, w, h, 0.815, 0.68, 1.1, '#5e4630', '#2e6b4a', 'rgba(255,255,255,0.85)');
  pine(ctx, w, h, 0.955, 0.72, 1.3, '#5e4630', '#356b4e', 'rgba(255,255,255,0.8)');
  if (!mut.has('pine-gone')) {
    const pg = P('pine-gone');
    pine(ctx, w, h, pg.x, pg.y + 0.10, 0.72, '#5e4630', '#2e6b4a', 'rgba(255,255,255,0.85)');
  }
  // snowman (scarf colour is a difference)
  const sm = P('scarf-color');
  disc(ctx, w, h, sm.x, 0.815, 0.045, '#ffffff');
  disc(ctx, w, h, sm.x, 0.745, 0.033, '#ffffff');
  disc(ctx, w, h, sm.x, sm.y - 0.035, 0.024, '#ffffff');
  ctx.strokeStyle = 'rgba(160,190,225,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sm.x * w, 0.815 * h, 0.045 * w, 0.2, Math.PI - 0.2);
  ctx.stroke();
  disc(ctx, w, h, sm.x - 0.008, sm.y - 0.042, 0.0032, '#26303c');
  disc(ctx, w, h, sm.x + 0.008, sm.y - 0.042, 0.0032, '#26303c');
  ctx.fillStyle = '#e87a2e';
  ctx.beginPath();
  ctx.moveTo(sm.x * w, (sm.y - 0.036) * h);
  ctx.lineTo((sm.x + 0.030) * w, (sm.y - 0.031) * h);
  ctx.lineTo(sm.x * w, (sm.y - 0.028) * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mut.has('scarf-color') ? '#3f9e8c' : '#c8452f';
  ctx.fillRect((sm.x - 0.026) * w, (sm.y - 0.012) * h, 0.052 * w, 0.016 * h);
  ctx.fillRect((sm.x + 0.008) * w, (sm.y + 0.002) * h, 0.016 * w, 0.045 * h);
  ctx.strokeStyle = '#6a4a2e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((sm.x - 0.028) * w, 0.745 * h);
  ctx.lineTo((sm.x - 0.075) * w, 0.700 * h);
  ctx.moveTo((sm.x + 0.028) * w, 0.745 * h);
  ctx.lineTo((sm.x + 0.072) * w, 0.692 * h);
  ctx.stroke();
  for (const by of [0.735, 0.760]) disc(ctx, w, h, sm.x, by, 0.0045, '#26303c');
  // street lamp (goes out) + a second lit one for cover
  const lamp = P('lamp-out');
  lampPost(ctx, w, h, lamp.x, 0.875, 0.72, !mut.has('lamp-out'));
  lampPost(ctx, w, h, 0.285, 0.905, 0.8, true);
  // sled (extra) + fence
  if (mut.has('extra-sled')) {
    const sled = P('extra-sled');
    ctx.strokeStyle = '#8c5a34';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo((sled.x - 0.055) * w, (sled.y + 0.022) * h);
    ctx.lineTo((sled.x + 0.045) * w, (sled.y + 0.022) * h);
    ctx.quadraticCurveTo((sled.x + 0.068) * w, (sled.y + 0.020) * h, (sled.x + 0.066) * w, (sled.y - 0.002) * h);
    ctx.stroke();
    ctx.fillStyle = '#c8452f';
    ctx.fillRect((sled.x - 0.052) * w, (sled.y - 0.006) * h, 0.098 * w, 0.011 * h);
    ctx.fillStyle = '#8c5a34';
    for (const dx of [-0.042, 0.0, 0.038]) ctx.fillRect((sled.x + dx) * w, (sled.y + 0.005) * h, 0.008 * w, 0.016 * h);
  }
  ctx.fillStyle = '#8a6a4a';
  for (let i = 0; i < 7; i++) {
    const fx2 = 0.735 + i * 0.038;
    ctx.fillRect(fx2 * w, 0.775 * h, 0.010 * w, 0.055 * h);
    ctx.fillStyle = '#fff';
    ctx.fillRect((fx2 - 0.002) * w, 0.770 * h, 0.014 * w, 0.009 * h);
    ctx.fillStyle = '#8a6a4a';
  }
  ctx.fillRect(0.730 * w, 0.792 * h, 0.245 * w, 0.009 * h);
  // falling snow
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + rand() * 0.5})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 1 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // footprints
  ctx.fillStyle = 'rgba(150,180,215,0.55)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse((0.30 + i * 0.045 + (i % 2) * 0.014) * w, (0.905 + i * 0.008) * h, 0.010 * w, 0.005 * h, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- Level 5: Desert Oasis -----------------------------------------------

function palm(ctx, w, h, x, baseY, s, lean, frondSkip = -1) {
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = Math.max(4, 0.012 * s * w);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x * w, baseY * h);
  ctx.quadraticCurveTo((x + lean * 0.4) * w, (baseY - 0.22 * s) * h, (x + lean) * w, (baseY - 0.40 * s) * h);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,64,36,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const px = x + lean * t * t;
    const py = baseY - 0.40 * s * t;
    ctx.beginPath();
    ctx.moveTo((px - 0.010 * s) * w, py * h);
    ctx.lineTo((px + 0.010 * s) * w, (py - 0.008 * s) * h);
    ctx.stroke();
  }
  const topX = x + lean, topY = baseY - 0.40 * s;
  for (let i = 0; i < 7; i++) {
    if (i === frondSkip) continue;
    const a = Math.PI * (0.05 + (i / 6) * 0.9);
    const ex = topX + Math.cos(a) * 0.115 * s;
    const ey = topY - Math.sin(a) * 0.075 * s + 0.045 * s;
    ctx.strokeStyle = i % 2 ? '#3f8c4a' : '#4ea85a';
    ctx.lineWidth = Math.max(2.6, 0.007 * s * w);
    ctx.beginPath();
    ctx.moveTo(topX * w, topY * h);
    ctx.quadraticCurveTo((topX + Math.cos(a) * 0.07 * s) * w, (topY - Math.sin(a) * 0.085 * s) * h, ex * w, ey * h);
    ctx.stroke();
  }
  for (const dx of [-0.014, 0.012]) disc(ctx, w, h, topX + dx * s, topY + 0.016 * s, 0.011 * s, '#a87c3c');
  return { topX, topY };
}

function paintDesert(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(4, id);
  skyGrad(ctx, w, h, [[0, '#5ea8d8'], [0.38, '#a8d8ec'], [0.58, '#f7e3b0']]);
  glow(ctx, w, h, 0.82, 0.14, 0.22, 'rgba(255,238,170,0.9)');
  disc(ctx, w, h, 0.82, 0.14, 0.042, '#fff0b0');
  cloud(ctx, w, h, 0.15, 0.10, 0.85, 'rgba(255,255,255,0.92)');
  if (!mut.has('cloud-gone')) {
    const c = P('cloud-gone');
    cloud(ctx, w, h, c.x, c.y, 0.8, 'rgba(255,255,255,0.9)');
  }
  gull(ctx, w, h, 0.62, 0.20, 0.75, 'rgba(70,90,110,0.65)');
  // far dunes
  ctx.fillStyle = '#eec98c';
  ctx.beginPath();
  ctx.moveTo(0, 0.55 * h);
  ctx.quadraticCurveTo(0.28 * w, 0.42 * h, 0.55 * w, 0.53 * h);
  ctx.quadraticCurveTo(0.80 * w, 0.44 * h, w, 0.52 * h);
  ctx.lineTo(w, 0.66 * h);
  ctx.lineTo(0, 0.66 * h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,150,80,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.05 * w, 0.545 * h);
  ctx.quadraticCurveTo(0.30 * w, 0.455 * h, 0.53 * w, 0.535 * h);
  ctx.stroke();
  // near sand
  const sand = ctx.createLinearGradient(0, 0.60 * h, 0, h);
  sand.addColorStop(0, '#f7dc9e');
  sand.addColorStop(1, '#e8b96e');
  ctx.fillStyle = sand;
  ctx.fillRect(0, 0.60 * h, w, 0.40 * h);
  // dune shading sweeps
  ctx.fillStyle = 'rgba(215,160,85,0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 0.78 * h);
  ctx.quadraticCurveTo(0.35 * w, 0.68 * h, 0.72 * w, 0.80 * h);
  ctx.quadraticCurveTo(0.35 * w, 0.86 * h, 0, 0.92 * h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.55 * w, h);
  ctx.quadraticCurveTo(0.80 * w, 0.84 * h, w, 0.90 * h);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // oasis pool (centre-left)
  ctx.fillStyle = '#e8c98a';
  ctx.beginPath();
  ctx.ellipse(0.40 * w, 0.775 * h, 0.185 * w, 0.062 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  const pool = ctx.createRadialGradient(0.40 * w, 0.765 * h, 6, 0.40 * w, 0.765 * h, 0.17 * w);
  pool.addColorStop(0, '#8fd8e8');
  pool.addColorStop(1, '#3f9ec4');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(0.40 * w, 0.768 * h, 0.168 * w, 0.052 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  waterSparkles(ctx, w, h, rand, 0.735, 0.80, 22, 'rgba(255,255,255,0.95)');
  // lily pads (extra one is a difference)
  const lily = (lx, ly, s) => {
    ctx.fillStyle = '#4ea85a';
    ctx.beginPath();
    ctx.ellipse(lx * w, ly * h, 0.020 * s * w, 0.009 * s * h, 0, 0.5, Math.PI * 2 - 0.5);
    ctx.lineTo(lx * w, ly * h);
    ctx.closePath();
    ctx.fill();
  };
  lily(0.315, 0.752, 1.0);
  lily(0.480, 0.790, 0.85);
  lily(0.350, 0.800, 0.7);
  if (mut.has('lily-extra')) {
    const li = P('lily-extra');
    lily(li.x, li.y, 1.0);
    disc(ctx, w, h, li.x + 0.006, li.y - 0.008, 0.006, '#f2a7c3');
  }
  disc(ctx, w, h, 0.315, 0.742, 0.006, '#f2a7c3');
  // palms (one frond falls from the big left palm)
  const frond = P('frond-gone');
  palm(ctx, w, h, 0.175, 0.80, 1.15, 0.040, mut.has('frond-gone') ? 3 : -1);
  palm(ctx, w, h, 0.600, 0.76, 0.95, -0.045);
  palm(ctx, w, h, 0.255, 0.735, 0.8, -0.03);
  if (!mut.has('frond-gone')) {
    // highlight nothing; frond position is covered by the palm drawing
    void frond;
  }
  // grass tufts around the pool
  ctx.strokeStyle = '#5ea85a';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const gx = 0.40 + Math.cos(a) * (0.165 + rand() * 0.03);
    const gy = 0.768 + Math.sin(a) * 0.055;
    ctx.beginPath();
    ctx.moveTo(gx * w, gy * h);
    ctx.quadraticCurveTo((gx + 0.005) * w, (gy - 0.022) * h, (gx + 0.012) * w, (gy - 0.030) * h);
    ctx.stroke();
  }
  // tent (right) — stripes + flag are differences
  const tent = P('tent-stripe');
  const tx = 0.845, tBase = 0.72;
  for (let i = 0; i < 6; i++) {
    const x0 = tx - 0.115 + (i * 0.23) / 6;
    const x1 = tx - 0.115 + ((i + 1) * 0.23) / 6;
    ctx.fillStyle = i % 2
      ? (mut.has('tent-stripe') ? '#3f7d8c' : '#c85a3c')
      : '#f2e3c8';
    ctx.beginPath();
    ctx.moveTo(tx * w, 0.405 * h);
    ctx.lineTo(x1 * w, tBase * h);
    ctx.lineTo(x0 * w, tBase * h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.moveTo((tx - 0.032) * w, tBase * h);
  ctx.lineTo(tx * w, 0.545 * h);
  ctx.lineTo((tx + 0.032) * w, tBase * h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6a4a2e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx * w, 0.405 * h);
  ctx.lineTo(tx * w, 0.330 * h);
  ctx.stroke();
  const tflag = P('tent-flag');
  ctx.fillStyle = mut.has('tent-flag') ? '#4a7fd4' : '#c8452f';
  ctx.beginPath();
  ctx.moveTo(tx * w, (tflag.y - 0.015) * h);
  ctx.lineTo((tx + 0.045) * w, tflag.y * h);
  ctx.lineTo(tx * w, (tflag.y + 0.015) * h);
  ctx.closePath();
  ctx.fill();
  void tent;
  // camel resting (centre-right) — saddle colour is a difference
  const saddle = P('saddle-color');
  const cx = 0.700, cy = 0.685;
  ctx.fillStyle = '#c99a5e';
  ctx.beginPath();
  ctx.ellipse(cx * w, cy * h, 0.075 * w, 0.042 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // hump
  ctx.ellipse((cx - 0.005) * w, (cy - 0.045) * h, 0.034 * w, 0.030 * h, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#c99a5e';
  ctx.lineWidth = Math.max(5, 0.016 * w);
  ctx.beginPath(); // neck
  ctx.moveTo((cx + 0.062) * w, (cy - 0.015) * h);
  ctx.quadraticCurveTo((cx + 0.095) * w, (cy - 0.075) * h, (cx + 0.088) * w, (cy - 0.115) * h);
  ctx.stroke();
  ctx.fillStyle = '#c99a5e';
  ctx.beginPath();
  ctx.ellipse((cx + 0.098) * w, (cy - 0.118) * h, 0.024 * w, 0.013 * h, 0.25, 0, Math.PI * 2);
  ctx.fill();
  disc(ctx, w, h, cx + 0.092, cy - 0.124, 0.0035, '#3a2a18');
  ctx.fillStyle = '#b8894e';
  for (const dx of [-0.055, 0.045]) {
    ctx.beginPath();
    ctx.ellipse((cx + dx) * w, (cy + 0.040) * h, 0.032 * w, 0.013 * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#a87c42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo((cx - 0.072) * w, (cy - 0.010) * h);
  ctx.quadraticCurveTo((cx - 0.092) * w, (cy + 0.025) * h, (cx - 0.085) * w, (cy + 0.048) * h);
  ctx.stroke();
  // saddle blanket over the hump
  ctx.fillStyle = mut.has('saddle-color') ? '#3f7d6b' : '#a8324a';
  ctx.beginPath();
  ctx.moveTo((saddle.x - 0.040) * w, (saddle.y - 0.030) * h);
  ctx.quadraticCurveTo(saddle.x * w, (saddle.y - 0.058) * h, (saddle.x + 0.040) * w, (saddle.y - 0.030) * h);
  ctx.lineTo((saddle.x + 0.036) * w, (saddle.y + 0.028) * h);
  ctx.lineTo((saddle.x - 0.036) * w, (saddle.y + 0.028) * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect((saddle.x - 0.032 + i * 0.015) * w, (saddle.y + 0.028) * h, 0.006 * w, 0.014 * h);
  }
  // water jars by the pool (one goes missing)
  const jarAt = (jx, jy, s, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(jx * w, jy * h, 0.024 * s * w, 0.034 * s * h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect((jx - 0.011 * s) * w, (jy - 0.044 * s) * h, 0.022 * s * w, 0.014 * s * h);
    ctx.strokeStyle = 'rgba(120,70,40,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(jx * w, (jy - 0.008 * s) * h, 0.024 * s * w, 0.007 * s * h, 0, 0, Math.PI);
    ctx.stroke();
  };
  jarAt(0.620, 0.845, 1.0, '#b8663c');
  jarAt(0.495, 0.865, 0.85, '#a85a34');
  if (!mut.has('jar-gone')) {
    const jg = P('jar-gone');
    jarAt(jg.x, jg.y, 1.0, '#c4743f');
  }
  // cactus (bloom is a difference) + small cacti
  const cactus = (kx, kBase, s, flower) => {
    ctx.fillStyle = '#3f8c5a';
    ctx.beginPath();
    ctx.ellipse(kx * w, (kBase - 0.075 * s) * h, 0.020 * s * w, 0.078 * s * h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f8c5a';
    ctx.lineWidth = Math.max(4, 0.020 * s * w);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo((kx - 0.016 * s) * w, (kBase - 0.075 * s) * h);
    ctx.quadraticCurveTo((kx - 0.045 * s) * w, (kBase - 0.080 * s) * h, (kx - 0.043 * s) * w, (kBase - 0.125 * s) * h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo((kx + 0.016 * s) * w, (kBase - 0.055 * s) * h);
    ctx.quadraticCurveTo((kx + 0.042 * s) * w, (kBase - 0.058 * s) * h, (kx + 0.040 * s) * w, (kBase - 0.098 * s) * h);
    ctx.stroke();
    if (flower) {
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        disc(ctx, w, h, kx + Math.cos(a) * 0.011 * s, kBase - 0.158 * s + Math.sin(a) * 0.011 * s, 0.008 * s, '#e87aa1');
      }
      disc(ctx, w, h, kx, kBase - 0.158 * s, 0.006 * s, '#ffe9a8');
    }
  };
  const cf = P('cactus-flower');
  cactus(cf.x, 0.875, 1.0, mut.has('cactus-flower'));
  cactus(0.075, 0.700, 0.65, false);
  // dry shrubs (extra one sprouts)
  const shrub = (sx, sy, s) => {
    ctx.strokeStyle = '#8a7a3c';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.15 + (i / 6) * 0.7);
      ctx.beginPath();
      ctx.moveTo(sx * w, sy * h);
      ctx.quadraticCurveTo(
        (sx + Math.cos(a) * 0.02 * s) * w, (sy - Math.sin(a) * 0.03 * s) * h,
        (sx + Math.cos(a) * 0.035 * s) * w, (sy - Math.sin(a) * 0.045 * s) * h);
      ctx.stroke();
    }
    disc(ctx, w, h, sx, sy - 0.018 * s, 0.016 * s, 'rgba(140,150,70,0.75)');
  };
  shrub(0.660, 0.920, 1.0);
  shrub(0.180, 0.640, 0.8);
  if (mut.has('extra-shrub')) {
    const es = P('extra-shrub');
    shrub(es.x, es.y + 0.025, 1.05);
  }
  // scattered pebbles + footprints in the sand
  for (let i = 0; i < 26; i++) {
    disc(ctx, w, h, rand(), 0.66 + rand() * 0.32, 0.003 + rand() * 0.004, 'rgba(190,140,80,0.7)');
  }
}

// ---- Level 6: Lighthouse Storm -------------------------------------------

function paintStorm(ctx, w, h, mut, rand) {
  const P = (id) => diffDef(5, id);
  skyGrad(ctx, w, h, [[0, '#232c42'], [0.42, '#3d4a66'], [0.62, '#5a6a86']]);
  // moon (phase is a difference)
  const moon = P('moon-phase');
  glow(ctx, w, h, moon.x, moon.y, 0.11, 'rgba(230,235,250,0.35)');
  disc(ctx, w, h, moon.x, moon.y, 0.036, '#eef0f2');
  disc(ctx, w, h, moon.x + (mut.has('moon-phase') ? 0.030 : 0.020), moon.y - 0.004, 0.032, '#2a3450');
  // heavy storm clouds
  cloud(ctx, w, h, 0.30, 0.09, 1.5, 'rgba(38,46,68,0.95)');
  cloud(ctx, w, h, 0.62, 0.06, 1.7, 'rgba(32,40,60,0.95)');
  cloud(ctx, w, h, 0.90, 0.11, 1.3, 'rgba(42,52,74,0.95)');
  cloud(ctx, w, h, 0.08, 0.20, 1.1, 'rgba(48,58,80,0.9)');
  // lightning (appears on the right)
  if (mut.has('lightning')) {
    const bolt = P('lightning');
    glow(ctx, w, h, bolt.x, bolt.y, 0.16, 'rgba(255,244,170,0.55)');
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath();
    ctx.moveTo((bolt.x + 0.012) * w, (bolt.y - 0.105) * h);
    ctx.lineTo((bolt.x - 0.028) * w, (bolt.y + 0.010) * h);
    ctx.lineTo((bolt.x - 0.002) * w, (bolt.y + 0.010) * h);
    ctx.lineTo((bolt.x - 0.020) * w, (bolt.y + 0.110) * h);
    ctx.lineTo((bolt.x + 0.034) * w, (bolt.y - 0.025) * h);
    ctx.lineTo((bolt.x + 0.006) * w, (bolt.y - 0.025) * h);
    ctx.closePath();
    ctx.fill();
  }
  // gulls battling the wind (one vanishes)
  gull(ctx, w, h, 0.20, 0.26, 1.0, 'rgba(220,228,240,0.9)');
  gull(ctx, w, h, 0.68, 0.30, 0.85, 'rgba(220,228,240,0.85)');
  if (!mut.has('gull-gone')) {
    const g = P('gull-gone');
    gull(ctx, w, h, g.x, g.y, 1.05, 'rgba(225,232,245,0.95)');
  }
  // sea
  const sea = ctx.createLinearGradient(0, 0.60 * h, 0, h);
  sea.addColorStop(0, '#3d5a78');
  sea.addColorStop(1, '#1e324a');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0.60 * h, w, 0.40 * h);
  // rolling waves with foam crests
  for (let row = 0; row < 5; row++) {
    const yBase = 0.645 + row * 0.072;
    ctx.fillStyle = row % 2 ? 'rgba(70,105,140,0.55)' : 'rgba(52,84,118,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, yBase * h);
    for (let x = 0; x <= 1.001; x += 0.05) {
      ctx.lineTo(x * w, (yBase + Math.sin(x * 14 + row * 2.1) * 0.012) * h);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(235,245,255,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = rand();
      const y = yBase + Math.sin(x * 14 + row * 2.1) * 0.012 - 0.004;
      ctx.beginPath();
      ctx.arc(x * w, y * h, (0.014 + rand() * 0.016) * w, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  }
  // rocky island (centre)
  ctx.fillStyle = '#333d4e';
  ctx.beginPath();
  ctx.moveTo(0.345 * w, 0.72 * h);
  ctx.quadraticCurveTo(0.42 * w, 0.615 * h, 0.50 * w, 0.615 * h);
  ctx.quadraticCurveTo(0.585 * w, 0.615 * h, 0.655 * w, 0.72 * h);
  ctx.lineTo(0.68 * w, 0.78 * h);
  ctx.lineTo(0.325 * w, 0.78 * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(0.40 * w, 0.68 * h);
  ctx.quadraticCurveTo(0.50 * w, 0.62 * h, 0.60 * w, 0.68 * h);
  ctx.quadraticCurveTo(0.50 * w, 0.66 * h, 0.40 * w, 0.68 * h);
  ctx.fill();
  // foam around the rocks
  ctx.strokeStyle = 'rgba(240,248,255,0.85)';
  ctx.lineWidth = 2.4;
  for (const [fx2, fy, fr] of [[0.36, 0.765, 0.05], [0.50, 0.785, 0.07], [0.64, 0.765, 0.05]]) {
    ctx.beginPath();
    ctx.ellipse(fx2 * w, fy * h, fr * w, 0.012 * h, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // lighthouse (centre) — one band recolours, second beam switches on
  const lx = 0.500;
  const band = P('band-color');
  for (let i = 0; i < 5; i++) {
    const yTop = 0.300 + i * 0.064, yBot = yTop + 0.064;
    const halfTop = 0.024 + i * 0.004, halfBot = 0.024 + (i + 1) * 0.004;
    let col = i % 2 ? '#c8452f' : '#eef0f2';
    if (i === 2 && mut.has('band-color')) col = '#2e6b8c';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo((lx - halfTop) * w, yTop * h);
    ctx.lineTo((lx + halfTop) * w, yTop * h);
    ctx.lineTo((lx + halfBot) * w, yBot * h);
    ctx.lineTo((lx - halfBot) * w, yBot * h);
    ctx.closePath();
    ctx.fill();
  }
  void band;
  // tiny windows up the tower
  for (const wy of [0.360, 0.490, 0.575]) {
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect((lx - 0.007) * w, wy * h, 0.014 * w, 0.022 * h);
  }
  ctx.fillStyle = '#232c3a';
  ctx.fillRect((lx - 0.033) * w, 0.284 * h, 0.066 * w, 0.017 * h);
  glow(ctx, w, h, lx, 0.262, 0.13, 'rgba(255,236,170,0.8)');
  ctx.fillStyle = '#ffeeb0';
  ctx.fillRect((lx - 0.019) * w, 0.244 * h, 0.038 * w, 0.040 * h);
  ctx.fillStyle = '#232c3a';
  ctx.beginPath();
  ctx.moveTo((lx - 0.028) * w, 0.244 * h);
  ctx.lineTo(lx * w, 0.208 * h);
  ctx.lineTo((lx + 0.028) * w, 0.244 * h);
  ctx.closePath();
  ctx.fill();
  // light beams: main beam always sweeps left-down; the second (right) is
  // the difference. Marker sits mid-beam.
  const beamGrad = ctx.createLinearGradient(lx * w, 0.262 * h, 0.02 * w, 0.42 * h);
  beamGrad.addColorStop(0, 'rgba(255,240,180,0.55)');
  beamGrad.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lx * w, 0.252 * h);
  ctx.lineTo(0.015 * w, 0.355 * h);
  ctx.lineTo(0.015 * w, 0.500 * h);
  ctx.lineTo(lx * w, 0.274 * h);
  ctx.closePath();
  ctx.fill();
  if (mut.has('second-beam')) {
    const beam2 = ctx.createLinearGradient(lx * w, 0.262 * h, 0.98 * w, 0.42 * h);
    beam2.addColorStop(0, 'rgba(255,240,180,0.55)');
    beam2.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam2;
    ctx.beginPath();
    ctx.moveTo(lx * w, 0.252 * h);
    ctx.lineTo(0.985 * w, 0.345 * h);
    ctx.lineTo(0.985 * w, 0.490 * h);
    ctx.lineTo(lx * w, 0.274 * h);
    ctx.closePath();
    ctx.fill();
  }
  // keeper's cottage (right) — window lights, smoke stops
  house(ctx, w, h, 0.790, 0.775, 1.05, '#cdbfa8', '#5e3a34', '#ffd98a', rand, 0.25);
  ctx.fillStyle = '#8a6a52';
  ctx.fillRect(0.812 * w, 0.588 * h, 0.022 * w, 0.045 * h);
  if (!mut.has('smoke-gone')) smokePuffs(ctx, w, h, 0.820, 0.572, 0.85);
  const winL = P('window-lit');
  if (mut.has('window-lit')) glow(ctx, w, h, winL.x, winL.y, 0.05, 'rgba(255,220,140,0.6)');
  ctx.fillStyle = mut.has('window-lit') ? '#ffe9a8' : 'rgba(30,42,60,0.92)';
  ctx.fillRect((winL.x - 0.013) * w, (winL.y - 0.018) * h, 0.026 * w, 0.036 * h);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.strokeRect((winL.x - 0.013) * w, (winL.y - 0.018) * h, 0.026 * w, 0.036 * h);
  // rocks the cottage stands on
  ctx.fillStyle = '#2c3547';
  ctx.beginPath();
  ctx.moveTo(0.685 * w, 0.80 * h);
  ctx.quadraticCurveTo(0.79 * w, 0.745 * h, 0.895 * w, 0.80 * h);
  ctx.lineTo(0.905 * w, 0.845 * h);
  ctx.lineTo(0.675 * w, 0.845 * h);
  ctx.closePath();
  ctx.fill();
  // little boat riding the waves (left) — sail recolours
  const bx = 0.205, by = 0.745;
  ctx.strokeStyle = '#1e2838';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx * w, 0.545 * h);
  ctx.lineTo(bx * w, by * h);
  ctx.stroke();
  const sail = P('sail-color');
  ctx.fillStyle = mut.has('sail-color') ? '#e8a13c' : '#eef0f2';
  ctx.beginPath();
  ctx.moveTo((bx + 0.008) * w, 0.568 * h);
  ctx.quadraticCurveTo((bx + 0.095) * w, sail.y * h, (bx + 0.008) * w, 0.725 * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8452f';
  ctx.beginPath();
  ctx.moveTo((bx - 0.008) * w, 0.585 * h);
  ctx.quadraticCurveTo((bx - 0.070) * w, 0.66 * h, (bx - 0.008) * w, 0.725 * h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5e3a2a';
  ctx.beginPath();
  ctx.moveTo((bx - 0.088) * w, by * h);
  ctx.lineTo((bx + 0.098) * w, by * h);
  ctx.quadraticCurveTo((bx + 0.070) * w, (by + 0.048) * h, bx * w, (by + 0.054) * h);
  ctx.quadraticCurveTo((bx - 0.062) * w, (by + 0.048) * h, (bx - 0.088) * w, by * h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(bx * w, (by + 0.058) * h, 0.10 * w, 0.012 * h, 0, 0, Math.PI * 2);
  ctx.stroke();
  // buoys (one recolours) + surfaced rock (extra)
  const bu = P('buoy-color');
  buoy(ctx, w, h, bu.x, bu.y, 0.95, mut.has('buoy-color') ? '#3f9e8c' : '#e8a13c', '#eef0f2');
  buoy(ctx, w, h, 0.905, 0.915, 0.85, '#c8452f', '#eef0f2');
  if (mut.has('extra-rock')) {
    const rock = P('extra-rock');
    ctx.fillStyle = '#2c3547';
    ctx.beginPath();
    ctx.moveTo((rock.x - 0.052) * w, (rock.y + 0.028) * h);
    ctx.quadraticCurveTo((rock.x - 0.020) * w, (rock.y - 0.045) * h, (rock.x + 0.012) * w, (rock.y - 0.038) * h);
    ctx.quadraticCurveTo((rock.x + 0.048) * w, (rock.y - 0.010) * h, (rock.x + 0.052) * w, (rock.y + 0.028) * h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo((rock.x - 0.020) * w, (rock.y - 0.038) * h);
    ctx.quadraticCurveTo(rock.x * w, (rock.y - 0.050) * h, (rock.x + 0.018) * w, (rock.y - 0.030) * h);
    ctx.quadraticCurveTo(rock.x * w, (rock.y - 0.020) * h, (rock.x - 0.020) * w, (rock.y - 0.038) * h);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,248,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(rock.x * w, (rock.y + 0.032) * h, 0.062 * w, 0.011 * h, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // slanted rain
  ctx.strokeStyle = 'rgba(200,220,245,0.4)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const x = rand(), y = rand() * 0.92;
    ctx.beginPath();
    ctx.moveTo(x * w, y * h);
    ctx.lineTo((x - 0.012) * w, (y + 0.035) * h);
    ctx.stroke();
  }
}


// ---- density / atmosphere overlay (identical on both panels) ------------
// Foreground silhouettes, texture speckle, light falloff and a vignette.
// Painted after the base scene with its own seed, so it never creates or
// hides a difference: both panels receive exactly the same overlay.
function detailOverlay(ctx, w, h, levelIndex) {
  const rand = rng(9000 + levelIndex * 137);
  const themes = [
    { fg: 'rgba(18,34,52,0.55)', speck: 'rgba(255,205,150,', ground: 0.62 },
    { fg: 'rgba(10,8,26,0.62)', speck: 'rgba(255,190,110,', ground: 0.66 },
    { fg: 'rgba(16,52,30,0.50)', speck: 'rgba(255,240,170,', ground: 0.68 },
    { fg: 'rgba(38,54,84,0.45)', speck: 'rgba(255,255,255,', ground: 0.70 },
    { fg: 'rgba(84,52,26,0.45)', speck: 'rgba(255,226,170,', ground: 0.66 },
    { fg: 'rgba(10,20,36,0.60)', speck: 'rgba(190,220,255,', ground: 0.64 },
  ];
  const t = themes[levelIndex];
  // drifting motes / spray / pollen / snow sparkle through the whole frame
  for (let i = 0; i < 130; i++) {
    const x = rand(), y = rand(), r = 0.6 + rand() * 1.9;
    ctx.fillStyle = `${t.speck}${0.10 + rand() * 0.34})`;
    ctx.beginPath(); ctx.arc(x * w, y * h, r, 0, Math.PI * 2); ctx.fill();
  }
  // ground texture strokes
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = rand(), y = t.ground + rand() * (1 - t.ground), len = 0.008 + rand() * 0.03;
    ctx.strokeStyle = `${t.speck}${0.08 + rand() * 0.22})`;
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath(); ctx.moveTo(x * w, y * h); ctx.lineTo((x + len) * w, y * h); ctx.stroke();
  }
  // foreground silhouette fringe along the bottom edge (grass, reeds,
  // rooftops, dunes...) — depth cue, kept below every difference marker
  ctx.fillStyle = t.fg;
  ctx.beginPath(); ctx.moveTo(0, h);
  let x = 0;
  while (x < 1) {
    const step = 0.018 + rand() * 0.03;
    const peak = 0.955 - rand() * 0.045;
    ctx.lineTo((x + step / 2) * w, peak * h);
    ctx.lineTo((x + step) * w, (0.985 - rand() * 0.012) * h);
    x += step;
  }
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  // corner foliage / rock silhouettes top-left and top-right
  for (const side of [0, 1]) {
    for (let i = 0; i < 7; i++) {
      const cx = side ? 1 - rand() * 0.09 : rand() * 0.09;
      const cy = rand() * 0.07;
      disc(ctx, w, h, cx, cy, 0.018 + rand() * 0.028, t.fg);
    }
  }
  // warm centre light + vignette for a painted, lit feel
  const lg = ctx.createRadialGradient(w / 2, h * 0.42, h * 0.1, w / 2, h * 0.5, h * 0.95);
  lg.addColorStop(0, 'rgba(255,236,200,0.10)');
  lg.addColorStop(0.55, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(4,10,20,0.34)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
}

// ---- dispatch --------------------------------------------------------------

const PAINTERS = [paintHarbor, paintMarket, paintGarden, paintSnow, paintDesert, paintStorm];

// Paint one panel. `mutations` is a Set of difference ids (empty for the
// original). The context is already translated to the panel's top-left and
// clipped to the panel rectangle by the caller.
export function paintScene(ctx, levelIndex, w, h, mutations) {
  const level = LEVELS[levelIndex];
  const rand = rng(level.seed);
  PAINTERS[levelIndex](ctx, w, h, mutations, rand);
  detailOverlay(ctx, w, h, levelIndex);
}
