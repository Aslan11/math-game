/**
 * audio.js — Robot sound synthesizer for the math game.
 *
 * Pure Web Audio API synthesis. No audio files, no dependencies.
 * Target: iPad Safari (handles webkitAudioContext + suspended-state quirk).
 *
 * Usage:
 *   import { init, sounds } from './audio.js';
 *
 *   // MUST be called from inside a user gesture handler (tap/click).
 *   // iOS blocks audio until this happens.
 *   document.addEventListener('pointerdown', () => init(), { once: true });
 *
 *   // Later, anywhere:
 *   sounds.correct();
 *   sounds.robotBeep();
 */

// ---------------------------------------------------------------------------
// Module state
// ---------------------------------------------------------------------------

/** @type {AudioContext | null} Shared context. Null until init() runs. */
let ctx = null;

/** @type {AudioBuffer | null} Lazily-built 3s white-noise buffer for rocketLaunch. */
let noiseBuffer = null;

/** Global attenuation so we're not blasting a 4-year-old's ears. */
const MASTER_GAIN = 0.3;

// ---------------------------------------------------------------------------
// Public: init
// ---------------------------------------------------------------------------

/**
 * Creates the AudioContext (or resumes it if iOS suspended it).
 * Safe to call repeatedly. MUST be called from a user-gesture handler
 * on iOS Safari or the context will stay suspended.
 *
 * @returns {AudioContext} the live context
 */
export function init() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    // resume() returns a Promise but we don't need to await it —
    // subsequent scheduling calls queue correctly while it resolves.
    ctx.resume();
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Schedules a single enveloped oscillator tone.
 * Fire-and-forget: nodes are created, connected, and garbage-collected
 * automatically after stop().
 *
 * Envelope shape: short linear attack → exponential decay to near-silence.
 * We never touch exactly 0 with exponential ramps (Web Audio throws), so
 * 0.001 is used as "silence".
 *
 * @param {number} freq      Frequency in Hz
 * @param {number} duration  Total note length in seconds (attack + decay)
 * @param {OscillatorType} type  'sine' | 'square' | 'triangle' | 'sawtooth'
 * @param {number} startTime Delay from now, in seconds (for arpeggios)
 * @param {number} peakGain  0..1, pre-master volume for this note
 * @param {number} attack    Attack ramp length in seconds
 */
function playTone(freq, duration, type = 'sine', startTime = 0, peakGain = 0.8, attack = 0.01) {
  if (!ctx) return; // Graceful no-op before init()

  const t = ctx.currentTime + startTime;
  const peak = peakGain * MASTER_GAIN;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  // Stop slightly past the envelope tail so the ramp fully completes.
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/**
 * Builds (and caches) a 3-second mono white-noise buffer.
 * Only called after ctx is known non-null.
 *
 * @returns {AudioBuffer}
 */
function getNoiseBuffer() {
  if (noiseBuffer) return noiseBuffer;

  const seconds = 3;
  const sampleRate = ctx.sampleRate;
  const frameCount = sampleRate * seconds;

  noiseBuffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

// ---------------------------------------------------------------------------
// Public: sounds
// ---------------------------------------------------------------------------

export const sounds = {
  /**
   * Short mechanical "tick" — a gear snapping into the robot's belly.
   * Square wave gives it that hard-edged, satisfying click.
   * Very fast attack (2ms) so it feels instantaneous.
   */
  gearClick() {
    // Square waves are naturally loud/harsh → lower peakGain.
    playTone(440, 0.05, 'square', 0, 0.4, 0.002);
  },

  /**
   * Happy ascending major-triad arpeggio (A–C#–E).
   * Sine waves keep it warm and friendly. Notes overlap by ~20ms
   * so it flows rather than sounding like three separate beeps.
   */
  correct() {
    const notes = [440, 554, 659]; // A4, C#5, E5
    const step = 0.1;              // 100ms spacing → 20ms overlap on 120ms notes
    notes.forEach((freq, i) => {
      playTone(freq, 0.12, 'sine', i * step, 0.7, 0.01);
    });
  },

  /**
   * Gentle descending "boop boop" — wrong answer, but we're not mad.
   * Triangle waves are the softest waveform (only odd harmonics, rolling
   * off fast). Small gap between boops so they read as two distinct sounds.
   */
  wrong() {
    playTone(330, 0.15, 'triangle', 0,    0.6, 0.015);
    playTone(294, 0.15, 'triangle', 0.18, 0.6, 0.015);
  },

  /**
   * Sparkly reward chime — C major arpeggio across an octave (C-E-G-C).
   * Tight spacing + very short attack (5ms) makes it feel "bright" and
   * shimmery. The final high C rings out longer for a triumphant finish.
   */
  partEarned() {
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    const step = 0.08;
    notes.forEach((freq, i) => {
      const isLast = i === notes.length - 1;
      const dur = isLast ? 0.35 : 0.1;
      playTone(freq, dur, 'sine', i * step, 0.6, 0.005);
    });
  },

  /**
   * Random robot vocalization. Different pitch every call so each
   * robot feels like it has its own little voice.
   */
  robotBeep() {
    const freq = 200 + Math.random() * 200; // 200–400 Hz
    playTone(freq, 0.1, 'square', 0, 0.35, 0.005);
  },

  /**
   * 3-second rocket launch whoosh.
   *
   * White noise → resonant lowpass filter sweeping 200Hz → 4000Hz.
   * Low cutoff at the start = muffled rumble. As cutoff rises, more
   * high-frequency energy gets through = builds to a roar.
   * Q=10 adds a resonant peak that makes the sweep dramatic.
   */
  rocketLaunch() {
    if (!ctx) return;

    const t = ctx.currentTime;
    const duration = 3;
    const peak = 0.7 * MASTER_GAIN;

    // --- Noise source ---
    const source = ctx.createBufferSource();
    source.buffer = getNoiseBuffer();

    // --- Filter sweep (the "whoosh") ---
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 10;
    filter.frequency.setValueAtTime(200, t);
    filter.frequency.linearRampToValueAtTime(4000, t + duration);

    // --- Amplitude envelope ---
    // 100ms fade-in (avoid click), hold, 500ms fade-out.
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.1);
    gain.gain.setValueAtTime(peak, t + duration - 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(t);
    source.stop(t + duration);
  },

  /**
   * Pre-launch countdown beep. Pitch rises as n decreases (3→2→1),
   * building tension toward blastoff.
   *
   * @param {3 | 2 | 1} n
   */
  countdown(n) {
    const pitchMap = { 3: 300, 2: 400, 1: 500 };
    const freq = pitchMap[n] || 300;
    playTone(freq, 0.3, 'square', 0, 0.4, 0.01);
  },
};
