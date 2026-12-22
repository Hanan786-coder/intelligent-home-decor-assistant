import * as THREE from 'three';
import { getFinish } from '@decor/scene';

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** One shared PBR material per finish id (wood, fabric, paint, stone). */
export function finishMaterial(id: string): THREE.MeshStandardMaterial {
  let m = cache.get(id);
  if (!m) {
    const f = getFinish(id);
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(f.color),
      roughness: f.roughness,
      metalness: 0,
    });
    // Data textures work without a DOM, asset downloads or image loaders on Expo GL.
    if (f.kind !== 'paint') {
      const size = 128;
      const pixels = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = 2 * Math.PI * x / size, v = 2 * Math.PI * y / size;
        const grain = Math.sin(14*v + 1.8*Math.sin(u) + Math.sin(3*u + 2*v));
        const vein = Math.abs(Math.sin(3*u + 2*v + Math.sin(4*v + Math.sin(3*u))));
        const noise = Math.sin(371*x + 781*y) * 5217;
        const value = f.kind === 'wood' || id === 'floor-wood' ? 225 + grain*17 + 8*Math.sin(43*v + grain)
          : f.kind === 'fabric' ? 224 + 15*Math.cos(32*u)*Math.cos(32*v)
          : id === 'floor-terrazzo' ? (noise % 1 > 0.85 ? 152 : 244) : 246 - 82*Math.exp(-vein*19);
        const offset = 4*(x + size*y);
        pixels.fill(Math.min(255, value + 6*(noise % 1)), offset, offset + 3);
        pixels[offset+3] = 255;
      }
      const map = new THREE.DataTexture(pixels, size, size);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.magFilter = THREE.LinearFilter;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.generateMipmaps = true;
      if (id.startsWith('floor-')) map.repeat.set(3, 3);
      map.needsUpdate = true;
      m.map = map;
    }
    m.name = id;
    cache.set(id, m);
  }
  return m;
}

const fixed = {
  white: () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#f4f1ea'), roughness: 0.95 }),
  screen: () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#0d0f12'), roughness: 0.15, metalness: 0.2 }),
  metal: () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#b8b4ac'), roughness: 0.35, metalness: 0.8 }),
  shadowLine: () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#1c1a18'), roughness: 0.8 }),
  glass: () =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#bfd8e6'),
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  doorLeaf: () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#8a5a36'), roughness: 0.6 }),
};

const fixedCache = new Map<keyof typeof fixed, THREE.MeshStandardMaterial>();

export function fixedMaterial(name: keyof typeof fixed): THREE.MeshStandardMaterial {
  let m = fixedCache.get(name);
  if (!m) {
    m = fixed[name]();
    fixedCache.set(name, m);
  }
  return m;
}
