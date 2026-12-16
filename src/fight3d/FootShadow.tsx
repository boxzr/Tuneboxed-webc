import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Stage } from './fighterBody';

const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const paint = new THREE.MeshBasicMaterial({
  color: '#1a0f0a',
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  toneMapped: false,
});

/** A flat pool of shade under somebody standing still. */
export function FootShadow() {
  return <mesh geometry={disc} material={paint} position={[0, 0.006, 0.02]} scale={[0.34, 1, 0.15]} userData={{ noLine: true }} />;
}

/** The same, following a boxer in a bout: it stretches from boots to head when they are flat out. */
export function StageShadow({ stage, side }: { stage: Stage; side: 'a' | 'b' }) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = stage[side];
    if (!mesh.current) return;
    const reach = m.down ? Math.abs(m.head.x - m.x) / 2 : 0;
    const high = 1 - Math.min(0.45, Math.max(0, m.y) * 0.4);
    mesh.current.position.set(m.down ? (m.x + m.head.x) / 2 : m.x, 0.006, 0.02);
    mesh.current.scale.set((0.34 + reach) * high, 1, 0.16 * high);
  });
  return <mesh ref={mesh} geometry={disc} material={paint} />;
}
