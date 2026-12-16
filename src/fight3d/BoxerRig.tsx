import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CLOTH_HEX, HAIR_HEX, SKIN_HEX, hexOf, type FighterLoadout } from './loadout';
import { isKnockdown, type BoxerPose } from './punchDirector';
import { GAIT, type WalkStyle } from './walkStyles';
import { ANKLE, HIP, blankFrame, danceFrame, type Dance } from './dances';
import { SHIN, THIGH, solveLeg } from './legIK';
import { FootShadow } from './FootShadow';
import { ink, inkLines } from './toon';
import {
  FORE,
  GLOVE_R,
  HEAD,
  HEAD_R,
  RANGE,
  SHOULDER_X,
  SPINE,
  TORSO_Y,
  UPPER,
  bodyScale,
  timeScale,
  type Stage,
} from './fighterBody';
import {
  FLOORED_S,
  KIP_UP_S,
  comboMove,
  contactAt,
  hitReaction,
  idleMotion,
  knockdownMotion,
  punchOut,
  punchPhaseAt,
  stepIn,
  weightOf,
  type MotionPunch,
} from './motion';

/** The face and note are modelled on a 0.27 head. */
const HEAD_FIT = HEAD_R / 0.27;
/** Width of the trunks' side stripe, as an angle round the waist. */
const STRIPE_ARC = 0.5;
/** How far the chest is turned side-on in the fighting stance. */
const BLADE = 0.62;
/** Head yaw toward the TV camera so faces read in profile. */
const FACE_CHEAT = 0.55;

/** A darker, richer version of a paint, for trim that has to read against it. */
function shade(hex: string, k: number) {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** Frame-rate independent follow: same motion at 30, 60 and 144 fps. */
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

function asPunch(pose: BoxerPose): MotionPunch | null {
  if (
    pose === 'jab' ||
    pose === 'cross' ||
    pose === 'hook' ||
    pose === 'body' ||
    pose === 'uppercut' ||
    pose === 'flurry'
  )
    return pose;
  return null;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0);
const FWD = V(0, 0, 1);
const _dir = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _foe = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _ankle = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _rootInv = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _home = new THREE.Vector3();
const _land = new THREE.Vector3();
const _load = new THREE.Vector3();
const _bend = new THREE.Vector3();
const _through = new THREE.Vector3();
/** Too small to carry an ink line. */
const NO_LINE = { noLine: true };
const { x: HIP_X, y: HIP_Y } = HIP;
const { x: ANKLE_X, y: ANKLE_Y } = ANKLE;

/** Point a bone (mesh built along -Y) down `dir`, keeping its +X toward `side`. */
function orient(obj: THREE.Object3D, dir: THREE.Vector3, side: THREE.Vector3) {
  _by.copy(dir).multiplyScalar(-1);
  // A bone lying along the shoulder line would spin the glove; lean the reference forward.
  const along = Math.abs(side.dot(_by));
  _bx.copy(side);
  if (along > 0.6) _bx.addScaledVector(FWD, (along - 0.6) * 2.5);
  _bx.addScaledVector(_by, -_bx.dot(_by));
  if (_bx.lengthSq() < 1e-4) _bx.set(0, 0, 1).addScaledVector(_by, -_by.z);
  _bx.normalize();
  _bz.crossVectors(_bx, _by).normalize();
  _basis.makeBasis(_bx, _by, _bz);
  obj.quaternion.setFromRotationMatrix(_basis);
}

/** Two-bone arm: shoulder fixed, glove center on `target`, elbow toward `pole`. */
function solveArm(
  shoulder: THREE.Vector3,
  target: THREE.Vector3,
  pole: THREE.Vector3,
  side: THREE.Vector3,
  upper: THREE.Object3D,
  fore: THREE.Object3D
) {
  _dir.copy(target).sub(shoulder);
  const dist = THREE.MathUtils.clamp(_dir.length(), Math.abs(UPPER - FORE) + 0.03, UPPER + FORE - 0.002);
  _dir.normalize();
  const cosA = (UPPER * UPPER + dist * dist - FORE * FORE) / (2 * UPPER * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _perp.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
  if (_perp.lengthSq() < 1e-5) _perp.set(0, -1, 0);
  _perp.normalize();
  _elbow.copy(shoulder).addScaledVector(_dir, cosA * UPPER).addScaledVector(_perp, sinA * UPPER);
  _hand.copy(shoulder).addScaledVector(_dir, dist);

  upper.position.copy(shoulder);
  _tmp.copy(_elbow).sub(shoulder).normalize();
  orient(upper, _tmp, side);
  fore.position.copy(_elbow);
  _tmp.copy(_hand).sub(_elbow).normalize();
  orient(fore, _tmp, side);
}

/** A full turn every few seconds, for the showboat. */
function showboatSpin(t: number) {
  const k = (t % 3.4) / 3.4;
  if (k < 0.78) return 0;
  const u = (k - 0.78) / 0.22;
  return u * u * (3 - 2 * u) * Math.PI * 2;
}

/** Punches thrown at the air: which hand, and how far out. */
function shadowPunch(t: number, posing: boolean): { side: 1 | -1; ext: number } {
  const period = posing ? 0.24 : 0.42;
  const n = Math.floor(t / period);
  const k = (t / period) % 1;
  const ext = !posing && n % 3 === 2 ? 0 : Math.pow(Math.sin(k * Math.PI), 2);
  return { side: n % 2 ? 1 : -1, ext };
}

/** Hand target for an entrance, in torso space. Elbows stay bent; no arm goes up straight. */
function strutArm(
  style: WalkStyle,
  s: 1 | -1,
  t: number,
  walking: boolean,
  shadow: { side: 1 | -1; ext: number } | null,
  out: THREE.Vector3
) {
  const swing = Math.sin(t * GAIT[style].cadence + (s > 0 ? Math.PI : 0));
  switch (style) {
    case 'swagger':
      if (walking) return out.set(0.26 * s, -0.02, 0.1 + swing * 0.18);
      // Arms folded across the chest, then a pair of glove taps.
      if (Math.floor(t / 2) % 2 === 0) return out.set(-0.09 * s, s > 0 ? 0.0 : -0.04, 0.26);
      return out.set((0.15 - Math.max(0, Math.sin(t * 9)) * 0.03) * s, 0.2, 0.42);
    case 'shadowbox': {
      out.set(0.13 * s, 0.3, 0.38);
      if (shadow && shadow.side === s) out.lerp(_tmp.set(0.06 * s, 0.32, 0.56), shadow.ext);
      return out;
    }
    case 'hype': {
      if (walking) {
        const pump = Math.abs(Math.sin(t * GAIT.hype.cadence * 0.5));
        return out.set(0.38 * s, 0.36 + pump * 0.12, 0.12);
      }
      // Double biceps flex.
      return out.set(0.36 * s, 0.4 + Math.sin(t * 6) * 0.03, 0.02);
    }
    case 'stomp': {
      if (walking) {
        const pound = Math.abs(Math.sin(t * GAIT.stomp.cadence));
        return out.set((0.13 - pound * 0.03) * s, 0.18 + pound * 0.06, 0.4);
      }
      // Beats the chest, one glove then the other.
      const hit = Math.floor(t * 3) % 2 === (s > 0 ? 0 : 1);
      return hit ? out.set(0.1 * s, -0.02, 0.24) : out.set(0.24 * s, 0.12, 0.38);
    }
    case 'showboat': {
      if (walking) return out.set(0.2 * s, 0.05 + Math.sin(t * 9 + (s > 0 ? Math.PI : 0)) * 0.05, 0.3);
      // Dusts the gloves off in front of the trunks.
      return out.set((0.09 + Math.sin(t * 10) * 0.03 * s) * s, 0.04, 0.34);
    }
  }
}

const HEAD_C = new THREE.Vector3(...HEAD);
const HEAD_CLEAR = HEAD_R + GLOVE_R * 0.9;
const STRUT_REACH = UPPER + FORE - 0.05;

/** Keep a glove out of its own head and short of a locked-straight arm. */
function keepClear(target: THREE.Vector3, shoulder: THREE.Vector3) {
  _tmp.copy(target).sub(HEAD_C);
  const d = _tmp.length();
  if (d < HEAD_CLEAR) target.copy(HEAD_C).addScaledVector(_tmp, HEAD_CLEAR / Math.max(d, 1e-3));
  _tmp.copy(target).sub(shoulder);
  if (_tmp.length() > STRUT_REACH) target.copy(shoulder).addScaledVector(_tmp.normalize(), STRUT_REACH);
  return target;
}

function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  out.set(
    u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    u * u * a.z + 2 * u * t * c.z + t * t * b.z
  );
  return out;
}

type ArmSet = {
  shoulder: THREE.Vector3;
  pole: THREE.Vector3;
  side: THREE.Vector3;
  target: THREE.Vector3;
  smooth: THREE.Vector3;
  /** Where the glove was when it landed. */
  stuck: THREE.Vector3;
};

function makeArm(s: 1 | -1): ArmSet {
  return {
    shoulder: V(SHOULDER_X * s, 0.13, 0),
    pole: V(0.5 * s, -1, -0.25),
    side: V(s, 0, 0),
    target: V(0.13 * s, 0.3, 0.32),
    smooth: V(0.13 * s, 0.3, 0.32),
    stuck: V(0, 0, 0),
  };
}

/**
 * Boxing glove built along -Y: cuff, laced wrist, padded mitt, curled-finger bulb, thumb.
 * `orient` points +X outward on both arms, which flips Z: the back of the hand is +Z·s, the palm -Z·s.
 */
function Glove({ s, glove, cuff }: { s: 1 | -1; glove: THREE.Material; cuff: THREE.Material }) {
  return (
    <group position={[0, -FORE, 0]} scale={GLOVE_R / 0.12}>
      <mesh position={[0, 0.135, 0]} material={cuff}>
        <cylinderGeometry args={[0.074, 0.07, 0.07, 18]} />
      </mesh>
      <mesh position={[0, 0.08, 0]} material={glove}>
        <cylinderGeometry args={[0.084, 0.076, 0.06, 18]} />
      </mesh>
      <mesh position={[0, 0.085, -0.081 * s]} material={cuff} userData={NO_LINE}>
        <boxGeometry args={[0.03, 0.07, 0.012]} />
      </mesh>
      <mesh position={[0, -0.005, 0.012 * s]} scale={[0.96, 1.08, 1]} material={glove}>
        <sphereGeometry args={[0.12, 28, 20]} />
      </mesh>
      <mesh position={[0, -0.07, -0.022 * s]} scale={[0.98, 0.82, 1.02]} material={glove}>
        <sphereGeometry args={[0.104, 36, 26]} />
      </mesh>
      <mesh position={[-0.078, -0.012, -0.05 * s]} rotation={[0.35 * s, 0, -0.32]} material={glove}>
        <capsuleGeometry args={[0.04, 0.075, 8, 14]} />
      </mesh>
      {[0.03, 0.0, -0.03].map((y) => (
        <mesh key={y} position={[0, y, 0.124 * s]} rotation={[0, 0, 0]} material={cuff} userData={NO_LINE}>
          <boxGeometry args={[0.06, 0.008, 0.01]} />
        </mesh>
      ))}
      <mesh position={[0, 0.0, 0.122 * s]} material={cuff} userData={NO_LINE}>
        <boxGeometry args={[0.008, 0.075, 0.008]} />
      </mesh>
    </group>
  );
}

/** Eighth-note flag. Style changes the note: sixteenth, tall, short, long. */
function NoteFlag({ style, mat }: { style: FighterLoadout['hair']; mat: THREE.Material }) {
  const stem = style === 'mohawk' ? 0.46 : style === 'fade' ? 0.28 : 0.36;
  const flagLen = style === 'long' ? 0.34 : style === 'fade' ? 0.2 : 0.27;
  const flags = style === 'afro' ? 2 : 1;
  return (
    <group position={[0.1, 0.19, -0.06]} scale={1.2}>
      <mesh position={[0, stem / 2, 0]} material={mat}>
        <capsuleGeometry args={[0.045, stem, 6, 12]} />
      </mesh>
      {Array.from({ length: flags }, (_, i) => (
        <group key={i} position={[0, stem - i * 0.13, 0]} rotation={[-0.45, 0, 0]}>
          <mesh position={[0, 0, -flagLen / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]} material={mat}>
            <capsuleGeometry args={[0.06, flagLen, 6, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * The high-top's shaft, laces and cuff. Worn on the shin, not the foot, so it
 * leans with a bent knee while the sole below stays flat.
 */
function BootShaft({ shoe, sole, stripe }: { shoe: THREE.Material; sole: THREE.Material; stripe: THREE.Material }) {
  return (
    <group position={[0, 0, 0.005]}>
      <mesh position={[0, 0.1, 0]} material={shoe}>
        <cylinderGeometry args={[0.07, 0.074, 0.15, 20]} />
      </mesh>
      {/* Fills the ankle as the shaft and the flat foot angle apart. */}
      <mesh position={[0, 0.03, 0.01]} scale={[1, 0.9, 1.05]} material={shoe}>
        <sphereGeometry args={[0.074, 18, 14]} />
      </mesh>
      <mesh position={[0, 0.182, 0]} material={sole} userData={NO_LINE}>
        <torusGeometry args={[0.068, 0.012, 8, 24]} />
      </mesh>
      {[0.05, 0.085, 0.12].map((y) => (
        <mesh key={y} position={[0, y, 0.071]} material={stripe} userData={NO_LINE}>
          <boxGeometry args={[0.07, 0.008, 0.008]} />
        </mesh>
      ))}
    </group>
  );
}

/** High-top boxing boot's foot: coloured upper, white sole, side stripes. */
function Sneaker({ shoe, sole, stripe }: { shoe: THREE.Material; sole: THREE.Material; stripe: THREE.Material }) {
  return (
    <group position={[0, 0, 0.04]}>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.78]} material={shoe}>
        <capsuleGeometry args={[0.075, 0.13, 10, 18]} />
      </mesh>
      <mesh position={[0, -0.035, 0.005]} rotation={[Math.PI / 2, 0, 0]} scale={[1.08, 1, 0.3]} material={sole}>
        <capsuleGeometry args={[0.078, 0.14, 6, 14]} />
      </mesh>
      <mesh position={[0.07, 0.02, -0.01]} rotation={[0, 0, 0.1]} material={stripe} userData={NO_LINE}>
        <boxGeometry args={[0.012, 0.03, 0.12]} />
      </mesh>
      <mesh position={[-0.07, 0.02, -0.01]} rotation={[0, 0, -0.1]} material={stripe} userData={NO_LINE}>
        <boxGeometry args={[0.012, 0.03, 0.12]} />
      </mesh>
    </group>
  );
}

/** What the body is doing after a big shot, whatever pose the director asks for. */
type Flight = 'none' | 'air' | 'floor' | 'rise';

/**
 * TuneBoxed boxer: note head, long limbs, flat paint with an ink line.
 *
 * Fights like a 2D fighting game. The stance is side-on, feet are planted and
 * step, and a punch runs from the back foot through the hips and shoulder into
 * the glove. Arms are two-bone IK aimed at the other boxer's live position on
 * `stage`, so what lands on screen is what landed.
 */
export default function BoxerRig({
  loadout,
  pose,
  facing,
  faceCamera = false,
  beat = 0,
  hits = 3,
  hitTimes,
  stage,
  corner = 'a',
  finisher = false,
  wear = 0,
  walkStyle = 'swagger',
  dance = null,
}: {
  loadout: FighterLoadout;
  pose: BoxerPose;
  /** Changes on every punch; restarts the move even when the pose repeats. */
  beat?: number;
  facing: 1 | -1;
  faceCamera?: boolean;
  /** Punches in this boxer's combo, when the pose is `combo`. */
  hits?: number;
  /** Every glove arrival coming in, in seconds from the start of the exchange. */
  hitTimes?: { at: number; kind: MotionPunch }[];
  /** Shared positions of both boxers, in a bout. */
  stage?: Stage;
  corner?: 'a' | 'b';
  /** A knockout: the winner throws one last uppercut before celebrating. */
  finisher?: boolean;
  wear?: number;
  /** How they carry themselves on the walkout. */
  walkStyle?: WalkStyle;
  /** Danced instead of the walk style's pose whenever the pose is `taunt`. */
  dance?: Dance | null;
}) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const upL = useRef<THREE.Group>(null);
  const upR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const hipL = useRef<THREE.Group>(null);
  const hipR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const footL = useRef<THREE.Group>(null);
  const footR = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const legAngles = useMemo(() => ({ splay: 0, pitch: 0, knee: 0, reached: true }), []);
  const poseAt = useRef(-1);
  const lastPose = useRef<BoxerPose>(pose);
  const lastBeat = useRef(beat);
  const lastDance = useRef(dance);
  const moves = useMemo(blankFrame, []);
  const landedHits = useRef(0);
  /** Whether the knockout still needs its last punch. */
  const swinging = useRef(finisher);
  const arms = useMemo(() => ({ l: makeArm(-1), r: makeArm(1) }), []);
  /** Everything that carries over from one frame to the next. */
  const st = useRef({
    /** Ground given up (-) or taken (+), and height off the canvas. */
    z: 0,
    vz: 0,
    y: 0,
    vy: 0,
    flight: 'none' as Flight,
    flightAt: 0,
    tilt: 0,
    /** When the last shot landed on them, and which. */
    hitAt: -9,
    hit: null as MotionPunch | null,
    /** Feet, along the line between the corners. */
    footL: 0,
    footR: 0,
  });

  const body = hexOf(SKIN_HEX, loadout.skin);
  const flag = loadout.hair === 'none' ? body : hexOf(HAIR_HEX, loadout.hairColor);
  const trunks = hexOf(CLOTH_HEX, loadout.trunks);
  const gloves = hexOf(CLOTH_HEX, loadout.gloves);
  const shoes = hexOf(CLOTH_HEX, loadout.boots);
  const scale = bodyScale(loadout);
  const heavy = loadout.body === 'heavy';

  const mats = useMemo(
    () => ({
      body: ink(body),
      flag: ink(flag),
      trunks: ink(trunks, { double: true }),
      gloves: ink(gloves, { shine: true }),
      cuff: ink('#f4f1ea'),
      shoe: ink(shoes),
      sole: ink('#f1f1ee'),
      stripe: ink('#ffffff'),
      lid: ink(shade(body, 0.8)),
      guard: ink(trunks),
      wrap: ink('#f8fafc', { double: true }),
      eyeWhite: ink('#ffffff', { shade: 0.88 }),
      ink: ink('#0f0d14'),
      mouth: ink('#4a0d16'),
      teeth: ink('#ffffff'),
      bruise: ink('#7a2b4a'),
    }),
    [body, flag, trunks, gloves, shoes]
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useEffect(() => {
    if (root.current) return inkLines(root.current);
    // Parts are rebuilt when these change, so their outlines are too.
  }, [loadout.body, loadout.hair]);

  useFrame(({ clock }, delta) => {
    if (!root.current || !torso.current || !head.current) return;
    if (!upL.current || !upR.current || !foreL.current || !foreR.current) return;
    const t = clock.elapsedTime;
    const step = Math.min(0.05, Math.max(0.0005, delta || 0.016));
    // Hit-stop slows the clock, and with it everything that travels. The pose
    // itself finishes arriving during the freeze, so the frame that is held is
    // a straight arm and a snapped-back head, not two people nearly there.
    const fall = step * timeScale(clock);
    const s = st.current;
    if (poseAt.current < 0) poseAt.current = t;
    if (lastPose.current !== pose || lastBeat.current !== beat || lastDance.current !== dance) {
      lastPose.current = pose;
      lastBeat.current = beat;
      lastDance.current = dance;
      poseAt.current = t;
      landedHits.current = 0;
      // Throwing from the floor is not a thing: they are up.
      if (pose !== 'idle' && pose !== 'hurt' && !isKnockdown(pose)) {
        s.flight = 'none';
        s.tilt = s.y = 0;
      }
      // Decided while they were already on the canvas: they stay there.
      if (isKnockdown(pose) && s.flight !== 'none') {
        landedHits.current = 1;
        // Halfway back to their feet is not up: the legs go and they fall again.
        if (s.flight === 'rise') {
          s.flight = 'air';
          s.vy = s.vz = 0;
        }
      }
      swinging.current = finisher && !stage?.[corner === 'a' ? 'b' : 'a'].down;
    }
    const age = t - poseAt.current;
    const wt = weightOf(loadout.body);

    // ----- What they are throwing -----
    const ending = pose === 'won' && swinging.current && age * wt.speed < 0.95;
    const combo = pose === 'combo' ? comboMove(age * wt.speed, hits) : null;
    const punch: MotionPunch | null = ending ? 'uppercut' : combo ? combo.kind : asPunch(pose);
    const pAge = combo ? combo.age : age * wt.speed;
    const out = punch ? punchOut(pAge, punch) : 0;
    const phase = punch ? punchPhaseAt(pAge, punch) : 'done';
    const ext = phase === 'done' ? 0 : Math.max(0, Math.min(1, out));
    const wind = phase === 'done' ? 0 : Math.max(0, -out / 0.38);
    /** 0 at the top of the load-up, 1 at contact. */
    const drive = Math.max(0, Math.min(1, (out + 0.38) / 1.38));
    // A flurry is one long clip: which hand is out, and how far.
    const rattle = punch === 'flurry' && phase === 'hold' ? Math.sin(pAge * 24) : 0;

    // ----- What lands on them -----
    const ko = isKnockdown(pose);
    const incoming = pose === 'hurt' ? hitTimes : undefined;
    let arrived = 0;
    if (incoming) while (arrived < incoming.length && age >= incoming[arrived].at) arrived++;
    while (incoming && landedHits.current < arrived) {
      const i = landedHits.current++;
      const kind = incoming[i].kind;
      s.hitAt = t;
      s.hit = kind;
      if (kind === 'uppercut') {
        s.flight = 'air';
        s.flightAt = t;
        s.vy = 3.6 * (0.85 + wt.knock * 0.15);
        s.vz = -1.15 * wt.knock;
      } else {
        // A string pins them in range until the shot that sends them.
        const last = i === incoming.length - 1;
        s.vz = -(last ? 3.1 : 1.1) * wt.knock * (0.4 + hitReaction(kind).knock);
      }
    }
    if (ko && landedHits.current === 0 && age >= (hitTimes?.[0]?.at ?? contactAt('uppercut'))) {
      landedHits.current = 1;
      s.hitAt = s.flightAt = t;
      s.hit = 'uppercut';
      s.flight = 'air';
      s.vy = 4.4;
      s.vz = -1.7;
    }

    // ----- Off their feet -----
    if (s.flight === 'air') {
      s.vy -= 10.5 * fall;
      s.y += s.vy * fall;
      s.z += s.vz * fall;
      s.tilt = damp(s.tilt, -1.52, ko ? 4.5 : 6, fall);
      if (s.y <= 0 && s.vy < 0) {
        s.y = 0;
        s.vz *= 0.5;
        if (s.vy < -1.6) s.vy *= -0.32;
        else {
          s.flight = 'floor';
          s.flightAt = t;
          s.vy = 0;
        }
      }
    } else if (s.flight === 'floor') {
      s.tilt = damp(s.tilt, -1.52, 14, fall);
      s.vz = damp(s.vz, 0, 7, fall);
      s.z += s.vz * fall;
      if (!ko && t - s.flightAt > FLOORED_S) {
        s.flight = 'rise';
        s.flightAt = t;
      }
    } else if (s.flight === 'rise') {
      const u = Math.min(1, (t - s.flightAt) / KIP_UP_S);
      s.tilt = -1.52 * (1 - u * u * (3 - 2 * u));
      s.y = Math.sin(u * Math.PI) * 0.16;
      if (u >= 1) {
        s.flight = 'none';
        s.y = s.tilt = 0;
      }
    } else {
      s.vz = damp(s.vz, 0, 6.5, fall);
      s.z += s.vz * fall;
    }
    const flying = s.flight !== 'none';
    // The fall itself differs from knockout to knockout.
    const km = ko && flying ? knockdownMotion(Math.max(0, t - s.hitAt), pose) : null;

    const since = t - s.hitAt;
    const rocked = since < 0.7 && !flying && s.hit ? Math.exp(-since * 6) : 0;
    const hr = rocked > 0.02 && s.hit ? hitReaction(s.hit) : null;

    const idle = idleMotion(t + (facing > 0 ? 0 : 1.7), wt.bounce);
    const walking = pose === 'walk';
    const celebrating = pose === 'won' && dance != null && !ending;
    const dancing = (pose === 'taunt' || celebrating) && dance ? danceFrame(dance, age, moves) : null;
    // In the ring they stand side-on to the camera; a victory dance turns to face it.
    const toCrowd = celebrating && !faceCamera ? -facing * (Math.PI / 2) : 0;
    const posing = pose === 'taunt' && !dancing;
    const won = pose === 'won' && !ending && !dancing;
    const lost = pose === 'lost';
    /** Up on the toes with the hands in front of the chin. */
    const fighting = !walking && !posing && !dancing && !won && !lost;
    const gait = GAIT[walkStyle];
    const stride = walking ? Math.sin(t * gait.cadence) : 0;
    const spin = walkStyle === 'showboat' && (walking || posing) ? showboatSpin(t) : 0;
    const shadow = walkStyle === 'shadowbox' && (walking || posing) ? shadowPunch(t, posing) : null;

    // ----- Footwork along the line between the corners -----
    const r = root.current;
    const me = stage?.[corner];
    const foe = stage?.[corner === 'a' ? 'b' : 'a'];
    const unit = scale.z;
    let homeX = 0;
    if (stage && r.parent) {
      r.parent.getWorldPosition(_tmp);
      homeX = _tmp.x;
    }
    if (punch && phase !== 'done' && !flying) {
      // Close exactly the distance there is, and stay in their face afterwards.
      if (foe && phase !== 'rec') {
        const gap = Math.max(0, Math.abs(foe.x - homeX) - RANGE[punch]) / unit;
        const chasing = combo !== null && combo.index > 0;
        s.z = damp(s.z, gap * (chasing ? 1 : stepIn(pAge, punch)), chasing ? 24 : 60, step);
      }
      s.vz = 0;
    } else if (!flying && Math.abs(s.vz) < 0.5) {
      const sway = fighting && stage ? Math.sin(t * 1.35 + (facing > 0 ? 0 : 2.2)) * 0.11 : 0;
      s.z = damp(s.z, sway, 3, step);
    }
    // The ropes.
    if (stage) s.z = Math.max((-2.05 + Math.abs(homeX)) / unit, s.z);

    const crouch =
      !fighting || flying
        ? 0
        : punch === 'uppercut'
          ? -0.18 * wind + 0.06 * ext
          : punch === 'body'
            ? -0.2 * Math.max(wind, ext)
            : punch
              ? -0.05 - 0.03 * ext
              : hr && s.hit === 'body'
                ? -0.12 * rocked
                : -0.05 + idle.y * 0.45;
    const hop = won ? Math.abs(Math.sin(t * 8)) * 0.1 : 0;
    const poseHop = !posing
      ? 0
      : walkStyle === 'hype'
        ? Math.abs(Math.sin(t * 7)) * 0.12
        : walkStyle === 'shadowbox'
          ? Math.abs(Math.sin(t * 6.1)) * 0.05
          : walkStyle === 'stomp'
            ? 0
            : Math.abs(Math.sin(t * 4)) * 0.03;
    const shimmy = walkStyle === 'showboat' && (walking || posing) ? Math.sin(t * 2.7) * 0.06 : 0;

    r.position.z = s.z;
    if (dancing) {
      r.position.y = dancing.y;
      r.position.x = damp(r.position.x, dancing.x, 26, step);
      r.rotation.x = damp(r.rotation.x, 0, 12, step);
      r.rotation.y = damp(r.rotation.y, dancing.turn + toCrowd, celebrating ? 8 : 30, step);
      r.rotation.z = damp(r.rotation.z, dancing.roll, 30, step);
    } else if (flying) {
      // Turns about the hips rather than the soles, and lands on its back.
      const lie = Math.sin(-s.tilt);
      r.position.y = s.y / scale.y + 0.11 * lie + (s.flight === 'air' ? 0.3 * lie * Math.min(1, s.y * 2) : 0);
      r.position.z = s.z + 0.5 * lie;
      r.position.x = damp(r.position.x, 0, 8, step);
      r.rotation.x = s.tilt;
      r.rotation.y = km ? km.spin : damp(r.rotation.y, 0, 10, step);
      r.rotation.z = damp(r.rotation.z, km ? facing * km.roll * 0.35 : 0, 10, step);
    } else {
      const walkBob = walking ? Math.abs(stride) * (gait.bob + gait.hop) : 0;
      r.position.y = damp(r.position.y, crouch + hop + poseHop + walkBob, punch ? 60 : 22, step);
      r.position.x = damp(r.position.x, shimmy, 14, step);
      r.rotation.x = damp(r.rotation.x, 0, 14, step);
      r.rotation.z = damp(
        r.rotation.z,
        walking ? stride * gait.roll : posing && walkStyle === 'showboat' ? Math.sin(t * 5.4) * 0.1 : 0,
        12,
        step
      );
      const ry = Math.atan2(Math.sin(r.rotation.y), Math.cos(r.rotation.y));
      r.rotation.y = spin > 0 ? spin : damp(ry, walking ? stride * 0.1 : 0, 14, step);
    }

    // ----- Hips and shoulders: this is where the power comes from -----
    // In a bout the chest opens toward the camera, so the pair mirror each other.
    const lead = faceCamera ? -1 : facing;
    const rear = -lead;
    let bend = 0.06;
    let twist = 0;
    let tilt = 0;
    if (dancing) {
      bend = dancing.pitch;
      twist = dancing.yaw;
      tilt = dancing.tilt;
    } else if (fighting) {
      // Positive `open` is more side-on; negative brings the rear shoulder through.
      let open = BLADE;
      bend = 0.13 + idle.weave * 0.12;
      if (punch === 'jab') {
        open += 0.3 * ext - 0.18 * wind;
        bend = 0.1 + 0.14 * ext;
      } else if (punch === 'cross') {
        open += 0.28 * wind - 1.42 * ext;
        bend = 0.06 + 0.24 * ext;
      } else if (punch === 'hook') {
        // A haymaker: leans right back over the rear leg, then comes over the top.
        open += 0.5 * wind - 1.55 * ext;
        bend = 0.06 - 0.26 * wind + 0.42 * ext;
        tilt = lead * 0.2 * ext;
      } else if (punch === 'body') {
        open += 0.42 * ext - 0.6 * wind;
        bend = 0.26 + 0.3 * ext;
      } else if (punch === 'uppercut') {
        open += 0.42 * wind - 1.35 * ext;
        bend = 0.1 + 0.34 * wind - 0.32 * ext;
      } else if (punch === 'flurry') {
        open = 0.12 + 0.62 * rattle;
        bend = 0.2;
      } else if (flying) {
        open = 0.2;
        bend = s.flight === 'air' ? -0.35 : s.flight === 'rise' ? 0.5 * Math.min(1, -s.tilt) : 0;
      } else if (hr) {
        open -= rocked * hr.twist * 1.1;
        bend = s.hit === 'body' ? 0.13 + 0.62 * rocked : 0.1 - 0.62 * rocked * (0.5 + hr.head);
      }
      twist = -lead * open;
    } else {
      bend = lost
        ? 0.3
        : won
          ? -0.1
          : walking
            ? 0.06 + gait.lean
            : walkStyle === 'stomp'
              ? 0.22
              : walkStyle === 'swagger'
                ? -0.1
                : 0.06;
      twist = shadow
        ? -shadow.side * 0.4 * shadow.ext - stride * gait.twist
        : walking
          ? -stride * gait.twist
          : 0;
    }
    const chest = torso.current;
    const snap = punch ? 55 : hr ? 45 : dancing ? 30 : 14;
    chest.rotation.x = damp(chest.rotation.x, bend, snap, step);
    chest.rotation.y = damp(chest.rotation.y, twist, snap, step);
    chest.rotation.z = damp(chest.rotation.z, tilt, 26, step);
    chest.position.y = TORSO_Y - SPINE + SPINE * Math.cos(chest.rotation.x);
    chest.position.z = SPINE * Math.sin(chest.rotation.x);

    // ----- Head -----
    const h = head.current;
    if (dancing) {
      h.rotation.x = damp(h.rotation.x, dancing.nod, 26, step);
      h.rotation.y = damp(h.rotation.y, dancing.look, 26, step);
      h.rotation.z = damp(h.rotation.z, dancing.cock, 26, step);
    } else {
      const nod = hr
        ? s.hit === 'body'
          ? 0.3 * rocked
          : -0.95 * rocked * hr.head
        : flying
          ? s.flight === 'air'
            ? -0.5
            : 0.1
          : lost
            ? 0.34
            : won
              ? -0.15
              : walking && walkStyle === 'swagger'
                ? Math.sin(t * gait.cadence * 2) * 0.07
                : posing && (walkStyle === 'hype' || walkStyle === 'stomp')
                  ? -0.22
                  : punch
                    ? 0.12
                    : 0;
      // Eyes stay on the target while the shoulders turn underneath.
      const watch = faceCamera ? 0 : -facing * FACE_CHEAT * (punch ? 0.55 : 1);
      const jerk = hr ? lead * rocked * hr.twist : 0;
      h.rotation.x = damp(h.rotation.x, nod - (fighting ? chest.rotation.x * 0.6 : 0), hr ? 50 : 18, step);
      h.rotation.y = damp(h.rotation.y, watch - (fighting ? chest.rotation.y : 0) + jerk * 0.9, 30, step);
      h.rotation.z = damp(h.rotation.z, jerk * 0.35, 30, step);
    }
    if (mouth.current) {
      const shout = posing && (walkStyle === 'hype' || walkStyle === 'stomp');
      const open = dancing ? dancing.mouth : hr || flying || shout ? 2.4 : won || posing ? 1.6 : punch ? 1.5 : 1;
      mouth.current.scale.y = damp(mouth.current.scale.y, open, 24, step);
    }
    if (eyes.current) {
      const blink = (pose === 'idle' || walking) && Math.sin(t * 0.9) > 0.985 ? 0.1 : 1;
      eyes.current.scale.y = damp(eyes.current.scale.y, hr ? 0.22 : ko && flying ? 0.14 : blink, 34, step);
    }

    // ----- Arms -----
    chest.updateWorldMatrix(true, false);
    if (me) {
      r.getWorldPosition(_tmp);
      me.x = _tmp.x;
      me.y = s.y;
      me.down = flying;
      h.getWorldPosition(me.head);
    }
    _foe.set(0, HEAD[1], 1.02);
    if (foe) chest.worldToLocal(_foe.copy(foe.head));
    _q.copy(chest.quaternion).invert();

    /** A spot relative to the chest but square to the opponent, whatever the shoulders are doing. */
    const square = (x: number, y: number, z: number, into: THREE.Vector3) => into.set(x, y, z).applyQuaternion(_q);

    for (const key of ['l', 'r'] as const) {
      const arm = arms[key];
      const side = key === 'l' ? -1 : 1;
      const front = side === lead;
      arm.pole.set(0.5 * side, -1, -0.25);
      let rate = 16;
      if (fighting) {
        // Lead glove out in front at eye height, rear glove home on the chin.
        if (front) square(lead * 0.02, 0.24 + idle.y, 0.4, _home);
        else square(rear * 0.07, 0.2 + idle.y, 0.25, _home);
        arm.target.copy(_home);
        square(side * 0.35, -1, -0.15, arm.pole);

        const mine = punch === 'flurry' || (punch === 'jab' || punch === 'body' ? front : !front);
        if (flying) {
          if (s.flight === 'air') arm.target.set(0.36 * side, 0.42 + Math.sin(t * 13 + side) * 0.08, 0.16);
          else if (s.flight === 'floor') arm.target.set(0.5 * side, 0.22, -0.02);
          else arm.target.set(0.2 * side, 0.1, 0.34);
          rate = 14;
        } else if (punch && mine && phase !== 'done') {
          // The near side of the other boxer. Once it lands it stays put while the head snaps away.
          if (phase === 'hold' && punch !== 'flurry') _land.copy(arm.stuck);
          else {
            const down = punch === 'body' ? 0.5 : punch === 'uppercut' ? 0.17 : 0.02;
            _land.copy(_foe).add(square(0, -down, 0, _hit));
            _tmp.copy(_land).sub(arm.shoulder).normalize();
            _land.addScaledVector(_tmp, -(HEAD_R * 0.8 + GLOVE_R * 0.75));
            if (phase === 'snap') arm.stuck.copy(_land);
          }
          rate = 80;
          if (punch === 'flurry') {
            const reach = Math.max(0, front ? rattle : -rattle);
            arm.target.lerp(_land, Math.sqrt(reach));
          } else if (punch === 'uppercut') {
            // Down by the hip, then straight up through the chin and past it.
            square(rear * 0.16, -0.26, 0.1, _load);
            square(0, 0.62, 0.3, _through);
            if (phase === 'wind') arm.target.lerp(_load, Math.min(1, wind * 1.6));
            else if (phase === 'snap') bezier(_load, _bend.copy(_land).add(square(0, -0.22, 0.02, _hit)), _land, drive, arm.target);
            else if (phase === 'hold') arm.target.copy(_through);
            else arm.target.lerp(_through, ext);
            square(side * 0.5, -0.9, -0.5, arm.pole);
            if (phase === 'hold') rate = 22;
          } else if (punch === 'hook') {
            // Cocked behind the ear, over the top in an arc, down onto the cheek.
            square(rear * 0.24, 0.4, -0.2, _load);
            if (phase === 'wind') arm.target.lerp(_load, Math.min(1, wind * 1.5));
            else if (phase === 'snap') bezier(_load, square(rear * 0.16, 0.8, 0.28, _bend), _land, drive, arm.target);
            else arm.target.lerp(_land, ext);
            square(side * 0.9, 0.5, -0.3, arm.pole);
          } else {
            // Straights: cocked by the ear or the ribs, then a line to the target.
            if (punch === 'body') square(side * 0.14, 0.02, 0.04, _load);
            else square(side * 0.12, 0.22, front ? 0.2 : 0.02, _load);
            if (phase === 'wind') arm.target.lerp(_load, Math.min(1, wind * 1.6));
            else if (phase === 'snap') arm.target.copy(_load).lerp(_land, drive);
            else arm.target.lerp(_land, ext);
          }
        } else if (punch) {
          // The other hand stays home and covers the chin.
          square(side * 0.07, 0.24, 0.22, arm.target);
          rate = 24;
        } else if (hr) {
          if (s.hit === 'body') square(side * 0.1, -0.02, 0.26, arm.target);
          else square(side * 0.26, 0.1 + 0.16 * rocked, 0.3 - 0.2 * rocked, arm.target);
          rate = 26;
        }
      } else if (won) {
        arm.target.set(0.34 * side, 0.62 + Math.sin(t * 8 + side) * 0.05, 0.1);
        keepClear(arm.target, arm.shoulder);
      } else if (lost) {
        arm.target.set(0.2 * side, -0.4, 0.08);
      } else if (dancing) {
        const hand = key === 'l' ? dancing.l : dancing.r;
        keepClear(arm.target.set(hand[0], hand[1], hand[2]), arm.shoulder);
        rate = 34;
      } else {
        strutArm(walkStyle, side, t, walking, shadow, arm.target);
        if (shadow) rate = 45;
        else keepClear(arm.target, arm.shoulder);
      }
      arm.smooth.lerp(arm.target, 1 - Math.exp(-rate * step));
      if (!fighting && !shadow) keepClear(arm.smooth, arm.shoulder);
      solveArm(
        arm.shoulder,
        arm.smooth,
        arm.pole,
        arm.side,
        key === 'l' ? upL.current : upR.current,
        key === 'l' ? foreL.current : foreR.current
      );
    }

    // ----- Legs -----
    const planted = dancing !== null || ((fighting || won || lost) && !flying);
    if (planted) {
      r.updateMatrix();
      _rootInv.copy(r.matrix).invert();
    }
    for (const side of [-1, 1] as const) {
      const hip = (side < 0 ? hipL : hipR).current;
      const leg = (side < 0 ? legL : legR).current;
      const shin = (side < 0 ? shinL : shinR).current;
      const foot = (side < 0 ? footL : footR).current;
      if (!hip || !leg || !shin || !foot) continue;
      const front = side === lead;
      let pitch = 0;
      let knee = 0;
      let splay = -0.1 * side;
      let yaw = 0;
      let toe = 0;
      let rate = 60;
      if (planted) {
        if (dancing) {
          const f = side < 0 ? dancing.footL : dancing.footR;
          // Feet are placed on the floor under the rig, turning with the body but
          // not riding its sway or crouch, so the knees take up the difference.
          _ankle.set(side * (ANKLE_X + f[0]), ANKLE_Y + f[1], f[2]).applyAxisAngle(_up, r.rotation.y);
          _ankle.z += s.z;
          yaw = -side * (side < 0 ? dancing.kneeL : dancing.kneeR);
          toe = side < 0 ? dancing.toeL : dancing.toeR;
        } else {
          // A wide base: lead foot forward, rear foot back. Each is left behind
          // by the body and steps to catch up, front foot first.
          const base = fighting ? (front ? 0.2 : -0.24) : front ? 0.06 : -0.06;
          const want = s.z + base;
          const key = side < 0 ? 'footL' : 'footR';
          s[key] = damp(s[key], want, front ? 30 : 15, step);
          const lift = Math.min(1, Math.abs(want - s[key]) * 4) * 0.09;
          // Up on the ball of the back foot as the hip comes through.
          toe = front || !fighting ? 0 : punch && punch !== 'jab' && punch !== 'body' ? -0.2 - 0.45 * ext : -0.2;
          _ankle.set(side * (fighting ? 0.1 : ANKLE_X), ANKLE_Y + lift - toe * 0.08, s[key]);
          yaw = fighting ? -lead * 0.35 : 0;
        }
        _ankle.applyMatrix4(_rootInv).sub(hip.position).applyAxisAngle(_up, -yaw);
        solveLeg([0, 0, 0], [_ankle.x, _ankle.y, _ankle.z], legAngles);
        pitch = legAngles.pitch;
        knee = legAngles.knee;
        splay = legAngles.splay;
      } else {
        s.footL = s.footR = s.z;
        if (flying) {
          const kick = Math.sin(t * 12 + (front ? 0 : 2)) * 0.2;
          if (s.flight === 'air') {
            pitch = front ? -1.0 + kick : -0.45 - kick;
            knee = front ? 0.9 : 0.6;
          } else if (s.flight === 'floor') {
            pitch = front ? -0.5 : -0.08;
            knee = front ? 0.95 : 0.12;
          } else {
            const u = Math.min(1, (t - s.flightAt) / KIP_UP_S);
            pitch = -1.3 * Math.sin(u * Math.PI);
            knee = 1.5 * Math.sin(u * Math.PI);
          }
          toe = -0.4;
          rate = 16;
        } else if (walking) {
          // The knee folds as that leg comes through, so it walks rather than scissors.
          knee = 0.08 + Math.max(0, -side * Math.cos(t * gait.cadence)) * 0.85;
          pitch = side * stride * gait.stride - knee * 0.4;
          rate = 26;
        } else {
          pitch = side * (Math.sin(t * 6.1) * 0.05 * wt.bounce + 0.1 + (walkStyle === 'stomp' ? 0.12 : 0));
          knee = 0.05;
          rate = 22;
        }
      }
      hip.rotation.y = damp(hip.rotation.y, yaw, rate, step);
      leg.rotation.z = damp(leg.rotation.z, splay, rate, step);
      leg.rotation.x = damp(leg.rotation.x, pitch, rate, step);
      shin.rotation.x = damp(shin.rotation.x, knee, rate, step);
      foot.rotation.x = damp(foot.rotation.x, flying ? 0.4 : -(pitch + knee) - toe, rate, step);
      foot.rotation.z = damp(foot.rotation.z, planted ? -splay : 0, rate, step);
      foot.rotation.y = damp(foot.rotation.y, dancing ? -yaw * 0.6 : 0, rate, step);
    }
  });

  const bruise = Math.min(1, Math.max(0, wear));
  // A heavyweight carries a gut over the band; everyone else is all ribs.
  const waist = heavy ? { r: 0.19, flare: 0.035 } : { r: 0.135, flare: 0.05 };
  const trunksH = 0.26;
  const trunksY = 0.62;
  const limb = heavy ? 1.25 : 1;

  const arm = (side: 1 | -1, up: React.RefObject<THREE.Group>, fore: React.RefObject<THREE.Group>) => (
    <>
      <group ref={up}>
        <mesh material={mats.body}>
          <sphereGeometry args={[0.062 * limb, 16, 12]} />
        </mesh>
        <mesh position={[0, -UPPER / 2, 0]} material={mats.body}>
          <capsuleGeometry args={[0.045 * limb, UPPER - 0.08, 8, 14]} />
        </mesh>
      </group>
      <group ref={fore}>
        <mesh position={[0, -(FORE - 0.1) / 2, 0]} material={mats.body}>
          <capsuleGeometry args={[0.043 * limb, FORE - 0.14, 8, 14]} />
        </mesh>
        <Glove s={side} glove={mats.gloves} cuff={mats.cuff} />
      </group>
    </>
  );

  return (
    <>
      {!stage && <FootShadow />}
    <group
      rotation={[0, faceCamera ? 0 : facing * (Math.PI / 2), 0]}
      scale={[scale.x, scale.y, scale.z]}
    >
      <group ref={root}>
        {([-1, 1] as const).map((s) => (
          <group key={s} ref={s < 0 ? hipL : hipR} position={[HIP_X * s, HIP_Y, s < 0 ? HIP.z : -HIP.z]}>
            <group ref={s < 0 ? legL : legR} rotation={[0, 0, -0.1 * s, 'ZXY']}>
              <mesh position={[0, -THIGH / 2, 0]} material={mats.body}>
                <capsuleGeometry args={[0.052 * limb, THIGH - 0.06, 6, 14]} />
              </mesh>
              <group ref={s < 0 ? shinL : shinR} position={[0, -THIGH, 0]}>
                <mesh position={[0, -SHIN / 2, 0]} material={mats.body}>
                  <capsuleGeometry args={[0.046 * limb, SHIN - 0.06, 6, 14]} />
                </mesh>
                <group position={[0, -SHIN, 0]} scale={0.86}>
                  <BootShaft shoe={mats.shoe} sole={mats.sole} stripe={mats.stripe} />
                </group>
                <group ref={s < 0 ? footL : footR} position={[0, -SHIN, 0]} rotation={[0, 0, 0, 'XZY']}>
                  <group scale={0.95}>
                    <Sneaker shoe={mats.shoe} sole={mats.sole} stripe={mats.stripe} />
                  </group>
                </group>
              </group>
            </group>
          </group>
        ))}

        {/* One loose piece, open at the hem, so a lifted knee comes out from under it. */}
        <mesh position={[0, trunksY, 0]} material={mats.trunks}>
          <cylinderGeometry args={[waist.r, waist.r + waist.flare, trunksH, 32, 1, true]} />
        </mesh>
        {/* Side stripes, cut as panels of the same cone so they lie in the cloth. */}
        {([-1, 1] as const).map((s) => (
          <mesh key={s} position={[0, trunksY, 0]} material={mats.wrap} userData={NO_LINE}>
            <cylinderGeometry
              args={[
                waist.r + 0.004,
                waist.r + waist.flare + 0.004,
                trunksH,
                10,
                1,
                true,
                (s > 0 ? Math.PI / 2 : (Math.PI * 3) / 2) - STRIPE_ARC / 2,
                STRIPE_ARC,
              ]}
            />
          </mesh>
        ))}
        <mesh position={[0, trunksY + trunksH / 2 + 0.03, 0]} material={mats.wrap}>
          <cylinderGeometry args={[waist.r + 0.004, waist.r + 0.006, 0.07, 32]} />
        </mesh>

        <group ref={torso} position={[0, TORSO_Y, 0]}>
          {/* Chest, ribs and waist: a narrow wedge, wide at the shoulders. */}
          <mesh position={[0, 0.05, 0]} scale={[1.18, 1, 0.82]} material={mats.body}>
            <sphereGeometry args={[heavy ? 0.19 : 0.15, 32, 22]} />
          </mesh>
          <mesh position={[0, -0.09, 0]} material={mats.body}>
            <cylinderGeometry args={[heavy ? 0.19 : 0.135, heavy ? 0.17 : 0.112, 0.2, 26]} />
          </mesh>
          {heavy && (
            <mesh position={[0, -0.08, 0.05]} material={mats.body}>
              <sphereGeometry args={[0.19, 28, 20]} />
            </mesh>
          )}
          <mesh position={[0, 0.2, 0]} material={mats.body}>
            <cylinderGeometry args={[0.05, 0.062, 0.14, 16]} />
          </mesh>

          {arm(-1, upL, foreL)}
          {arm(1, upR, foreR)}

          <group ref={head} position={HEAD}>
            <group scale={HEAD_FIT}>
              <mesh material={mats.body}>
                <sphereGeometry args={[0.27, 40, 30]} />
              </mesh>
              <group ref={eyes} position={[0, 0.04, 0]}>
                {([-1, 1] as const).map((s) => (
                  <group key={s} position={[0.085 * s, 0, 0.235]} rotation={[0, 0.3 * s, 0]}>
                    <mesh userData={NO_LINE} scale={[0.9, 1.15, 0.5]} material={mats.eyeWhite}>
                      <sphereGeometry args={[0.056, 24, 18]} />
                    </mesh>
                    <mesh userData={NO_LINE} position={[-0.01 * s, -0.006, 0.022]} scale={[1, 1.2, 0.6]} material={mats.ink}>
                      <sphereGeometry args={[0.034, 20, 16]} />
                    </mesh>
                    <mesh userData={NO_LINE} position={[-0.02 * s, 0.014, 0.043]} material={mats.eyeWhite}>
                      <sphereGeometry args={[0.011, 10, 8]} />
                    </mesh>
                    <mesh userData={NO_LINE} position={[0.002 * s, -0.018, 0.04]} material={mats.eyeWhite}>
                      <sphereGeometry args={[0.005, 8, 6]} />
                    </mesh>
                    {/* Upper lid, tipped in toward the nose: the fighter's scowl. */}
                    <mesh
                      userData={NO_LINE}
                      position={[0, 0.012, 0.004]}
                      rotation={[-0.2, 0, 0.32 * s]}
                      scale={[0.98, 1.2, 0.56]}
                      material={mats.lid}
                    >
                      <sphereGeometry args={[0.059, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36]} />
                    </mesh>
                  </group>
                ))}
              </group>
              {([-1, 1] as const).map((s) => (
                <mesh userData={NO_LINE} key={s} position={[0.088 * s, 0.128, 0.228]} rotation={[0.3, 0.3 * s, 0.42 * s]} scale={[1, 1, 0.7]} material={mats.ink}>
                  <capsuleGeometry args={[0.02, 0.08, 6, 12]} />
                </mesh>
              ))}
              <group ref={mouth} position={[0, -0.085, 0.245]} rotation={[0.35, 0, 0]}>
                <mesh userData={NO_LINE} scale={[1, 0.45, 0.4]} material={mats.mouth}>
                  <sphereGeometry args={[0.06, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
                </mesh>
                <mesh userData={NO_LINE} position={[0, -0.002, 0.004]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.5]} material={mats.guard}>
                  <capsuleGeometry args={[0.011, 0.075, 6, 12]} />
                </mesh>
                <mesh userData={NO_LINE} position={[0, 0.004, 0.01]} scale={[1, 1, 0.5]} material={mats.teeth}>
                  <boxGeometry args={[0.05, 0.006, 0.01]} />
                </mesh>
              </group>
              {bruise > 0.15 && (
                <mesh
                  position={[-0.13, 0.0, 0.21]}
                  scale={0.5 + bruise * 0.8}
                  material={mats.bruise}
                  userData={NO_LINE}
                >
                  <sphereGeometry args={[0.045, 10, 8]} />
                </mesh>
              )}
              <NoteFlag style={loadout.hair} mat={mats.flag} />
            </group>
          </group>
        </group>
      </group>
    </group>
    </>
  );
}
