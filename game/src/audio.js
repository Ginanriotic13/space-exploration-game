// Every sound is synthesised with WebAudio; the game ships no audio files. The context is
// created on the first key or pointer gesture (browsers require it), and all cues are safe to
// call in a headless browser where audio never starts.

const MASTER_VOLUME = 0.5;

export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = muted ? 0 : MASTER_VOLUME;
    master.connect(context.destination);
    return context;
  }

  function tone({ freq, to, type = 'sine', duration = 0.2, gain = 0.08, delay = 0 }) {
    if (!context) return;
    const at = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), at);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  }

  function ensureHum() {
    if (hum || !context) return;
    const low = context.createOscillator();
    const high = context.createOscillator();
    const filter = context.createBiquadFilter();
    const amp = context.createGain();
    low.type = 'sawtooth';
    high.type = 'triangle';
    low.frequency.value = 47;
    high.frequency.value = 71;
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    amp.gain.value = 0.0001;
    low.connect(filter);
    high.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    low.start();
    high.start();
    hum = { amp };
  }

  function play(cue) {
    if (!context || muted) return;
    switch (cue) {
      case 'scan':
        tone({ freq: 760, to: 1020, type: 'sine', duration: 0.08, gain: 0.035 });
        break;
      case 'discover':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          tone({ freq, type: 'triangle', duration: 0.42, gain: 0.06, delay: index * 0.075 });
        });
        break;
      case 'dock':
        tone({ freq: 150, to: 82, type: 'sine', duration: 0.34, gain: 0.1 });
        tone({ freq: 320, to: 240, type: 'triangle', duration: 0.2, gain: 0.04, delay: 0.04 });
        break;
      case 'hit':
        tone({ freq: 130, to: 48, type: 'sawtooth', duration: 0.24, gain: 0.09 });
        tone({ freq: 96, to: 60, type: 'square', duration: 0.18, gain: 0.035 });
        break;
      case 'deny':
        tone({ freq: 190, to: 150, type: 'square', duration: 0.18, gain: 0.05 });
        break;
      case 'win':
        [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, index) => {
          tone({ freq, type: 'triangle', duration: 0.7, gain: 0.07, delay: index * 0.11 });
        });
        break;
      case 'lost':
        [311.13, 261.63, 196, 130.81].forEach((freq, index) => {
          tone({ freq, type: 'sine', duration: 0.42, gain: 0.07, delay: index * 0.16 });
        });
        break;
      case 'launch':
        tone({ freq: 210, to: 880, type: 'triangle', duration: 0.62, gain: 0.07 });
        tone({ freq: 105, to: 440, type: 'sine', duration: 0.7, gain: 0.05, delay: 0.03 });
        break;
      case 'click':
        tone({ freq: 640, to: 760, type: 'sine', duration: 0.05, gain: 0.025 });
        break;
      default:
        break;
    }
  }

  return {
    unlock() {
      ensure();
    },
    play,
    setThrust(active, intensity) {
      if (!context) return;
      ensureHum();
      if (!hum) return;
      const target = active && !muted ? 0.022 + 0.022 * Math.min(1, intensity) : 0.0001;
      const now = context.currentTime;
      hum.amp.gain.cancelScheduledValues(now);
      hum.amp.gain.setTargetAtTime(target, now, 0.06);
    },
    toggleMute() {
      muted = !muted;
      if (master && context) master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, context.currentTime, 0.03);
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
