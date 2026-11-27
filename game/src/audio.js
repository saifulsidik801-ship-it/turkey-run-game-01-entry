// Tiny WebAudio synth: every sound is an oscillator, no audio files.
// Created lazily on the first user gesture (browsers block autoplay otherwise);
// screenshot staging never touches it, so it cannot error headless.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function blip(freqA, freqB, seconds, type, gain) {
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freqA, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + seconds);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish; a blocked context must never break the game.
    }
  }
  return {
    unlock() { ensure(); },
    jump() { blip(280, 620, 0.14, 'sine', 0.12); },
    pickup() { blip(660, 660, 0.07, 'triangle', 0.1); setTimeout(() => blip(880, 880, 0.09, 'triangle', 0.1), 60); },
    hit() { blip(180, 60, 0.25, 'sawtooth', 0.16); },
    gobble() { blip(520, 300, 0.09, 'square', 0.07); setTimeout(() => blip(480, 260, 0.09, 'square', 0.07), 110); setTimeout(() => blip(430, 220, 0.12, 'square', 0.07), 220); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, f, 0.16, 'triangle', 0.12), i * 120)); },
  };
}
