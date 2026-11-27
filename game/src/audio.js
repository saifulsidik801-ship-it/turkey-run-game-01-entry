// Gobble Dash v2 — tiny WebAudio synth sounds. Fresh authoring.
// No audio files: every effect is an oscillator blip. The context is created
// lazily on the first key press (autoplay policy) and every call is guarded.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freqA, freqB, dur, type, vol) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freqA, t0);
      if (freqB) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
      g.gain.setValueAtTime(vol || 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g).connect(c.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* audio is decoration, never fatal */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    jump() { tone(420, 760, 0.16, 'sine', 0.1); },
    pickup() { tone(880, 1320, 0.1, 'triangle', 0.1); },
    dodge() { tone(300, 90, 0.22, 'sawtooth', 0.06); },
    thud() { tone(140, 60, 0.22, 'square', 0.12); },
    whoosh() { tone(900, 220, 0.28, 'sawtooth', 0.05); },
    caught() { tone(320, 70, 0.6, 'sawtooth', 0.12); },
    win() {
      tone(523, 523, 0.12, 'triangle', 0.1);
      setTimeout(() => tone(659, 659, 0.12, 'triangle', 0.1), 110);
      setTimeout(() => tone(784, 784, 0.22, 'triangle', 0.1), 220);
    },
  };
}
