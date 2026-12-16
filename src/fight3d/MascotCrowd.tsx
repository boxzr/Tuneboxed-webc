import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface Seat {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Muted note paints. A crowd reads as a mass, not as confetti. */
const BODY = ['#a8673a', '#3f6c9c', '#b9ad98', '#8c5a52', '#6d7f73', '#7b6a5c', '#5a5f78'];
/** Mostly dark street clothes, with a few people wearing a corner's colors. */
const SHIRT = ['#1b1a22', '#26232e', '#2f2b36', '#3a3440', '#24282f', '#3b2f2a', '#4a4550', '#2b3340'];
const TEAM = ['#2a5aa8', '#b45a1c'];

function hash(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Card size in metres, and pixels per metre on the sheet. */
const CARD_W = 1;
const CARD_H = 1.5;
const PX = 128;

/**
 * Two fans drawn once, sitting and cheering. Red is where the body paint goes,
 * green the shirt, blue stays white (eyes), black is ink.
 */
function fanSheet() {
  const c = document.createElement('canvas');
  c.width = CARD_W * PX * 2;
  c.height = CARD_H * PX;
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  const shape = (fill: string, path: () => void) => {
    g.beginPath();
    path();
    g.lineWidth = 7;
    g.strokeStyle = '#000';
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  const limb = (pts: [number, number][], w: number) => {
    for (const [width, color] of [[w + 7, '#000'], [w, '#f00']] as const) {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    }
  };
  for (const up of [false, true]) {
    g.save();
    g.translate((up ? 1.5 : 0.5) * CARD_W * PX, CARD_H * PX);
    g.scale(1, -1);
    if (!up) limb([[-24, 78], [-34, 56], [-10, 50]], 9);
    if (!up) limb([[24, 78], [34, 56], [10, 50]], 9);
    shape('#0f0', () => g.roundRect(-24, 6, 48, 82, 12));
    if (up) limb([[-22, 80], [-46, 104], [-40, 146]], 9);
    if (up) limb([[22, 80], [46, 104], [42, 150]], 9);
    limb([[10, 122], [14, 168], [34, 154]], 8);
    shape('#f00', () => g.arc(0, 112, 27, 0, Math.PI * 2));
    for (const x of [-9, 9]) {
      g.fillStyle = '#00f';
      g.beginPath();
      g.ellipse(x, 115, 6, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#000';
      g.beginPath();
      g.arc(x, 114, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#000';
    g.beginPath();
    if (up) g.ellipse(0, 99, 7, 6, 0, 0, Math.PI * 2);
    else g.rect(-6, 98, 12, 3);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

let sheet: THREE.Texture | null = null;

const VERT = `
  attribute vec3 seat;
  attribute vec4 mood; // phase, tempo, eagerness, size
  attribute vec3 skin;
  attribute vec3 cloth;
  uniform float time;
  uniform float hype;
  varying vec2 vUv;
  varying vec3 vSkin;
  varying vec3 vCloth;
  #include <fog_pars_vertex>
  void main() {
    float up = step(mood.z, 0.08 + hype * 0.4);
    float bob = sin(time * mood.y + mood.x);
    float lift = mix(bob * 0.006, max(0.0, bob) * 0.09, up);
    // Turned to the camera about the vertical, so a card never shows its edge.
    vec4 at = modelMatrix * vec4(seat, 1.0);
    vec2 to = normalize(cameraPosition.xz - at.xz);
    vec2 local = position.xy * mood.w;
    at.xyz += vec3(to.y, 0.0, -to.x) * local.x + vec3(0.0, local.y + lift, 0.0);
    vec4 mvPosition = viewMatrix * at;
    gl_Position = projectionMatrix * mvPosition;
    vUv = vec2((uv.x + up) * 0.5, uv.y);
    vSkin = skin;
    vCloth = cloth;
    #include <fog_vertex>
  }`;

const FRAG = `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec3 vSkin;
  varying vec3 vCloth;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec4 m = texture2D(map, vUv);
    if (m.a < 0.5) discard;
    vec3 c = vSkin * m.r + vCloth * m.g + vec3(0.02) * m.b;
    // The house is one cool, dark mass; only a trace of each fan's own colour
    // is left, so the two fighters are the only bright things in the picture.
    float l = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(l * vec3(0.72, 0.7, 1.0), c, 0.28) * 0.55 + vec3(0.0035, 0.003, 0.006);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

const _m = new THREE.Color();

/**
 * Stands full of TuneBoxed note fans: one flat card each, one draw call for the
 * whole house, and all the bouncing done on the graphics card. They used to be
 * fifteen round parts apiece, two million triangles that a laptop spent its
 * frame on instead of the punch. `hype` (0..1+) gets more of them on their feet.
 */
export default function MascotCrowd({
  seats,
  hype = 0,
  dim = 1,
}: {
  seats: Seat[];
  hype?: number;
  /** Multiplies every fan's paint, so the house can sit back in the dark behind a lit ring. */
  dim?: number;
}) {
  const hypeRef = useRef(hype);
  hypeRef.current = hype;

  const geo = useMemo(() => {
    const card = new THREE.PlaneGeometry(CARD_W, CARD_H);
    card.translate(0, CARD_H / 2, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = card.index;
    g.setAttribute('position', card.attributes.position);
    g.setAttribute('uv', card.attributes.uv);
    const n = seats.length;
    const seat = new Float32Array(n * 3);
    const mood = new Float32Array(n * 4);
    const skin = new Float32Array(n * 3);
    const cloth = new Float32Array(n * 3);
    const top = Math.max(0.5, ...seats.map((s) => s.y));
    seats.forEach((s, i) => {
      const shade = (0.95 - (s.y / top) * 0.45 - hash(i + 13) * 0.12) * dim;
      const team = hash(i + 5) < 0.12;
      seat.set([s.x, s.y, s.z], i * 3);
      mood.set([hash(i) * Math.PI * 2, 3.4 + hash(i + 3) * 1.6, hash(i + 11), 0.86 + hash(i + 7) * 0.16], i * 4);
      _m.set(BODY[Math.floor(hash(i + 1) * BODY.length)]).multiplyScalar(shade).toArray(skin, i * 3);
      const wear = team ? TEAM : SHIRT;
      _m.set(wear[Math.floor(hash(i + 9) * wear.length)]).multiplyScalar(shade).toArray(cloth, i * 3);
    });
    g.setAttribute('seat', new THREE.InstancedBufferAttribute(seat, 3));
    g.setAttribute('mood', new THREE.InstancedBufferAttribute(mood, 4));
    g.setAttribute('skin', new THREE.InstancedBufferAttribute(skin, 3));
    g.setAttribute('cloth', new THREE.InstancedBufferAttribute(cloth, 3));
    g.instanceCount = n;
    return g;
  }, [seats, dim]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        uniforms: {
          ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
          map: { value: (sheet ??= fanSheet()) },
          time: { value: 0 },
          hype: { value: 0 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
      }),
    []
  );

  useLayoutEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => () => mat.dispose(), [mat]);

  useFrame(({ clock }, dt) => {
    const u = mat.uniforms;
    u.time.value = clock.elapsedTime;
    u.hype.value = THREE.MathUtils.lerp(u.hype.value, hypeRef.current, 1 - Math.pow(0.05, dt || 0.016));
  });

  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/** Seats on tiered risers around a square, facing `look`. */
export function standSeats({
  inner,
  rows,
  rowDepth = 0.62,
  rise = 0.34,
  spacing = 0.4,
  sides = ['back', 'left', 'right'],
  look = [0, 0],
}: {
  inner: number;
  rows: number;
  rowDepth?: number;
  rise?: number;
  spacing?: number;
  sides?: ('back' | 'left' | 'right' | 'front')[];
  look?: [number, number];
}): Seat[] {
  const out: Seat[] = [];
  for (const side of sides) {
    for (let r = 0; r < rows; r++) {
      const d = inner + r * rowDepth;
      const half = d - 0.2;
      const n = Math.floor((half * 2) / spacing);
      for (let k = 0; k <= n; k++) {
        const u = -half + k * spacing + (r % 2 ? spacing / 2 : 0);
        if (u > half) continue;
        const jitter = (hash(out.length + 41) - 0.5) * 0.08;
        let x = 0;
        let z = 0;
        if (side === 'back') [x, z] = [u + jitter, -d];
        if (side === 'front') [x, z] = [u + jitter, d];
        if (side === 'left') [x, z] = [-d, u + jitter];
        if (side === 'right') [x, z] = [d, u + jitter];
        out.push({ x, y: r * rise + 0.12, z, yaw: Math.atan2(look[0] - x, look[1] - z) });
      }
    }
  }
  return out;
}

/** Risers under `standSeats`, so the fans are sitting on something. */
export function Risers({
  inner,
  rows,
  rowDepth = 0.62,
  rise = 0.34,
  sides = ['back', 'left', 'right'],
  accent = '#3b9eff',
  glow = 1.4,
}: {
  inner: number;
  rows: number;
  rowDepth?: number;
  rise?: number;
  sides?: ('back' | 'left' | 'right' | 'front')[];
  accent?: string;
  /** Emissive strength of the trim along the front of the stands. */
  glow?: number;
}) {
  const items: { pos: [number, number, number]; size: [number, number, number] }[] = [];
  for (const side of sides) {
    for (let r = 0; r < rows; r++) {
      const d = inner + r * rowDepth;
      const len = d * 2 + rowDepth;
      const h = r * rise + 0.12;
      const horizontal = side === 'back' || side === 'front';
      const sign = side === 'back' || side === 'left' ? -1 : 1;
      const center = sign * (d + rowDepth * 0.2);
      items.push({
        pos: horizontal ? [0, h / 2, center] : [center, h / 2, 0],
        size: horizontal ? [len, h, rowDepth] : [rowDepth, h, len],
      });
    }
  }
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} position={it.pos} receiveShadow>
          <boxGeometry args={it.size} />
          <meshStandardMaterial color={i % 2 ? '#14111c' : '#191422'} roughness={0.9} />
        </mesh>
      ))}
      {sides.map((side) => {
        const horizontal = side === 'back' || side === 'front';
        const sign = side === 'back' || side === 'left' ? -1 : 1;
        const at = sign * (inner - 0.42);
        return (
          <mesh key={side} position={horizontal ? [0, 0.42, at] : [at, 0.42, 0]}>
            <boxGeometry args={horizontal ? [inner * 2, 0.16, 0.06] : [0.06, 0.16, inner * 2]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}
