import * as THREE from 'three';

/**
 * Footprint zone drawn under a piece: a hand-written GLSL shader.
 * - a soft glowing border so the exact footprint edge is clear,
 * - a light fill,
 * - moving diagonal stripes when the piece has an error (colour is not the
 *   only signal, for colour-blind users; the app also shows text).
 */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec2 uSize;     // footprint size in metres
  uniform float uTime;
  uniform float uStripes; // 1.0 = draw warning stripes
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Distance to the nearest edge, in metres.
    vec2 p = vUv * uSize;
    float edge = min(min(p.x, uSize.x - p.x), min(p.y, uSize.y - p.y));
    float border = 1.0 - smoothstep(0.015, 0.045, edge);
    float fill = 0.22;

    float stripes = 0.0;
    if (uStripes > 0.5) {
      float s = fract((p.x + p.y) * 6.0 - uTime * 0.8);
      stripes = step(0.5, s) * 0.35;
    }

    float a = max(border, fill + stripes) * uOpacity;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

export function createZoneMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color('#2e9e5b') },
      uSize: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uStripes: { value: 0 },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export const ZONE_COLORS = {
  ok: new THREE.Color('#2e9e5b'),
  warning: new THREE.Color('#e0a100'),
  error: new THREE.Color('#d6362b'),
  suggestion: new THREE.Color('#2f6fd6'),
};

const planeGeo = new THREE.PlaneGeometry(1, 1);
planeGeo.rotateX(-Math.PI / 2);
// After the rotation the plane's UV v-axis runs along -Z; that's fine for a symmetric pattern.

export function createZone(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(planeGeo, createZoneMaterial());
  m.renderOrder = 2;
  return m;
}

export function setZone(
  zone: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>,
  x: number,
  z: number,
  rotation: number,
  width: number,
  depth: number,
  color: THREE.Color,
  stripes: boolean,
  opacity = 1,
) {
  zone.position.set(x, 0.012, z);
  zone.rotation.set(0, rotation, 0);
  zone.scale.set(width + 0.04, 1, depth + 0.04);
  const u = zone.material.uniforms;
  (u.uColor.value as THREE.Color).copy(color);
  (u.uSize.value as THREE.Vector2).set(width + 0.04, depth + 0.04);
  u.uStripes.value = stripes ? 1 : 0;
  u.uOpacity.value = opacity;
}

/** Measurement lines (piece to wall) with small end ticks. */
export function buildMeasureLines(segments: { from: { x: number; z: number }; to: { x: number; z: number } }[]): THREE.LineSegments {
  const pts: THREE.Vector3[] = [];
  const y = 0.03;
  for (const s of segments) {
    const a = new THREE.Vector3(s.from.x, y, s.from.z);
    const b = new THREE.Vector3(s.to.x, y, s.to.z);
    pts.push(a, b);
    const dir = b.clone().sub(a).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.06);
    pts.push(a.clone().add(perp), a.clone().sub(perp), b.clone().add(perp), b.clone().sub(perp));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x1f4fa8, depthTest: false }));
  line.renderOrder = 3;
  return line;
}
