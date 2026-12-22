import * as THREE from 'three';
import type { CatalogEntry } from '@decor/scene';
import { finishMaterial, fixedMaterial } from './materials';

/**
 * Procedural, low-poly furniture built from boxes and cylinders at the
 * catalogue's exact size. Origin is the centre of the footprint on the
 * floor; the front faces +Z. These stand in for real GLB models, which can
 * replace them one category at a time.
 */

type Mat = THREE.Material;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);

function box(g: THREE.Group, mat: Mat, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  // y is the bottom of the box, which is easier to reason about for furniture.
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/** A cylinder lying along X (bolsters) or standing (legs). */
function cyl(g: THREE.Group, mat: Mat, radius: number, len: number, x: number, y: number, z: number, lying = false): THREE.Mesh {
  const m = new THREE.Mesh(cylGeo, mat);
  m.scale.set(radius * 2, len, radius * 2);
  if (lying) m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function legs(g: THREE.Group, mat: Mat, w: number, d: number, h: number, inset = 0.05, size = 0.05) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, mat, size, h, size, sx * (w / 2 - inset), 0, sz * (d / 2 - inset));
    }
  }
}

function sofa(g: THREE.Group, e: CatalogEntry, wood: Mat, fabric: Mat, seats: number) {
  const { width: W, depth: D, height: H } = e;
  const carved = e.style === 'carved';
  const legH = 0.1;
  const seatTop = 0.44;
  const armW = carved ? 0.12 : 0.18;
  const backD = 0.2;
  legs(g, wood, W, D, legH, 0.06, 0.06);
  box(g, carved ? wood : fabric, W, seatTop - 0.12 - legH, D, 0, legH, 0);
  // Seat cushions
  const inner = W - 2 * armW;
  const cw = inner / seats;
  for (let i = 0; i < seats; i++) {
    box(g, fabric, cw - 0.015, 0.12, D - backD - 0.02, -inner / 2 + cw * (i + 0.5), seatTop - 0.12, backD / 2 + 0.01);
  }
  // Back
  box(g, fabric, inner, H - seatTop + 0.02, backD, 0, seatTop - 0.02, -D / 2 + backD / 2);
  if (carved) {
    // Carved wooden frame: top rail and side posts.
    box(g, wood, W, 0.1, 0.08, 0, H - 0.1, -D / 2 + 0.04);
    cyl(g, wood, 0.05, W - 0.1, 0, H - 0.02, -D / 2 + 0.04, true);
  }
  // Arms
  for (const s of [-1, 1]) {
    box(g, carved ? wood : fabric, armW, (carved ? 0.66 : 0.62) - legH, D, s * (W / 2 - armW / 2), legH, 0);
  }
}

function carvedChair(g: THREE.Group, e: CatalogEntry, wood: Mat, fabric: Mat) {
  const { width: W, depth: D, height: H } = e;
  legs(g, wood, W, D, 0.42, 0.05, 0.06);
  box(g, fabric, W - 0.04, 0.08, D - 0.04, 0, 0.42, 0);
  // Tall back with posts and an upholstered panel.
  for (const s of [-1, 1]) box(g, wood, 0.06, H - 0.42, 0.06, s * (W / 2 - 0.05), 0.42, -D / 2 + 0.05);
  box(g, fabric, W - 0.16, H - 0.62, 0.04, 0, 0.56, -D / 2 + 0.05);
  box(g, wood, W, 0.08, 0.08, 0, H - 0.08, -D / 2 + 0.05);
  cyl(g, wood, 0.045, W - 0.08, 0, H - 0.01, -D / 2 + 0.05, true);
  for (const s of [-1, 1]) box(g, wood, 0.06, 0.24, D - 0.1, s * (W / 2 - 0.05), 0.5, 0.02);
}

function diwan(g: THREE.Group, e: CatalogEntry, wood: Mat, fabric: Mat) {
  const { width: W, depth: D } = e;
  legs(g, wood, W, D, 0.12, 0.05, 0.07);
  box(g, wood, W, 0.18, D, 0, 0.12, 0);
  box(g, fabric, W - 0.04, 0.13, D - 0.04, 0, 0.3, 0);
  // Gol takiya (round bolsters) at both ends.
  for (const s of [-1, 1]) cyl(g, fabric, 0.11, D - 0.12, s * (W / 2 - 0.15), 0.54, 0, false).rotation.set(Math.PI / 2, 0, 0);
}

function bed(g: THREE.Group, e: CatalogEntry, wood: Mat, fabric: Mat) {
  const { width: W, depth: D, height: H } = e;
  const headD = 0.08;
  legs(g, wood, W, D, 0.1, 0.06, 0.07);
  box(g, wood, W, 0.25, D - headD, 0, 0.1, headD / 2);
  box(g, fabric, W - 0.08, 0.2, D - headD - 0.08, 0, 0.35, headD / 2);
  box(g, wood, W, H, headD, 0, 0, -D / 2 + headD / 2);
  box(g, wood, W - 0.2, 0.06, headD + 0.04, 0, H - 0.15, -D / 2 + headD / 2);
  const pillows = W > 1.4 ? 2 : 1;
  const pw = (W - 0.2) / pillows;
  for (let i = 0; i < pillows; i++) {
    box(g, fixedMaterial('white'), pw - 0.06, 0.12, 0.4, -(W - 0.2) / 2 + pw * (i + 0.5), 0.55, -D / 2 + headD + 0.3);
  }
}

function wardrobe(g: THREE.Group, e: CatalogEntry, wood: Mat) {
  const { width: W, depth: D, height: H } = e;
  box(g, wood, W, H - 0.05, D, 0, 0.05, 0);
  box(g, fixedMaterial('shadowLine'), W - 0.02, 0.05, D - 0.04, 0, 0, 0);
  const doors = Math.max(2, Math.round(W / 0.6));
  const dw = W / doors;
  for (let i = 1; i < doors; i++) box(g, fixedMaterial('shadowLine'), 0.008, H - 0.12, 0.005, -W / 2 + dw * i, 0.1, D / 2);
  for (let i = 0; i < doors; i++) {
    const x = -W / 2 + dw * (i + 0.5) + (i % 2 === 0 ? dw / 2 - 0.06 : -dw / 2 + 0.06);
    box(g, fixedMaterial('metal'), 0.02, 0.25, 0.03, x, H * 0.45, D / 2 + 0.015);
  }
}

function table(g: THREE.Group, w: number, d: number, h: number, wood: Mat, shelf: boolean) {
  box(g, wood, w, 0.04, d, 0, h - 0.04, 0);
  legs(g, wood, w, d, h - 0.04, 0.06, 0.05);
  if (shelf) box(g, wood, w - 0.12, 0.02, d - 0.12, 0, 0.12, 0);
}

function diningChair(g: THREE.Group, wood: Mat, fabric: Mat, x: number, z: number, rotY: number) {
  const c = new THREE.Group();
  legs(c, wood, 0.45, 0.45, 0.45, 0.04, 0.04);
  box(c, fabric, 0.45, 0.06, 0.45, 0, 0.45, 0);
  box(c, wood, 0.45, 0.48, 0.05, 0, 0.47, -0.2);
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  g.add(c);
}

function dining(g: THREE.Group, e: CatalogEntry, wood: Mat, fabric: Mat) {
  const tw = e.width - 0.8;
  const td = e.depth - 1.0;
  table(g, tw, td, 0.76, wood, false);
  const zOff = td / 2 + 0.12;
  for (const x of [-tw / 4, tw / 4]) {
    diningChair(g, wood, fabric, x, zOff, Math.PI);
    diningChair(g, wood, fabric, x, -zOff, 0);
  }
  diningChair(g, wood, fabric, tw / 2 + 0.12, 0, -Math.PI / 2);
  diningChair(g, wood, fabric, -tw / 2 - 0.12, 0, Math.PI / 2);
}

function tvUnit(g: THREE.Group, e: CatalogEntry, wood: Mat) {
  const { width: W, depth: D, height: H } = e;
  box(g, wood, W, H - 0.08, D, 0, 0.08, 0);
  box(g, fixedMaterial('shadowLine'), W - 0.04, 0.08, D - 0.04, 0, 0, 0);
  for (const s of [-1, 0, 1]) box(g, fixedMaterial('shadowLine'), W / 3 - 0.06, 0.006, 0.004, (s * W) / 3, H * 0.55, D / 2);
  // A 55" TV on top, so the unit reads as a TV unit.
  const tvW = Math.min(1.23, W - 0.2);
  box(g, fixedMaterial('metal'), 0.3, 0.02, 0.18, 0, H, 0);
  box(g, fixedMaterial('screen'), tvW, 0.71, 0.04, 0, H + 0.05, 0);
}

function sideTable(g: THREE.Group, e: CatalogEntry, wood: Mat) {
  table(g, e.width, e.depth, e.height, wood, false);
  box(g, wood, e.width - 0.08, 0.12, e.depth - 0.06, 0, e.height - 0.17, 0);
  box(g, fixedMaterial('metal'), 0.1, 0.015, 0.015, 0, e.height - 0.11, e.depth / 2 - 0.02);
}

function rug(g: THREE.Group, e: CatalogEntry, fabric: Mat) {
  const m = box(g, fabric, e.width, 0.008, e.depth, 0, 0.001, 0);
  m.castShadow = false;
  const border = box(g, fixedMaterial('white'), e.width - 0.3, 0.009, e.depth - 0.3, 0, 0.001, 0);
  border.castShadow = false;
  const inner = box(g, fabric, e.width - 0.4, 0.01, e.depth - 0.4, 0, 0.001, 0);
  inner.castShadow = false;
}

const mirror = new THREE.MeshStandardMaterial({ color: 0xc5dbe3, roughness: 0.15 });
const shade = new THREE.MeshStandardMaterial({ color: 0xffedc9, emissive: 0x654522 });

function vanity(g: THREE.Group, e: CatalogEntry, wood: Mat) {
  const { width: w, depth: d, height: h } = e;
  const back = -d / 2 + 0.03;
  if (e.id === 'vanity-round') {
    sideTable(g, { ...e, height: 0.76 }, wood);
    const radius = (h - 0.76) / 2;
    cyl(g, wood, radius, 0.05, 0, h - radius, back).rotation.x = Math.PI / 2;
    cyl(g, mirror, radius - 0.035, 0.01, 0, h - radius, back + 0.03).rotation.x = Math.PI / 2;
    return;
  }
  box(g, wood, w, 0.05, d, 0, 0.71, 0);
  for (const x of [-w / 2 + 0.21, w / 2 - 0.21]) {
    box(g, wood, 0.38, 0.71, d - 0.08, x, 0, 0);
    for (const y of [0.02, 0.25, 0.48]) {
      box(g, wood, 0.37, 0.215, 0.02, x, y, d / 2 - 0.03);
      box(g, fixedMaterial('metal'), 0.12, 0.018, 0.02, x, y + 0.1, d / 2 - 0.01);
    }
  }
  box(g, wood, w - 0.1, h - 0.76, 0.05, 0, 0.76, back);
  box(g, mirror, w - 0.18, h - 0.84, 0.01, 0, 0.8, back + 0.03);
}

function lamp(g: THREE.Group, e: CatalogEntry, wood: Mat) {
  const { width: w, height: h } = e;
  if (e.id === 'lamp-drum') {
    cyl(g, wood, 0.18, 0.05, 0, 0.025, 0);
    cyl(g, wood, 0.025, h - 0.35, 0, (h - 0.25) / 2, 0);
    cyl(g, shade, w / 2, 0.3, 0, h - 0.15, 0);
    return;
  }
  box(g, shade, w - 0.04, h - 0.12, w - 0.04, 0, 0.08, 0);
  for (const y of [0, h - 0.04]) box(g, wood, w, 0.04, w, 0, y, 0);
  const edge = w / 2 - 0.015;
  for (const x of [-edge, edge]) {
    for (const z of [-edge, edge]) box(g, wood, 0.03, h, 0.03, x, 0, z);
  }
}

export function buildFurniture(entry: CatalogEntry, finishId: string, fabricId?: string): THREE.Group {
  const g = new THREE.Group();
  const wood = finishMaterial(finishId);
  const fabric = finishMaterial(fabricId ?? entry.defaultFabric ?? finishId);
  switch (entry.category) {
    case 'lamp':
      lamp(g, entry, wood);
      break;
    case 'vanity':
      vanity(g, entry, wood);
      break;
    case 'sofa':
      sofa(g, entry, wood, fabric, entry.width > 1.8 ? 3 : 2);
      break;
    case 'chair':
      if (entry.style === 'carved') carvedChair(g, entry, wood, fabric);
      else sofa(g, entry, wood, fabric, 1);
      break;
    case 'diwan':
      diwan(g, entry, wood, fabric);
      break;
    case 'bed':
      bed(g, entry, wood, fabric);
      break;
    case 'wardrobe':
      wardrobe(g, entry, wood);
      break;
    case 'dining':
      dining(g, entry, wood, fabric);
      break;
    case 'tv-unit':
      tvUnit(g, entry, wood);
      break;
    case 'table':
      table(g, entry.width, entry.depth, entry.height, wood, true);
      break;
    case 'side-table':
      sideTable(g, entry, wood);
      break;
    case 'rug':
      rug(g, entry, finishMaterial(finishId));
      break;
  }
  if (entry.profile) detail(g, entry, wood, fabric);
  return g;
}

/** Distinct rails, inset panels and turned ornament for the three collections. */
function detail(g: THREE.Group, e: CatalogEntry, wood: Mat, cloth: Mat) {
  const { width: w, height: h, depth: d, category: kind, profile } = e;
  const brass = fixedMaterial('metal');
  const count = profile === 'panel' ? 2 : profile === 'arch' ? 5 : 8;
  const span = w * 0.76;
  for (let i = 0; i < count; i++) {
    const x = span * ((i + 0.5) / count - 0.5);
    const rise = profile === 'arch' ? 0.1 * Math.cos(x * Math.PI / span) : 0;
    const width = span / count * (profile === 'panel' ? 0.95 : 0.46);
    if (kind === 'rug') {
      box(g, fixedMaterial('white'), width, 0.001, d * 0.32, x, 0.011, 0).rotation.y = profile === 'arch' ? 0.38 : 0;
    } else if (kind === 'wardrobe' || kind === 'tv-unit') {
      box(g, profile === 'panel' ? wood : brass, width, h * 0.28 + rise, 0.012, x, h * 0.62, d/2);
    } else if (kind === 'bed' || kind === 'diwan' || kind === 'sofa' || kind === 'chair') {
      const back = kind === 'bed' ? 0.08 : kind === 'diwan' ? 0.02 : e.style === 'carved' && kind === 'chair' ? 0.07 : 0.2;
      const bottom = kind === 'bed' ? 0.7 : kind === 'diwan' ? 0.43 : 0.55;
      box(g, profile === 'panel' ? cloth : wood, width, h - bottom - 0.13 + rise, 0.04, x, bottom, -d/2 + back);
    } else {
      const top = kind === 'dining' ? 0.76 : h;
      const edge = (kind === 'dining' ? d - 1 : d) / 2;
      for (const s of [-1, 1]) box(g, profile === 'arch' ? brass : wood, width * 0.68, 0.06 + rise, 0.025,
        x * (kind === 'dining' ? 0.7 : 1), top - 0.1 - rise, s * (edge - 0.025));
    }
  }
}
