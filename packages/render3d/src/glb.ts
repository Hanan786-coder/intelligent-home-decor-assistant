import * as THREE from 'three';
import { centroid, findEntry, type Project } from '@decor/scene';
import { buildFurniture } from './furniture';

/**
 * Minimal glTF 2.0 binary (GLB) writer for the AR preview.
 *
 * three's GLTFExporter needs the browser's FileReader, which neither the
 * Next.js server nor React Native has. Our furniture is only boxes and
 * cylinders with plain PBR colours, so this writes them directly: one mesh,
 * one primitive per material, transforms baked into the vertices.
 *
 * Only the furniture is exported (not walls or floor), centred on the room
 * centre, in metres, +Y up, so Scene Viewer shows it at true scale in the
 * real room.
 */
export function furnitureToGLB(project: Project): Uint8Array<ArrayBuffer> {
  const root = new THREE.Group();
  const c = centroid(project.room.polygon);
  for (const it of project.items) {
    const entry = findEntry(it.catalogId);
    if (!entry) continue;
    const g = buildFurniture(entry, it.finish, it.fabric);
    g.position.set(it.x - c.x, 0, it.z - c.z);
    g.rotation.y = it.rotation;
    root.add(g);
  }
  root.updateMatrixWorld(true);
  return meshesToGLB(root);
}

interface Bucket {
  material: THREE.MeshStandardMaterial;
  positions: number[];
  normals: number[];
  indices: number[];
}

export function meshesToGLB(root: THREE.Object3D): Uint8Array<ArrayBuffer> {
  const buckets = new Map<string, Bucket>();
  const v = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    let b = buckets.get(mat.uuid);
    if (!b) {
      b = { material: mat, positions: [], normals: [], indices: [] };
      buckets.set(mat.uuid, b);
    }
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const base = b.positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      b.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
      b.normals.push(v.x, v.y, v.z);
    }
    const index = geo.getIndex();
    if (index) for (let i = 0; i < index.count; i++) b.indices.push(base + index.getX(i));
    else for (let i = 0; i < pos.count; i++) b.indices.push(base + i);
  });

  // Lay out the binary buffer: per bucket positions, normals, indices.
  const chunks: ArrayBuffer[] = [];
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const materials: object[] = [];
  const primitives: object[] = [];
  let offset = 0;
  const addView = (data: ArrayBuffer, target: number) => {
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength, target });
    chunks.push(data);
    offset += data.byteLength; // all our views are multiples of 4 bytes
    return bufferViews.length - 1;
  };

  for (const b of buckets.values()) {
    const vertexCount = b.positions.length / 3;
    if (!vertexCount) continue;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < b.positions.length; i++) {
      min[i % 3] = Math.min(min[i % 3], b.positions[i]);
      max[i % 3] = Math.max(max[i % 3], b.positions[i]);
    }
    const posView = addView(new Float32Array(b.positions).buffer, 34962);
    accessors.push({ bufferView: posView, componentType: 5126, count: vertexCount, type: 'VEC3', min, max });
    const posAcc = accessors.length - 1;
    const norView = addView(new Float32Array(b.normals).buffer, 34962);
    accessors.push({ bufferView: norView, componentType: 5126, count: vertexCount, type: 'VEC3' });
    const norAcc = accessors.length - 1;
    const idxView = addView(new Uint32Array(b.indices).buffer, 34963);
    accessors.push({ bufferView: idxView, componentType: 5125, count: b.indices.length, type: 'SCALAR' });
    const idxAcc = accessors.length - 1;

    const m = b.material;
    // three keeps colours in linear space, which is what glTF expects.
    materials.push({
      name: m.name || 'material',
      pbrMetallicRoughness: {
        baseColorFactor: [m.color.r, m.color.g, m.color.b, m.transparent ? m.opacity : 1],
        metallicFactor: m.metalness ?? 0,
        roughnessFactor: m.roughness ?? 1,
      },
      ...(m.transparent ? { alphaMode: 'BLEND' } : {}),
    });
    primitives.push({ attributes: { POSITION: posAcc, NORMAL: norAcc }, indices: idxAcc, material: materials.length - 1 });
  }

  const json = {
    asset: { version: '2.0', generator: 'Home Decor Assistant' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    // A mesh must have at least one primitive, so an empty design is an empty node.
    nodes: [primitives.length ? { name: 'design', mesh: 0 } : { name: 'design' }],
    ...(primitives.length ? { meshes: [{ name: 'furniture', primitives }] } : {}),
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadded = pad4(jsonBytes.length);
  const binPadded = pad4(offset);
  const total = 12 + 8 + jsonPadded + 8 + binPadded;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); // "glTF"
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonPadded, true);
  dv.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonBytes, 20);
  out.fill(0x20, 20 + jsonBytes.length, 20 + jsonPadded); // pad JSON with spaces
  let p = 20 + jsonPadded;
  dv.setUint32(p, binPadded, true);
  dv.setUint32(p + 4, 0x004e4942, true); // "BIN"
  p += 8;
  for (const c of chunks) {
    out.set(new Uint8Array(c), p);
    p += c.byteLength;
  }
  return out;
}

const pad4 = (n: number) => (n + 3) & ~3;
