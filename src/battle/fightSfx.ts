/**
 * Fight sounds, synthesized so the bout does not depend on audio files.
 *
 * The browser will not play anything until the page has been clicked, which
 * is the same gesture that starts a fight. A looping homepage demo stays
 * quiet because it never asks for these.
 */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx.state === 'running' ? ctx : null;
}

function tone(
  ac: AudioContext,
  freq: number,
  at: number,
  dur: number,
  type: OscillatorType,
  gain: number,
  dest: AudioNode
) {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(amp);
  amp.connect(dest);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function noise(ac: AudioContext, at: number, dur: number, gain: number, freq: number, dest: AudioNode) {
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq, at);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(dest);
  src.start(at);
  src.stop(at + dur + 0.02);
}

/** The round bell: two metal partials, then the answer. */
export function playBell() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const bus = ac.createGain();
  bus.gain.value = 0.22;
  bus.connect(ac.destination);
  tone(ac, 830, now, 0.9, 'triangle', 0.9, bus);
  tone(ac, 1660, now, 0.55, 'sine', 0.25, bus);
  tone(ac, 830, now + 0.34, 1.1, 'triangle', 0.7, bus);
  tone(ac, 1660, now + 0.34, 0.6, 'sine', 0.18, bus);
}

/** A glove landing. `hits` above 1 is a combo, so the later shots sit higher. */
export function playPunch(hits = 1) {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const n = Math.max(1, Math.min(hits, 5));
  for (let i = 0; i < n; i++) {
    const at = now + i * 0.09;
    const bus = ac.createGain();
    bus.gain.value = 0.28;
    bus.connect(ac.destination);
    noise(ac, at, 0.08, 0.55, 900 + i * 180, bus);
    tone(ac, 140 - i * 8, at, 0.09, 'sine', 0.8, bus);
    tone(ac, 420 + i * 40, at, 0.05, 'square', 0.12, bus);
  }
}

/** Canvas. A low hit, then the room coming up. */
export function playKnockout() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const bus = ac.createGain();
  bus.gain.value = 0.3;
  bus.connect(ac.destination);
  noise(ac, now, 0.28, 0.9, 220, bus);
  tone(ac, 70, now, 0.4, 'sine', 1, bus);
  tone(ac, 520, now + 0.18, 0.45, 'triangle', 0.2, bus);
  tone(ac, 780, now + 0.28, 0.5, 'triangle', 0.16, bus);
}

/** A decision that stayed standing. */
export function playCheer() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const bus = ac.createGain();
  bus.gain.value = 0.16;
  bus.connect(ac.destination);
  noise(ac, now, 0.45, 0.35, 1400, bus);
  tone(ac, 660, now, 0.18, 'triangle', 0.35, bus);
  tone(ac, 880, now + 0.1, 0.22, 'triangle', 0.28, bus);
}
