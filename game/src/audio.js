// All sound is synthesised live with WebAudio: no audio files, no network.
// The module stays silent until the player first presses a key or clicks,
// because a browser only lets audio start after a gesture.

const MUSIC_BPM = 116;
const BASSLINE = [55, 0, 55, 65.41, 49, 0, 58.27, 73.42]; // A1 C2 G1 Bb1, one bar
const STEP_SECONDS = 60 / MUSIC_BPM / 2;

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
      return false;
    }
    return true;
  }

  /** Call from any key or pointer gesture: unlocks audio and starts the music. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  function tone({ type, from, to, seconds, volume, when = 0 }) {
    if (!ensure() || muted || context.state !== 'running') return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    if (to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function noise({ seconds, volume, lowpass }) {
    if (!ensure() || muted || context.state !== 'running') return;
    const start = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone({ type: 'square', from: 880, to: 440, seconds: 0.07, volume: 0.12 });
    },
    blast() {
      noise({ seconds: 0.22, volume: 0.3, lowpass: 2400 });
      tone({ type: 'sawtooth', from: 220, to: 55, seconds: 0.18, volume: 0.16 });
    },
    hulkHit() {
      tone({ type: 'triangle', from: 180, to: 90, seconds: 0.1, volume: 0.2 });
    },
    surge() {
      tone({ type: 'sine', from: 660, seconds: 0.12, volume: 0.2 });
      tone({ type: 'sine', from: 880, seconds: 0.12, volume: 0.2, when: 0.08 });
      tone({ type: 'sine', from: 1320, seconds: 0.2, volume: 0.2, when: 0.16 });
    },
    hit() {
      noise({ seconds: 0.35, volume: 0.4, lowpass: 900 });
      tone({ type: 'sawtooth', from: 140, to: 40, seconds: 0.3, volume: 0.3 });
    },
    waveClear() {
      tone({ type: 'triangle', from: 523, seconds: 0.12, volume: 0.2 });
      tone({ type: 'triangle', from: 659, seconds: 0.12, volume: 0.2, when: 0.1 });
      tone({ type: 'triangle', from: 784, seconds: 0.22, volume: 0.22, when: 0.2 });
    },
    comboLost() {
      tone({ type: 'square', from: 330, to: 165, seconds: 0.16, volume: 0.12 });
    },
    /** Advance the bassline; call once per frame with the frame's seconds. */
    update(dt) {
      if (!ensure() || muted || context.state !== 'running') return;
      musicTimer -= dt;
      while (musicTimer <= 0) {
        musicTimer += STEP_SECONDS;
        const note = BASSLINE[musicStep % BASSLINE.length];
        musicStep += 1;
        if (note > 0) tone({ type: 'triangle', from: note, seconds: STEP_SECONDS * 0.9, volume: 0.1 });
      }
    },
  };
}
