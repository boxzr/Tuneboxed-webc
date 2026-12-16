import * as THREE from 'three';
import type { FighterLoadout } from './loadout';
import type { MotionPunch } from './motion';

/** Measurements of the boxer, in rig units, shared by the rig and the ring. */

/** Root-local height of the torso group, which is the middle of the chest. */
export const TORSO_Y = 0.96;
/** The waist sits this far under it; the torso leans about the waist. */
export const SPINE = 0.2;
/** Torso-local head center and radius. */
export const HEAD: [number, number, number] = [0, 0.42, 0.01];
export const HEAD_R = 0.2;
export const SHOULDER_X = 0.175;
export const UPPER = 0.29;
/** Elbow to glove center. */
export const FORE = 0.31;
export const GLOVE_R = 0.1;
/** Rig units to metres, so a long-legged boxer still fits the ring. */
const RIG = 0.86;

/**
 * Distance between the two boxers, in metres, at the moment each punch lands.
 * Set from the arm's length: straights land at full extension, the hook and
 * the uppercut from inside.
 */
export const RANGE: Record<MotionPunch, number> = {
  jab: 0.93,
  cross: 0.95,
  hook: 0.76,
  body: 0.84,
  uppercut: 0.68,
  flurry: 0.84,
};

/** Where a boxer is right now, for the other one to aim at. World space. */
export interface StageMark {
  x: number;
  y: number;
  /** Off their feet: launched, or flat on the canvas. */
  down: boolean;
  head: THREE.Vector3;
}
export type Stage = { a: StageMark; b: StageMark };

export function makeStage(cornerX: number): Stage {
  const mark = (x: number): StageMark => ({
    x,
    y: 0,
    down: false,
    head: new THREE.Vector3(x, (TORSO_Y + HEAD[1]) * RIG, 0),
  });
  return { a: mark(-cornerX), b: mark(cornerX) };
}

export function bodyScale(loadout: FighterLoadout) {
  if (loadout.body === 'heavy') return { x: 1.16 * RIG, y: 0.98 * RIG, z: 1.12 * RIG };
  if (loadout.body === 'light') return { x: 0.9 * RIG, y: 1.04 * RIG, z: 0.94 * RIG };
  return { x: RIG, y: RIG, z: RIG };
}

/** World height of the head center standing up. */
export function headWorldY(loadout: FighterLoadout): number {
  return (TORSO_Y + HEAD[1]) * bodyScale(loadout).y;
}

/**
 * How fast the fight is running: 1 is real time, near 0 is frozen on a hit.
 * Kept per clock, so two rings on one page do not freeze each other.
 */
const scales = new WeakMap<THREE.Clock, number>();

export function setTimeScale(clock: THREE.Clock, scale: number) {
  scales.set(clock, scale);
}

export function timeScale(clock: THREE.Clock): number {
  return scales.get(clock) ?? 1;
}
