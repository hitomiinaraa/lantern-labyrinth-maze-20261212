// Tiny WebAudio synth: soft footsteps, firefly chimes, a gate fanfare.
// No audio files; every sound is an oscillator envelope made on the spot.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type, gainValue, delay = 0, slideTo = null) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function playStep() { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.035); }
export function playBump() { tone(95, 0.1, 'sine', 0.06, 0, 70); }
export function playFirefly(count) {
  const scale = [660, 740, 880, 990, 1175, 1320];
  tone(scale[Math.min(count, scale.length - 1)], 0.35, 'sine', 0.09);
  tone(scale[Math.min(count, scale.length - 1)] * 2, 0.22, 'sine', 0.03, 0.03);
}
export function playGateOpen() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.09, i * 0.11));
  tone(1568, 0.8, 'sine', 0.05, 0.48);
}
export function playClick() { tone(520, 0.06, 'triangle', 0.05); }
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
