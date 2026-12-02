// All sound is synthesised with WebAudio — no audio files, no network.
// The context is created on the first user gesture, so the title screen is
// silent until the player starts; every effect is a short oscillator or
// filtered-noise burst, and a tiny mute toggle survives the session.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone({ type = 'square', from = 440, to = null, seconds = 0.12, volume = 0.2, when = 0 }) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise({ seconds = 0.25, volume = 0.3, cutoff = 1200, when = 0 }) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any user gesture so the browser unlocks sound. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone({ type: 'square', from: 880, to: 320, seconds: 0.08, volume: 0.1 });
    },
    explosion(big = false) {
      noise({ seconds: big ? 0.45 : 0.22, volume: big ? 0.4 : 0.22, cutoff: big ? 900 : 1600 });
      tone({ type: 'sine', from: 160, to: 40, seconds: big ? 0.4 : 0.2, volume: 0.25 });
    },
    planetHit() {
      tone({ type: 'sawtooth', from: 220, to: 55, seconds: 0.35, volume: 0.3 });
      noise({ seconds: 0.3, volume: 0.25, cutoff: 700 });
    },
    powerup() {
      tone({ type: 'sine', from: 523, seconds: 0.09, volume: 0.18 });
      tone({ type: 'sine', from: 659, seconds: 0.09, volume: 0.18, when: 0.08 });
      tone({ type: 'sine', from: 784, seconds: 0.16, volume: 0.2, when: 0.16 });
    },
    waveStart() {
      tone({ type: 'triangle', from: 392, seconds: 0.12, volume: 0.16 });
      tone({ type: 'triangle', from: 523, seconds: 0.18, volume: 0.16, when: 0.11 });
    },
    gameOver() {
      tone({ type: 'triangle', from: 392, to: 370, seconds: 0.25, volume: 0.2 });
      tone({ type: 'triangle', from: 311, to: 294, seconds: 0.25, volume: 0.2, when: 0.22 });
      tone({ type: 'triangle', from: 233, seconds: 0.5, volume: 0.22, when: 0.44 });
    },
  };
}
