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
