/**
 * Fight sounds, synthesized so the bout does not depend on audio files.
 *
 * Punches are called by the ring on the frame a glove lands, so what you hear
 * is what you see, through hit-stop and slow motion alike.
 *
 * The browser will not play anything until the page has been touched.
 * `unlockSfx` waits for that touch, so the first punch is not the silent one.
 */

import { useSyncExternalStore } from 'react';
import type { MotionPunch } from '../fight3d/motion';
import { readNumber, readString, writeString } from './prefs';

const MUTE_KEY = 'tb.sfx';
/** Same fader and output device as the songs. See useAudioSettings.ts. */
const VOLUME_KEY = 'tb.volume';
const SINK_KEY = 'tb.sinkId';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let hiss: AudioBuffer | null = null;

let muted = typeof window !== 'undefined' && readString(MUTE_KEY, 'on') === 'off';
const watchers = new Set<() => void>();

export function setSfxMuted(next: boolean): void {
  muted = next;
  writeString(MUTE_KEY, next ? 'off' : 'on');
  watchers.forEach((w) => w());
}

export const useSfxMuted = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
    () => muted,
    () => false
  );

/** Call from a click or key press. */
export function wakeSfx(): void {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // A ten-punch string stacks up; this keeps it loud without it breaking up.
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 6;
    squash.attack.value = 0.002;
    squash.release.value = 0.12;
    out = ctx.createGain();
    out.connect(squash);
    const ceiling = ctx.createGain();
    ceiling.gain.value = 0.82;
    squash.connect(ceiling);
    ceiling.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
}

export function unlockSfx(): () => void {
  // Already touched, which is how most fights start. A page opened cold (an OBS
  // source) is allowed to play anyway, so it is worth asking.
  wakeSfx();
  window.addEventListener('pointerdown', wakeSfx);
  window.addEventListener('keydown', wakeSfx);
  return () => {
    window.removeEventListener('pointerdown', wakeSfx);
    window.removeEventListener('keydown', wakeSfx);
  };
}

/** One sound's own fader, or null when there is nothing to play it on. */
function bus(level: number): { ac: AudioContext; to: GainNode; now: number } | null {
  if (muted || !ctx || !out || ctx.state !== 'running') return null;
  out.gain.value = Math.min(1, Math.max(0, readNumber(VOLUME_KEY, 0.8)));
  const sink = readString(SINK_KEY, '');
  const routed = ctx as AudioContext & { sinkId?: string; setSinkId?: (id: string) => Promise<void> };
  if (routed.setSinkId && typeof routed.sinkId === 'string' && routed.sinkId !== sink) {
    void routed.setSinkId(sink).catch(() => {});
  }
  const to = ctx.createGain();
  to.gain.value = level;
  to.connect(out);
  return { ac: ctx, to, now: ctx.currentTime };
}

/** A pitched body that drops as it fades, which is what makes a thud a thud. */
function thud(ac: AudioContext, to: AudioNode, at: number, from: number, down: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(down, at + dur);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp);
  amp.connect(to);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** Filtered noise: leather, air, or a crowd, depending on the band and the shape. */
function air(
  ac: AudioContext,
  to: AudioNode,
  at: number,
  o: { type: BiquadFilterType; from: number; to?: number; q?: number; rise: number; dur: number; gain: number }
) {
  if (!hiss) return;
  const src = ac.createBufferSource();
  src.buffer = hiss;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q ?? 0.7;
  filter.frequency.setValueAtTime(o.from, at);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, at + o.dur);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(o.gain, at + o.rise);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(to);
  src.start(at, Math.random() * 1.5);
  src.stop(at + o.dur + 0.02);
}

/** The glove on its way. Quiet, and only there to set up the one that lands. */
export function playSwing(): void {
  const b = bus(0.22);
  if (b) air(b.ac, b.to, b.now, { type: 'bandpass', from: 500, to: 1500, q: 1.2, rise: 0.09, dur: 0.17, gain: 0.5 });
}

/** How each punch sounds: body pitch, then how much leather is on top. */
const VOICE: Record<MotionPunch, { from: number; down: number; dur: number; slap: number }> = {
  jab: { from: 210, down: 80, dur: 0.1, slap: 2600 },
  cross: { from: 185, down: 64, dur: 0.14, slap: 2100 },
  hook: { from: 165, down: 55, dur: 0.17, slap: 1700 },
  body: { from: 130, down: 44, dur: 0.2, slap: 700 },
  uppercut: { from: 200, down: 42, dur: 0.28, slap: 1900 },
  flurry: { from: 210, down: 80, dur: 0.1, slap: 2400 },
};

/** A glove landing. `level` is the ring's own measure of how hard. */
export function playHit(level: number, kind: MotionPunch): void {
  const b = bus(0.46 + Math.min(1.4, level) * 0.2);
  if (!b) return;
  const { ac, to, now } = b;
  const v = VOICE[kind];
  // Never quite the same twice, or a string sounds like a machine.
  const pitch = 0.92 + Math.random() * 0.16;
  thud(ac, to, now, v.from * pitch, v.down * pitch, v.dur, 1);
  air(ac, to, now, { type: 'bandpass', from: v.slap * pitch, q: 0.9, rise: 0.002, dur: 0.055, gain: 0.8 });
  air(ac, to, now, { type: 'lowpass', from: 480, rise: 0.003, dur: v.dur * 0.8, gain: 0.5 });
  if (level < 0.9) return;
  // The big ones rattle the ring and get the crowd.
  thud(ac, to, now, 92, 34, level >= 1.3 ? 0.7 : 0.4, 0.6);
  air(ac, to, now + 0.08, { type: 'bandpass', from: 620, to: 820, q: 0.8, rise: 0.16, dur: level >= 1.3 ? 1.5 : 0.8, gain: 0.3 });
}

function strike(ac: AudioContext, to: AudioNode, at: number, gain: number) {
  // A bell is not in tune with itself: that is the difference from a beep.
  for (const [freq, level, dur] of [
    [784, 0.6, 1.5],
    [1193, 0.3, 1.1],
    [1718, 0.22, 0.8],
    [2542, 0.12, 0.45],
  ] as const) {
    thud(ac, to, at, freq, freq * 0.998, dur, level * gain);
  }
}

/** Two strikes to start a round. */
export function playBell(): void {
  const b = bus(0.4);
  if (!b) return;
  strike(b.ac, b.to, b.now, 1);
  strike(b.ac, b.to, b.now + 0.3, 0.85);
}

/** It is over: the bell, and the crowd on their feet for a knockout. */
export function playRoar(knockout: boolean): void {
  const b = bus(knockout ? 0.5 : 0.34);
  if (!b) return;
  const { ac, to, now } = b;
  // After the last punch has had its moment.
  const at = now + (knockout ? 0.75 : 0.1);
  for (let i = 0; i < 3; i++) strike(ac, to, at + i * 0.2, 0.6);
  const dur = knockout ? 3.2 : 1.8;
  air(ac, to, at, { type: 'bandpass', from: 560, to: 760, q: 0.6, rise: 0.4, dur, gain: 0.5 });
  air(ac, to, at + 0.1, { type: 'bandpass', from: 1300, to: 1050, q: 1.1, rise: 0.5, dur: dur * 0.85, gain: 0.28 });
}
