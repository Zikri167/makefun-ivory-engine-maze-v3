// Synthesised clockwork audio: no audio files, everything is oscillators.
// A deep bell toll, seed-packet chimes, bee buzz, sting, dash whirr and a
// soft tick as the bell countdown runs out. M mutes; first input unlocks.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    bell() {
      tone(196, 1.6, 'sine', 0.22);
      tone(294, 1.1, 'sine', 0.10);
      tone(523, 0.5, 'triangle', 0.05);
    },
    tick() {
      tone(1180, 0.05, 'square', 0.025);
    },
    seed() {
      tone(880, 0.14, 'triangle', 0.12);
      setTimeout(() => tone(1318, 0.22, 'triangle', 0.12), 70);
    },
    gateOpen() {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 95));
    },
    sting() {
      tone(740, 0.28, 'sawtooth', 0.10, 180);
    },
    buzz() {
      tone(148, 0.16, 'sawtooth', 0.035, 172);
    },
    dash() {
      tone(320, 0.18, 'triangle', 0.05, 640);
    },
    plant() {
      tone(520, 0.1, 'sine', 0.08, 760);
    },
    step() {
      tone(190 + Math.random() * 40, 0.045, 'sine', 0.018);
    },
    complete() {
      [659, 784, 988, 1318].forEach((f, i) =>
        setTimeout(() => tone(f, 0.42, 'triangle', 0.13), i * 120));
    },
  };
}
