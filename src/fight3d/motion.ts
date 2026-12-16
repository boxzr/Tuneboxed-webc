import type { BodyType } from './loadout';

export type MotionPunch = 'jab' | 'cross' | 'hook' | 'body' | 'uppercut' | 'flurry';
export type PunchPhaseName = 'wind' | 'snap' | 'hold' | 'rec' | 'done';

export interface PunchPhase {
  wind: number;
  snap: number;
  hold: number;
  rec: number;
}

/**
 * Fighting-game timing: a load-up long enough to read, a snap of a few frames
 * that arrives at full speed, a freeze on contact, then a recovery. The snap
 * is the short one; that is what makes it hit.
 */
export function punchPhases(kind: MotionPunch): PunchPhase {
  if (kind === 'jab') return { wind: 0.12, snap: 0.06, hold: 0.1, rec: 0.22 };
  if (kind === 'cross') return { wind: 0.16, snap: 0.07, hold: 0.12, rec: 0.26 };
  if (kind === 'hook') return { wind: 0.19, snap: 0.09, hold: 0.12, rec: 0.3 };
  if (kind === 'body') return { wind: 0.17, snap: 0.07, hold: 0.13, rec: 0.28 };
  if (kind === 'uppercut') return { wind: 0.24, snap: 0.1, hold: 0.26, rec: 0.34 };
  return { wind: 0.12, snap: 0.06, hold: 0.85, rec: 0.24 };
}

/** Seconds into a punch when the glove meets the other boxer. */
export function contactAt(kind: MotionPunch): number {
  const p = punchPhases(kind);
  return p.wind + p.snap;
}

/** Hands alternate, so a combo reads as a combination rather than one arm pumping. */
export const COMBO_SEQ: MotionPunch[] = ['jab', 'cross', 'hook', 'body'];
/** Seconds each punch of a combo gets. */
export const COMBO_SEG = 0.3;
/** Each punch in a combo plays its normal clip this much faster. */
const COMBO_RATE = 1.35;

/** A long string is thrown faster, so ten votes read as a barrage rather than a queue. */
export function comboSeg(hits: number): number {
  return hits <= 4 ? COMBO_SEG : Math.max(0.16, COMBO_SEG - (hits - 4) * 0.024);
}

/** The launcher at the end always gets its full swing. */
function comboRate(index: number, hits: number): number {
  return index === hits - 1 ? COMBO_RATE : (COMBO_RATE * COMBO_SEG) / comboSeg(hits);
}

/** Every string ends on the launcher: the last shot always sends them up. */
function comboKind(index: number, hits: number): MotionPunch {
  return index === hits - 1 ? 'uppercut' : COMBO_SEQ[index % COMBO_SEQ.length];
}

/** Which punch of an `hits`-long combo is playing, and how far into its own clip. */
export function comboMove(age: number, hits: number): { kind: MotionPunch; age: number; index: number } | null {
  const seg = comboSeg(hits);
  const index = Math.min(hits - 1, Math.floor(age / seg));
  const kind = comboKind(index, hits);
  const own = (age - index * seg) * comboRate(index, hits);
  return own > punchDuration(kind) ? null : { kind, age: own, index };
}

/** Seconds after the combo starts when each glove lands. */
export function comboContacts(hits: number): { at: number; kind: MotionPunch }[] {
  return Array.from({ length: hits }, (_, i) => {
    const kind = comboKind(i, hits);
    return { at: i * comboSeg(hits) + contactAt(kind) / comboRate(i, hits), kind };
  });
}

export function comboDuration(hits: number): number {
  return (hits - 1) * comboSeg(hits) + punchDuration('uppercut') / COMBO_RATE;
}

export function punchDuration(kind: MotionPunch): number {
  const p = punchPhases(kind);
  return p.wind + p.snap + p.hold + p.rec;
}

export function punchPhaseAt(age: number, kind: MotionPunch): PunchPhaseName {
  const p = punchPhases(kind);
  if (age < p.wind) return 'wind';
  if (kind === 'flurry') {
    if (age < p.wind + p.snap + p.hold) return 'hold';
    if (age < punchDuration(kind)) return 'rec';
    return 'done';
  }
  if (age < p.wind + p.snap) return 'snap';
  if (age < p.wind + p.snap + p.hold) return 'hold';
  if (age < punchDuration(kind)) return 'rec';
  return 'done';
}

/**
 * Signed extension of a punch.
 *
 * Negative is the load-up (fist pulled back). 1 is glove on the other
 * boxer's chin. 0 is back in the peek-a-boo.
 */
export function punchOut(age: number, kind: MotionPunch): number {
  const p = punchPhases(kind);
  if (kind === 'flurry') {
    return 0.72 + Math.sin(age * 26) * 0.34;
  }
  if (age < p.wind) return -0.38 * (age / p.wind);
  const after = age - p.wind;
  // Still speeding up when it lands; the freeze on contact is what stops it.
  if (after < p.snap) return -0.38 + 1.38 * Math.pow(after / p.snap, 1.5);
  const afterHold = after - p.snap;
  if (afterHold < p.hold) return 1;
  const rec = (afterHold - p.hold) / p.rec;
  if (rec >= 1) return 0;
  return 1 - rec * rec;
}

/**
 * How much of the gap to the other boxer is closed: a lean back to gather, a
 * dash that covers the floor, and 1 when the glove arrives. The rig turns it
 * into metres from where the other boxer actually is, so a punch never falls
 * short and never goes through them.
 */
export function stepIn(age: number, kind: MotionPunch): number {
  const p = punchPhases(kind);
  const go = p.wind * 0.55;
  if (age < go) return -0.1 * Math.sin((age / go) * (Math.PI / 2));
  const land = p.wind + p.snap;
  if (age < land) {
    const u = (age - go) / (land - go);
    return -0.1 + 1.1 * u * u * (3 - 2 * u);
  }
  return Math.max(0, 1 - Math.max(0, age - land - p.hold) / p.rec);
}

/** Seconds face up on the canvas after a launch, and to spring back up. */
export const FLOORED_S = 0.28;
export const KIP_UP_S = 0.42;

/**
 * What the other corner does when that punch lands.
 *
 * Jabs snap the head. Hooks twist the body. Uppercuts lift.
 * A flurry makes them cover up and eat it.
 */
export function hitReaction(kind: MotionPunch): {
  knock: number;
  lift: number;
  twist: number;
  cover: number;
  head: number;
} {
  if (kind === 'jab') return { knock: 0.48, lift: 0.06, twist: 0.14, cover: 0, head: 0.62 };
  if (kind === 'cross') return { knock: 0.66, lift: 0.08, twist: 0.28, cover: 0, head: 0.75 };
  if (kind === 'hook') return { knock: 0.78, lift: 0.12, twist: 0.7, cover: 0, head: 0.45 };
  if (kind === 'body') return { knock: 0.42, lift: 0, twist: 0.32, cover: 0.4, head: 0.1 };
  if (kind === 'uppercut') return { knock: 0.32, lift: 1.05, twist: 0.1, cover: 0, head: 0.85 };
  return { knock: 0.62, lift: 0.18, twist: 0.22, cover: 1, head: 0.35 };
}

export function weightOf(body: BodyType): {
  speed: number;
  bounce: number;
  knock: number;
  lunge: number;
} {
  if (body === 'heavy') return { speed: 0.86, bounce: 0.78, knock: 0.72, lunge: 1.12 };
  if (body === 'light') return { speed: 1.16, bounce: 1.18, knock: 1.22, lunge: 0.9 };
  return { speed: 1, bounce: 1, knock: 1, lunge: 1 };
}

function bounceOut(t: number): number {
  let x = Math.min(1, Math.max(0, t));
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) {
    x -= 1.5 / d1;
    return n1 * x * x + 0.75;
  }
  if (x < 2.5 / d1) {
    x -= 2.25 / d1;
    return n1 * x * x + 0.9375;
  }
  x -= 2.625 / d1;
  return n1 * x * x + 0.984375;
}

/** How long a knocked-out boxer takes to tip from standing onto the canvas. */
export const KNOCKDOWN_FALL = 0.55;

export type KnockdownStyle = 'down' | 'downSpin' | 'downFlat' | 'downSit';

export interface KnockdownMotion {
  y: number;
  /** Pitch in radians. Negative tips them away from the foe. */
  tilt: number;
  /** Roll magnitude; the rig multiplies by facing. */
  roll: number;
  /** Yaw, used by the corkscrew fall. */
  spin: number;
}

/**
 * Backward lean during a knockdown, in radians (negative tips them away from
 * the foe). Gravity-eased so the drop accelerates, then a small rebound off
 * the canvas that dies out.
 */
export function knockdownTilt(age: number): number {
  const lie = -1.08;
  if (age < KNOCKDOWN_FALL) {
    const u = age / KNOCKDOWN_FALL;
    return lie * u * u;
  }
  const after = age - KNOCKDOWN_FALL;
  return lie + Math.abs(Math.sin(after * 11)) * 0.12 * Math.exp(-after * 6);
}

/** Canvas bounce after a knockdown: flat while they fall, a small pop on landing, then still. */
export function knockdownY(age: number): number {
  if (age < KNOCKDOWN_FALL) return 0;
  const after = age - KNOCKDOWN_FALL;
  return 0.03 + Math.abs(Math.sin(after * 11)) * 0.06 * Math.exp(-after * 6);
}

function landBounce(after: number, freq: number, decay: number, lift: number): number {
  return lift + Math.abs(Math.sin(after * freq)) * lift * 2 * Math.exp(-after * decay);
}

/**
 * How a knocked-out boxer hits the canvas.
 *
 * `down` is the original backward tip. The others are the extra falls: a
 * corkscrew, a flat face-plant, and a sit that tips over.
 */
export function knockdownMotion(age: number, style: KnockdownStyle = 'down'): KnockdownMotion {
  if (style === 'downSpin') {
    const u = Math.min(1, age / 0.72);
    const after = Math.max(0, age - 0.72);
    return {
      y: age < 0.72 ? 0.16 * Math.sin(u * Math.PI) : landBounce(after, 12, 6.5, 0.025),
      tilt: -1.12 * u * u,
      roll: 0.22 * u,
      spin: u * Math.PI * 2,
    };
  }
  if (style === 'downFlat') {
    const fall = 0.38;
    const u = Math.min(1, age / fall);
    const after = Math.max(0, age - fall);
    return {
      y: age < fall ? 0 : landBounce(after, 14, 7, 0.02),
      tilt: -1.38 * u * u,
      roll: 0.82 * u,
      spin: 0.12 * u,
    };
  }
  if (style === 'downSit') {
    const sit = 0.4;
    const tip = 0.55;
    if (age < sit) {
      const t = age / sit;
      return { y: 0, tilt: 0.42 * t, roll: 0.06 * t, spin: 0 };
    }
    if (age < sit + tip) {
      const t = (age - sit) / tip;
      return {
        y: 0,
        tilt: 0.42 + (-1.18 - 0.42) * t * t,
        roll: 0.06 + 0.22 * t,
        spin: 0.1 * t,
      };
    }
    const after = age - sit - tip;
    return {
      y: landBounce(after, 10, 6, 0.02),
      tilt: -1.18 + Math.abs(Math.sin(after * 10)) * 0.08 * Math.exp(-after * 6),
      roll: 0.28,
      spin: 0.1,
    };
  }
  return {
    y: knockdownY(age),
    tilt: knockdownTilt(age),
    roll: 0.25,
    spin: 0,
  };
}

export function idleMotion(t: number, bounce: number): { y: number; x: number; weave: number } {
  return {
    y: Math.sin(t * 6.1) * 0.042 * bounce,
    x: Math.sin(t * 2.05) * 0.04,
    weave: Math.sin(t * 2.05) * 0.12 + Math.sin(t * 4.1) * 0.04,
  };
}
