import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import BoxerRig from './BoxerRig';
import { makeStage, type Stage } from './fighterBody';
import { Contacts, ImpactBurst, TimeWarp, newImpact, type ImpactRef, type Incoming } from './Impact';
import RingScene from './RingScene';
import Referee, { type RefCall } from './Referee';
import Nametag from './Nametag';
import { StageShadow } from './FootShadow';
import ArenaCrowd, { type CrowdPerson } from './ArenaCrowd';
import type { FighterLoadout } from './loadout';
import { isKnockdown, type BoxerPose } from './punchDirector';
import { comboContacts, contactAt, weightOf, type MotionPunch } from './motion';
import Walkout, { type Walker } from './Walkout';
import type { Dance } from './dances';
import './fight3d.css';

export interface RingFighter {
  name: string;
  loadout: FighterLoadout;
  pose: BoxerPose;
  /** Bumps on every punch, so a second jab in a row replays instead of freezing. */
  beat?: number;
  /** Punches in the combo, when the pose is `combo`. */
  hits?: number;
  songTitle?: string;
  votes?: number;
  /** Danced whenever the pose is `taunt`, and as the victory celebration. */
  dance?: Dance | null;
}

type RingMode = 'bout' | 'locker' | 'parade' | 'walkout';

export interface Shot {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

/**
 * The bout is shot like a 2D fighting game: square to the line between the
 * corners, at chest height, on a longer lens so the two stay the same size.
 * CameraAim slides it along with them and widens as they part.
 */
const CAMERA: Record<RingMode, Shot> = {
  bout: { position: [0, 1.06, 4.5], lookAt: [0, 0.9, 0], fov: 27 },
  locker: { position: [0, 1.0, 3.7], lookAt: [0, 0.74, 0], fov: 36 },
  parade: { position: [0, 1.9, 7.1], lookAt: [0, 0.95, 0.2], fov: 34 },
  walkout: { position: [0, 2, -6], lookAt: [0, 1.4, -13], fov: 42 },
};

/** Before the bell: a wider, higher establishing shot that dollies in to the bout framing. */
const INTRO_SHOT: Shot = { position: [1.25, 1.75, 3.7], lookAt: [0, 0.95, 0], fov: 42 };
/**
 * After the bell on a decision: a slow drift toward the middle of the ring,
 * aimed low so both boxers stand in the upper part of the picture and the
 * winner's lower third has the canvas to itself.
 */
const RESULT_SHOT: Shot = { position: [0, 1.32, 2.95], lookAt: [0, 0.78, 0], fov: 40 };
/** Metres of ring either side of the pair that stay in frame. */
const BOUT_MARGIN = 0.62;
/** A phone shows a narrower slice, so the camera may pull back this far to keep both in. */
const MAX_FOV = 62;
/**
 * Fraction of the frame the walkout picture is shifted up, so the boxer stands
 * clear of the lower third along the bottom edge.
 */
const WALKOUT_LIFT = 0.13;
/** World X of each corner: just outside punching range, so a punch has to step in. */
const CORNER_X = 0.68;

function asPunch(pose?: BoxerPose): MotionPunch | undefined {
  if (
    pose === 'jab' ||
    pose === 'cross' ||
    pose === 'hook' ||
    pose === 'body' ||
    pose === 'uppercut' ||
    pose === 'flurry'
  )
    return pose;
}

function wearFrom(self?: number, other?: number): number {
  const a = Math.max(0, self ?? 0);
  const b = Math.max(0, other ?? 0);
  const total = a + b;
  if (total <= 0) return 0;
  return Math.min(1, b / total);
}

const EMPTY_FANS: CrowdPerson[] = [];

function punchWeight(kind: MotionPunch): number {
  if (kind === 'flurry') return 0.85;
  if (kind === 'uppercut') return 1.05;
  if (kind === 'hook') return 0.72;
  if (kind === 'cross') return 0.6;
  if (kind === 'body') return 0.62;
  return 0.48;
}

/** A flurry is one clip with this many gloves in it, this far apart. */
const FLURRY_HITS = 6;
const FLURRY_EVERY = 0.131;

/** Every glove arrival from this boxer's current move, in seconds, with how hard it lands. */
function contactsOf(attacker?: RingFighter, finishing = false): { at: number; kind: MotionPunch; level: number; quick?: boolean }[] {
  if (!attacker) return [];
  const speed = weightOf(attacker.loadout.body).speed;
  if (finishing) return [{ at: contactAt('uppercut') / speed, kind: 'uppercut', level: 1.4 }];
  if (attacker.pose === 'combo') {
    const list = comboContacts(attacker.hits ?? 3);
    return list.map((c, i) => ({
      at: c.at / speed,
      kind: c.kind,
      level: i === list.length - 1 ? 1.1 : list.length > 4 ? 0.5 + i * 0.03 : 0.5 + i * 0.1,
      quick: list.length > 4 && i < list.length - 1,
    }));
  }
  if (attacker.pose === 'flurry') {
    return Array.from({ length: FLURRY_HITS }, (_, i) => ({
      at: (contactAt('flurry') + 0.03 + i * FLURRY_EVERY) / speed,
      kind: i === FLURRY_HITS - 1 ? ('hook' as const) : ('jab' as const),
      level: i === FLURRY_HITS - 1 ? 0.95 : 0.42,
    }));
  }
  const kind = asPunch(attacker.pose);
  return kind ? [{ at: contactAt(kind) / speed, kind, level: punchWeight(kind) }] : [];
}

/**
 * Picks the fight up where it was left. After a spell in another tab the first
 * frame arrives with the whole absence in it, which would skip every punch,
 * fall and hit straight to its end.
 */
function SteadyClock() {
  useFrame(({ clock }, dt) => {
    if (dt > 0.25) clock.elapsedTime -= dt - 1 / 60;
  }, -3);
  return null;
}

function CameraAim({
  mode,
  impact,
  stage,
  ko,
  call,
  reduced,
  still,
}: {
  mode: RingMode;
  /** Replaces the locker or parade framing. */
  still?: Shot;
  impact: ImpactRef;
  stage: Stage;
  /** The corner on the canvas, if anyone is. */
  ko: 'a' | 'b' | null;
  call: RefCall;
  /** Cut straight to each shot, no shake. */
  reduced: boolean;
}) {
  const { camera, size } = useThree();
  const shake = useRef(0);
  const zoom = useRef(0);
  const seen = useRef(0);
  const pos = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const fov = useRef(CAMERA[mode].fov);
  const snap = useRef(true);
  const want = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3() }), []);

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;
    // The offset is given in real pixels: three.js sets the camera's aspect to
    // fullWidth / fullHeight here, so a 1 x 1 "frame" squashed every walkout
    // to a square picture stretched across a wide canvas.
    if (mode === 'walkout') {
      persp.setViewOffset(size.width, size.height, 0, WALKOUT_LIFT * size.height, size.width, size.height);
    } else {
      persp.clearViewOffset();
      persp.aspect = size.width / Math.max(1, size.height);
      persp.updateProjectionMatrix();
    }
    snap.current = true;
  }, [camera, mode, size.width, size.height]);

  const shakeAt = useRef(0);

  useFrame((_, dt) => {
    if (mode === 'walkout') return;
    const step = Math.min(0.05, Math.max(0.001, dt || 0.016));
    if (impact.current.key !== seen.current) {
      seen.current = impact.current.key;
      shake.current = impact.current.level;
      zoom.current = impact.current.level;
    }
    shake.current *= Math.pow(0.004, step);
    zoom.current *= Math.pow(0.05, step);

    // Off the wall clock: the shake carries on while the fight is frozen.
    shakeAt.current += step;
    const shot =
      mode === 'bout' && call === 'intro'
        ? INTRO_SHOT
        : mode === 'bout' && call === 'over' && !ko
          ? RESULT_SHOT
          : mode !== 'bout' && still
            ? still
            : CAMERA[mode];
    want.pos.set(...shot.position);
    want.look.set(...shot.lookAt);
    let wantFov = shot.fov;
    let rate = 0.12;
    if (mode === 'bout' && call === 'intro') rate = 0.4;
    if (mode === 'bout') {
      const aspect = size.width / Math.max(1, size.height);
      const { a, b } = stage;
      // Head to boots, so someone flat on the canvas is in the picture too.
      const left = Math.min(a.x, a.head.x, b.x, b.head.x);
      const right = Math.max(a.x, a.head.x, b.x, b.head.x);
      const mid = (left + right) / 2;
      const high = Math.max(a.y, b.y);
      if (call === 'fight' || ko) {
        // Between the two, and up with whoever has been launched.
        want.pos.x = mid;
        want.look.x = mid;
        want.look.y += high * 0.3;
        rate = 0.004;
      }
      const half = (right - left) / 2 + BOUT_MARGIN;
      const dist = want.pos.distanceTo(want.look);
      const fit = THREE.MathUtils.radToDeg(2 * Math.atan(half / (dist * aspect)));
      wantFov = Math.max(wantFov + high * 5, Math.min(MAX_FOV, fit));
    }
    const k = snap.current || reduced ? 1 : 1 - Math.pow(rate, step);
    snap.current = false;
    pos.current.lerp(want.pos, k);
    look.current.lerp(want.look, k);
    fov.current += (wantFov - fov.current) * k;
    if (reduced) shake.current = zoom.current = 0;

    const j = shake.current * 0.045;
    camera.position.set(
      pos.current.x + Math.sin(shakeAt.current * 72) * j,
      pos.current.y + Math.cos(shakeAt.current * 55) * j,
      pos.current.z
    );
    camera.lookAt(look.current);
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera) {
      persp.fov = fov.current - zoom.current * 1.7;
      persp.updateProjectionMatrix();
    }
  });
  return null;
}

/** The creator's stage: a lit plinth the fighter turns on. */
function Turntable({ yaw, children }: { yaw: number; children: React.ReactNode }) {
  const spin = useRef<THREE.Group>(null);
  const ring = useRef<THREE.MeshStandardMaterial>(null);
  const footShadow = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.5)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => footShadow.dispose(), [footShadow]);
  useFrame(({ clock }) => {
    if (spin.current) spin.current.rotation.y = THREE.MathUtils.lerp(spin.current.rotation.y, yaw, 0.12);
    if (ring.current) ring.current.emissiveIntensity = 0.5 + Math.sin(clock.elapsedTime * 2.2) * 0.12;
  });
  return (
    <group position={[0, 0, 0.35]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.06, 64]} />
        <meshStandardMaterial color="#17121f" roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.6, 0.012, 8, 96]} />
        <meshStandardMaterial ref={ring} color="#f1eee8" emissive="#f1eee8" emissiveIntensity={0.5} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.064, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshBasicMaterial map={footShadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* The soles' underside is ~1 cm above the rig's origin, so the rig sits that much below the deck. */}
      <group ref={spin} position={[0, 0.05, 0]}>
        {children}
      </group>
    </group>
  );
}

/** Plain dark paper with one soft light on it, the same as behind the page pictures. */
function StudioBackdrop() {
  const paper = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(256, 230, 0, 256, 230, 330);
    grad.addColorStop(0, '#4a4556');
    grad.addColorStop(0.5, '#36323f');
    grad.addColorStop(1, '#211e28');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => paper.dispose(), [paper]);
  return <primitive object={paper} attach="background" />;
}

function Scene({
  mode,
  a,
  b,
  parade,
  call,
  stage,
  impact,
  hype,
  onHit,
  fans,
  walker,
  walkSeconds,
  walkOffset,
  lockerYaw,
  framed,
}: {
  mode: RingMode;
  a?: RingFighter;
  b?: RingFighter;
  parade?: RingFighter[];
  call: RefCall;
  stage: Stage;
  impact: ImpactRef;
  hype: number;
  onHit: (level: number, kind: MotionPunch) => void;
  fans: CrowdPerson[];
  walker?: Walker;
  walkSeconds: number;
  walkOffset: number;
  lockerYaw: number;
  /** A line-up with its own framing stands in a plain studio, like the page pictures. */
  framed: boolean;
}) {
  const crowd = useMemo(() => {
    const taken = new Set(
      [a?.name, b?.name].filter((n): n is string => Boolean(n)).map((n) => n.toLowerCase())
    );
    return fans.filter((f) => !taken.has(f.name.toLowerCase())).slice(0, 8).map((f) => ({ ...f, named: true }));
  }, [a?.name, b?.name, fans]);

  if (mode === 'walkout') {
    return walker ? (
      <Suspense fallback={null}>
        <Walkout key={`${walker.side}-${walker.name}`} walker={walker} duration={walkSeconds} offset={walkOffset} />
      </Suspense>
    ) : null;
  }

  // The knockout blow is the winner's: it lands before the loser goes down.
  const aFinishes = a?.pose === 'won' && isKnockdown(b?.pose ?? 'idle');
  const bFinishes = b?.pose === 'won' && isKnockdown(a?.pose ?? 'idle');
  const fromA = contactsOf(a, aFinishes);
  const fromB = contactsOf(b, bFinishes);
  const incoming: Incoming[] = [
    ...fromA.map((c) => ({ ...c, on: 'b' as const })),
    ...fromB.map((c) => ({ ...c, on: 'a' as const })),
  ].sort((x, y) => x.at - y.at);

  return (
    <>
      {framed ? (
        <StudioBackdrop />
      ) : (
        <RingScene studio={mode === 'locker'} proceduralRing={mode !== 'locker'} openFront={mode === 'bout'} />
      )}
      {mode === 'bout' && (
        <Suspense fallback={null}>
          <ArenaCrowd people={crowd} hype={hype} />
        </Suspense>
      )}
      <Suspense fallback={null}>
        {mode === 'locker' && a && (
          <Turntable yaw={lockerYaw}>
            <BoxerRig loadout={a.loadout} pose={a.pose} beat={a.beat} facing={1} faceCamera dance={a.dance} />
          </Turntable>
        )}
        {mode === 'bout' && a && b && (
          <>
            <group position={[-CORNER_X, 0, 0]}>
              <BoxerRig
                loadout={a.loadout}
                pose={a.pose}
                beat={a.beat}
                facing={1}
                dance={a.dance}
                hits={a.hits}
                hitTimes={fromB}
                stage={stage}
                corner="a"
                finisher={aFinishes}
                wear={wearFrom(a.votes, b.votes)}
              />
            </group>
            <group position={[CORNER_X, 0, 0]}>
              <BoxerRig
                loadout={b.loadout}
                pose={b.pose}
                beat={b.beat}
                facing={-1}
                dance={b.dance}
                hits={b.hits}
                hitTimes={fromA}
                stage={stage}
                corner="b"
                finisher={bFinishes}
                wear={wearFrom(b.votes, a.votes)}
              />
            </group>
            <StageShadow stage={stage} side="a" />
            <StageShadow stage={stage} side="b" />
            <Referee call={call} />
            <Contacts
              beat={`${a.beat}|${a.pose}|${b.beat}|${b.pose}`}
              incoming={incoming}
              stage={stage}
              impact={impact}
              onHit={onHit}
            />
            <ImpactBurst impact={impact} />
          </>
        )}
        {mode === 'parade' &&
          (parade ?? []).slice(0, 8).map((f, i, all) => {
            const span = Math.min(all.length, 8);
            const x = span === 1 ? 0 : (i - (span - 1) / 2) * 1.15;
            return (
              <group key={`${f.name}-${i}`} position={[x, 0, 0.4]}>
                <BoxerRig loadout={f.loadout} pose={f.pose} beat={f.beat} dance={f.dance} facing={1} faceCamera />
                {f.name && <Nametag name={f.name} y={1.85} width={0.9} plate={!framed} />}
              </group>
            );
          })}
      </Suspense>
    </>
  );
}

/**
 * One WebGL ring, reused by the homepage demo, the lobby locker, the room
 * and the stream board.
 */
export default function FightCanvas({
  mode,
  a,
  b,
  parade,
  className = '',
  call = 'fight',
  fans = EMPTY_FANS,
  walker,
  walkSeconds = 30,
  walkOffset = 0,
  lockerYaw = 0,
  shot,
  onLand,
}: {
  mode: RingMode;
  a?: RingFighter;
  b?: RingFighter;
  parade?: RingFighter[];
  className?: string;
  call?: RefCall;
  fans?: CrowdPerson[];
  /** Who is entering, in walkout mode. */
  walker?: Walker;
  walkSeconds?: number;
  /** Seconds into the walker's song. */
  walkOffset?: number;
  /** Turntable angle in locker mode, radians. */
  lockerYaw?: number;
  /**
   * A closer framing for the locker or the line-up, for a page that shows a
   * boxer or two rather than a full room. The stock shots stay as they are.
   */
  shot?: Shot;
  /** Every glove that arrives, on the frame it arrives. */
  onLand?: (level: number, kind: MotionPunch) => void;
}) {
  // Fixed for the life of the canvas. New options make R3F swap in a fresh
  // camera without sizing it, which stretched the ring after every walkout;
  // CameraAim and Walkout move this one every frame instead.
  const [cameraOptions] = useState(() => ({
    position: CAMERA[mode].position,
    fov: CAMERA[mode].fov,
    near: 0.12,
    far: 40,
  }));
  const reduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const impact = useRef(newImpact());
  const [stage] = useState(() => makeStage(CORNER_X));
  // The stands jump with a big shot, then settle.
  const [hype, setHype] = useState(0.15);
  const calm = useRef(0);
  const landed = useRef(onLand);
  landed.current = onLand;
  const onHit = useCallback((level: number, kind: MotionPunch) => {
    landed.current?.(level, kind);
    if (level < 0.9) return;
    setHype(1.2);
    window.clearTimeout(calm.current);
    calm.current = window.setTimeout(() => setHype(0.15), 900);
  }, []);
  useEffect(() => () => window.clearTimeout(calm.current), []);
  const ko: 'a' | 'b' | null =
    mode !== 'bout' ? null : isKnockdown(a?.pose ?? 'idle') ? 'a' : isKnockdown(b?.pose ?? 'idle') ? 'b' : null;

  return (
    <div className={`ring3d ring3d--${mode} ${className}`.trim()}>
      <Canvas
        dpr={[1, 1.5]}
        // Never switched while mounted: R3F zeroes the clock when it changes, and
        // everyone in the ring is timed off that clock. A hidden tab draws
        // nothing anyway.
        frameloop={reduced ? 'demand' : 'always'}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        camera={cameraOptions}
      >
        <SteadyClock />
        <CameraAim mode={mode} impact={impact} stage={stage} ko={ko} call={call} reduced={reduced} still={shot} />
        {mode === 'bout' && !reduced && <TimeWarp impact={impact} />}
        <Scene
          mode={mode}
          a={a}
          b={b}
          parade={parade}
          call={call}
          stage={stage}
          impact={impact}
          hype={hype}
          onHit={onHit}
          fans={fans}
          walker={walker}
          walkSeconds={walkSeconds}
          walkOffset={walkOffset}
          lockerYaw={lockerYaw}
          framed={mode === 'parade' && Boolean(shot)}
        />
      </Canvas>
    </div>
  );
}
