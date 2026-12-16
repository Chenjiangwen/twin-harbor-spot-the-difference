// audio.js — tiny synthesized sound effects, no audio files.
//
// Everything is a WebAudio oscillator with a short gain envelope: a bright
// chime when a difference is found (rising in pitch with the combo streak),
// a low buzz for a wrong click, a soft tick in the last seconds, and a
// little arpeggio on level complete. The context is created lazily on the
// first user gesture so browsers never block it, and M toggles mute.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.16, delay = 0, slideTo = null } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const audio = {
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  // Combo streak lifts the chime up a pentatonic ladder.
  found(combo = 0) {
    const ladder = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7, 1318.5];
    const base = ladder[Math.min(combo, ladder.length - 1)];
    tone(base, { type: 'sine', dur: 0.22, gain: 0.18 });
    tone(base * 2, { type: 'sine', dur: 0.16, gain: 0.07, delay: 0.03 });
  },
  wrong() {
    tone(160, { type: 'sawtooth', dur: 0.22, gain: 0.10, slideTo: 110 });
  },
  hint() {
    tone(880, { type: 'triangle', dur: 0.30, gain: 0.12, slideTo: 1320 });
  },
  tick() {
    tone(1050, { type: 'square', dur: 0.05, gain: 0.045 });
  },
  click() {
    tone(660, { type: 'triangle', dur: 0.07, gain: 0.08 });
  },
  levelComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.34, gain: 0.15, delay: i * 0.11 }));
  },
  gameOver() {
    [392, 329.63, 261.63].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.4, gain: 0.14, delay: i * 0.16 }));
  },
  victory() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.36, gain: 0.15, delay: i * 0.13 }));
  },
};
