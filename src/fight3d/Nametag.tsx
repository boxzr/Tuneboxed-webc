import { useEffect, useMemo } from 'react';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { CANVAS_FONT, useCanvasFonts } from './canvasFont';

function paint(name: string, accent: string, plate: boolean) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(8, 6, 14, 0.88)';
  g.beginPath();
  const r = 8;
  g.moveTo(24 + r, 22);
  g.arcTo(488, 22, 488, 106, r);
  g.arcTo(488, 106, 24, 106, r);
  g.arcTo(24, 106, 24, 22, r);
  g.arcTo(24, 22, 488, 22, r);
  g.closePath();
  if (plate) g.fill();
  g.fillStyle = accent;
  g.font = `700 54px ${CANVAS_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const label = name.length > 16 ? `${name.slice(0, 15)}…` : name;
  g.fillText(label, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Billboarded name over a fighter or a fan in the stands. */
export default function Nametag({
  name,
  accent = '#f1eee8',
  y = 1.9,
  width = 1.05,
  plate = true,
}: {
  name: string;
  accent?: string;
  y?: number;
  width?: number;
  /** The dark card behind the name. Only needed over a busy arena. */
  plate?: boolean;
}) {
  const fonts = useCanvasFonts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => paint(name, accent, plate), [name, accent, plate, fonts]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <Billboard position={[0, y, 0.32]} follow>
      <mesh>
        <planeGeometry args={[width, width * 0.25]} />
        <meshBasicMaterial map={tex} transparent depthTest={false} />
      </mesh>
    </Billboard>
  );
}
