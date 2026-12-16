import * as THREE from 'three';

/** Light direction in view space: up and to the left of whoever is watching. */
const LIGHT = 'normalize(vec3(-0.42, 0.72, 0.55))';

/**
 * Flat comic paint: one colour, one shadow colour, a hard edge between them.
 * It is lit by the reader's eye rather than by the arena, so a boxer is the
 * same blue on the walkout, in the ring and on the website.
 */
export function ink(color: string, opts?: { shine?: boolean; double?: boolean; shade?: number }): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    side: opts?.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  const dark = (opts?.shade ?? 0.62).toFixed(2);
  const shine = opts?.shine ? 'if (lit > 0.955) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.55);' : '';
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCel;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCel = normalMatrix * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCel;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 n = normalize(vCel) * (gl_FrontFacing ? 1.0 : -1.0);
          float lit = dot(n, ${LIGHT});
          if (lit < 0.1) diffuseColor.rgb *= vec3(${dark}) * vec3(0.94, 0.9, 1.06);
          ${shine}
        }`
      );
  };
  mat.customProgramCacheKey = () => `tb-ink-${dark}-${opts?.shine ? 1 : 0}`;
  return mat;
}

const outline = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  toneMapped: false,
  vertexShader: `
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      // Grows a little with distance, so the line holds up in a wide shot.
      mv.xyz += normalize(normalMatrix * normal) * (0.0065 + 0.0011 * -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(0.045, 0.035, 0.06, 1.0); }',
});

/** Draw the ink line round every solid part under `root`. Returns the undo. */
export function inkLines(root: THREE.Object3D): () => void {
  const added: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !m.userData.noLine && m.material !== outline) added.push(m);
  });
  const lines = added.map((m) => {
    const line = new THREE.Mesh(m.geometry, outline);
    line.raycast = () => {};
    m.add(line);
    return line;
  });
  return () => lines.forEach((l) => l.removeFromParent());
}
