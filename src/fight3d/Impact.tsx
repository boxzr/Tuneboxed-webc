import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { setTimeScale, type Stage } from './fighterBody';
import type { MotionPunch } from './motion';

export interface Incoming {
  /** Seconds after the exchange starts. */
  at: number;
  kind: MotionPunch;
  /** 0.4 a jab, 1 a launcher, 1.4 the knockout. */
  level: number;
  /** One of many in a fast string, so it barely stops the clock. */
  quick?: boolean;
  /** Who it lands on. */
  on: 'a' | 'b';
}

/**
 * Everything that happens because a glove arrived: the freeze, the shake, the
 * burst. Written by `Contacts` on the frame it happens and read by the camera
 * and the burst on that same frame, so nothing waits for a React render.
 */
export interface Impact {
  key: number;
  level: number;
  kind: MotionPunch;
  on: 'a' | 'b';
  x: number;
  y: number;
  /** Real seconds of freeze left, then of slow motion. */
  hold: number;
  slow: number;
}

export type ImpactRef = MutableRefObject<Impact>;

export function newImpact(): Impact {
  return { key: 0, level: 0, kind: 'jab', on: 'a', x: 0, y: 1.2, hold: 0, slow: 0 };
}

/** Real seconds of slow motion as the loser leaves the canvas. */
const KO_SLOW_S = 1.5;

/**
 * Watches the ring's clock for gloves arriving. It counts on the same clock
 * the boxers move on: wall-clock timers drifted a little further off each
 * time a hit froze the fight.
 */
export function Contacts({
  beat,
  incoming,
  stage,
  impact,
  onHit,
}: {
  /** Changes whenever a new exchange starts. */
  beat: string;
  incoming: Incoming[];
  stage: Stage;
  impact: ImpactRef;
  onHit: (level: number, kind: MotionPunch) => void;
}) {
  const start = useRef(-1);
  const seen = useRef('');
  const next = useRef(0);
  useFrame(({ clock }) => {
    if (seen.current !== beat) {
      seen.current = beat;
      start.current = clock.elapsedTime;
      // No knockout blow for someone who is already down.
      const ko = incoming[0]?.level >= 1.3;
      next.current = ko && stage[incoming[0].on].down ? incoming.length : 0;
    }
    while (next.current < incoming.length && clock.elapsedTime - start.current >= incoming[next.current].at) {
      const hit = incoming[next.current++];
      const head = stage[hit.on].head;
      const i = impact.current;
      i.key++;
      i.level = hit.level;
      i.kind = hit.kind;
      i.on = hit.on;
      i.x = head.x + (hit.on === 'a' ? 0.15 : -0.15);
      i.y = head.y - (hit.kind === 'body' ? 0.4 : hit.kind === 'uppercut' ? 0.13 : 0);
      i.hold = hit.level >= 1.3 ? 0.2 : hit.level >= 0.9 ? 0.13 : hit.quick ? 0.03 : 0.055 + hit.level * 0.03;
      i.slow = hit.level >= 1.3 ? KO_SLOW_S : 0;
      onHit(hit.level, hit.kind);
    }
  }, -2);
  return null;
}

/**
 * Hit-stop and the knockout slow motion. Everything in the ring animates off
 * the shared clock, so slowing that clock slows the whole fight at once.
 */
export function TimeWarp({ impact }: { impact: ImpactRef }) {
  const clock = useThree((s) => s.clock);
  useEffect(() => () => setTimeScale(clock, 1), [clock]);
  useFrame((_, dt) => {
    const step = Math.min(0.05, Math.max(0, dt || 0));
    const i = impact.current;
    let scale = 1;
    if (i.hold > 0) {
      i.hold -= step;
      scale = 0.04;
    } else if (i.slow > 0) {
      i.slow = Math.max(0, i.slow - step);
      const p = 1 - i.slow / KO_SLOW_S;
      scale = 0.24 + 0.76 * p * p;
    }
    setTimeScale(clock, scale);
    if (scale < 1) clock.elapsedTime -= step * (1 - scale);
  }, -1);
  return null;
}

/** A comic impact star: white core, one colour, ink edge. */
function starTexture(points: number, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.translate(128, 128);
  const burst = (r: number, inner: number) => {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const jag = 0.78 + 0.22 * Math.abs(Math.sin(i * 2.4 + seed));
      const rad = i % 2 ? r * inner : r * jag;
      const a = (i / (points * 2)) * Math.PI * 2;
      g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
  };
  burst(124, 0.5);
  g.fillStyle = '#0b090f';
  g.fill();
  burst(112, 0.5);
  g.fillStyle = '#ffffff';
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const DROPS = 12;

/** The star where the glove landed, and the sweat that comes off it. */
export function ImpactBurst({ impact }: { impact: ImpactRef }) {
  const star = useRef<THREE.Mesh>(null);
  const drops = useRef<THREE.InstancedMesh>(null);
  const age = useRef(9);
  const seen = useRef(0);
  const tex = useMemo(() => starTexture(9, 1.3), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const flights = useMemo(
    () => Array.from({ length: DROPS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0 })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ camera }, dt) => {
    const i = impact.current;
    const step = Math.min(0.05, dt || 0.016);
    if (i.key !== seen.current) {
      seen.current = i.key;
      age.current = 0;
      const away = i.on === 'a' ? -1 : 1;
      const up = i.kind === 'uppercut' ? 2.6 : 0.9;
      flights.forEach((f, n) => {
        // Golden-angle spread: even, and the same every time.
        const a = n * 2.4;
        f.p.set(i.x, i.y, 0.1);
        f.v.set(
          away * (1.1 + ((n * 37) % 10) / 8) + Math.cos(a) * 0.5,
          up + Math.sin(a) * 1.1,
          Math.sin(a * 1.7) * 0.8
        );
        f.r = (0.011 + ((n * 13) % 7) * 0.0022) * (0.7 + i.level * 0.5);
      });
    }
    age.current += step;
    const life = 0.16 + i.level * 0.1;
    const p = Math.min(1, age.current / life);
    if (star.current) {
      star.current.visible = p < 1;
      star.current.position.set(i.x, i.y, 0.24);
      star.current.quaternion.copy(camera.quaternion);
      star.current.rotateZ(i.key * 1.1);
      // Full size on its first frame, then it only shrinks.
      star.current.scale.setScalar((0.2 + i.level * 0.3) * (1 - p * p * 0.85));
    }
    if (drops.current) {
      const alive = age.current < 0.8;
      drops.current.visible = alive;
      if (alive) {
        const slow = i.hold > 0 ? 0.1 : i.slow > 0 ? 0.35 : 1;
        flights.forEach((f, n) => {
          f.v.y -= 9 * step * slow;
          f.p.addScaledVector(f.v, step * slow);
          dummy.position.copy(f.p);
          dummy.scale.setScalar(f.p.y < 0.02 ? 0 : f.r * (1 - age.current * 0.8));
          dummy.updateMatrix();
          drops.current!.setMatrixAt(n, dummy.matrix);
        });
        drops.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <mesh ref={star} visible={false} renderOrder={5}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} />
      </mesh>
      <instancedMesh ref={drops} args={[undefined, undefined, DROPS]} visible={false} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
    </>
  );
}
