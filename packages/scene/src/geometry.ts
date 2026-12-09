import type { CatalogEntry, Opening, PlacedItem, Room, Vec2 } from './types';

export const EPS = 1e-9;

export const v = (x: number, z: number): Vec2 => ({ x, z });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, z: a.z + b.z });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, z: a.z - b.z });
export const scale = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, z: a.z * s });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.z * b.z;
export const cross = (a: Vec2, b: Vec2): number => a.x * b.z - a.z * b.x;
export const length = (a: Vec2): number => Math.hypot(a.x, a.z);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Shoelace formula. Positive means the inside is on the left of each edge. */
export function signedArea(poly: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.z - b.x * a.z;
  }
  return s / 2;
}

export function area(poly: Vec2[]): number {
  return Math.abs(signedArea(poly));
}

export function ensureOrientation(poly: Vec2[]): Vec2[] {
  return signedArea(poly) < 0 ? [...poly].reverse() : poly;
}

export function centroid(poly: Vec2[]): Vec2 {
  let cx = 0;
  let cz = 0;
  for (const p of poly) {
    cx += p.x;
    cz += p.z;
  }
  return { x: cx / poly.length, z: cz / poly.length };
}

export interface Wall {
  index: number;
  a: Vec2;
  b: Vec2;
  length: number;
  /** Unit vector from a to b. */
  dir: Vec2;
  /** Unit vector pointing into the room. */
  inward: Vec2;
}

export function getWall(room: Room, index: number): Wall {
  const n = room.polygon.length;
  const a = room.polygon[index % n];
  const b = room.polygon[(index + 1) % n];
  const len = dist(a, b);
  const dir = len > EPS ? scale(sub(b, a), 1 / len) : v(1, 0);
  return { index, a, b, length: len, dir, inward: v(-dir.z, dir.x) };
}

export function getWalls(room: Room): Wall[] {
  return room.polygon.map((_, i) => getWall(room, i));
}

export function wallLengths(room: Room): number[] {
  return getWalls(room).map((w) => w.length);
}

/**
 * The rotation (around Y) that turns a piece so its front (+Z at rotation 0)
 * faces `dir`. Matches three.js: rotating (0, 1) by θ gives (sin θ, cos θ).
 */
export function rotationFacing(dir: Vec2): number {
  return Math.atan2(dir.x, dir.z);
}

/** Rotate a local offset by θ the same way three.js `rotation.y` does. */
export function rotate(p: Vec2, theta: number): Vec2 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return { x: p.x * c + p.z * s, z: -p.x * s + p.z * c };
}

export function normalizeAngle(theta: number): number {
  const t = theta % (Math.PI * 2);
  return t < -Math.PI ? t + Math.PI * 2 : t > Math.PI ? t - Math.PI * 2 : t;
}

export function angleDiff(a: number, b: number): number {
  return Math.abs(normalizeAngle(a - b));
}

/** Footprint corners of a placed piece: back-left, back-right, front-right, front-left. */
export function footprint(item: Pick<PlacedItem, 'x' | 'z' | 'rotation'>, entry: Pick<CatalogEntry, 'width' | 'depth'>): Vec2[] {
  const hw = entry.width / 2;
  const hd = entry.depth / 2;
  const local = [v(-hw, -hd), v(hw, -hd), v(hw, hd), v(-hw, hd)];
  return local.map((p) => add(rotate(p, item.rotation), v(item.x, item.z)));
}

/** Ray-crossing test. Points on an edge count as inside within `tol` metres. */
export function pointInPolygon(p: Vec2, poly: Vec2[], tol = 0.002): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (pointSegmentDistance(p, a, b) <= tol) return true;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  if (len2 < EPS) return a;
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / len2));
  return add(a, scale(ab, t));
}

export function pointSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  return dist(p, closestPointOnSegment(p, a, b));
}

function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(sub(b, a), sub(c, a));
  const d2 = cross(sub(b, a), sub(d, a));
  const d3 = cross(sub(d, c), sub(a, c));
  const d4 = cross(sub(d, c), sub(b, c));
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export function segmentDistance(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    pointSegmentDistance(a, c, d),
    pointSegmentDistance(b, c, d),
    pointSegmentDistance(c, a, b),
    pointSegmentDistance(d, a, b),
  );
}

/**
 * Separating-axis test for two convex polygons. Returns the overlap depth
 * along the axis of least overlap: 0 or less means they don't overlap.
 */
export function convexOverlap(p: Vec2[], q: Vec2[]): number {
  let minOverlap = Infinity;
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      const len = length(e);
      if (len < EPS) continue;
      const axis = v(-e.z / len, e.x / len);
      let pMin = Infinity;
      let pMax = -Infinity;
      let qMin = Infinity;
      let qMax = -Infinity;
      for (const pt of p) {
        const d = dot(pt, axis);
        pMin = Math.min(pMin, d);
        pMax = Math.max(pMax, d);
      }
      for (const pt of q) {
        const d = dot(pt, axis);
        qMin = Math.min(qMin, d);
        qMax = Math.max(qMax, d);
      }
      const overlap = Math.min(pMax, qMax) - Math.max(pMin, qMin);
      if (overlap <= 0) return overlap;
      minOverlap = Math.min(minOverlap, overlap);
    }
  }
  return minOverlap;
}

/** Shortest distance between two convex polygons (0 if they touch or overlap). */
export function convexDistance(p: Vec2[], q: Vec2[]): number {
  if (convexOverlap(p, q) > 0) return 0;
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      best = Math.min(
        best,
        segmentDistance(p[i], p[(i + 1) % p.length], q[j], q[(j + 1) % q.length]),
      );
    }
  }
  return best;
}

/**
 * Cast a ray from `origin` along unit vector `dir` and return the distance
 * to the first polygon edge it hits, or null if it hits none.
 */
export function rayPolygonDistance(origin: Vec2, dir: Vec2, poly: Vec2[]): number | null {
  let best: number | null = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const e = sub(poly[(i + 1) % poly.length], a);
    const denom = cross(dir, e);
    if (Math.abs(denom) < EPS) continue;
    const ao = sub(a, origin);
    const t = cross(ao, e) / denom; // distance along the ray
    const u = cross(ao, dir) / denom; // position along the edge, 0..1
    if (t >= -1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && (best === null || t < best)) best = Math.max(0, t);
  }
  return best;
}

export interface Measurement {
  /** Point on the piece's side. */
  from: Vec2;
  /** Point on the wall. */
  to: Vec2;
  length: number;
}

/**
 * Distances from the middle of each side of a piece straight out to the
 * walls: the measurement lines shown while dragging.
 */
export function wallMeasurements(
  poly: Vec2[],
  item: Pick<PlacedItem, 'x' | 'z' | 'rotation'>,
  entry: Pick<CatalogEntry, 'width' | 'depth'>,
): Measurement[] {
  const hw = entry.width / 2;
  const hd = entry.depth / 2;
  const sides: [Vec2, Vec2][] = [
    [v(0, hd), v(0, 1)],
    [v(0, -hd), v(0, -1)],
    [v(hw, 0), v(1, 0)],
    [v(-hw, 0), v(-1, 0)],
  ];
  const out: Measurement[] = [];
  for (const [local, n] of sides) {
    const from = add(rotate(local, item.rotation), v(item.x, item.z));
    const dir = rotate(n, item.rotation);
    const d = rayPolygonDistance(from, dir, poly);
    if (d !== null && d > 0.005) out.push({ from, to: add(from, scale(dir, d)), length: d });
  }
  return out;
}

/** Rectangle in front of an opening, `depth` metres into the room. */
export function openingZone(room: Room, opening: Opening, depth: number): Vec2[] {
  const w = getWall(room, opening.wallIndex);
  const p0 = add(w.a, scale(w.dir, opening.offset));
  const p1 = add(w.a, scale(w.dir, opening.offset + opening.width));
  const n = scale(w.inward, depth);
  return [p0, p1, add(p1, n), add(p0, n)];
}

/** Centre of an opening on the floor line of its wall. */
export function openingCenter(room: Room, opening: Opening): Vec2 {
  const w = getWall(room, opening.wallIndex);
  return add(w.a, scale(w.dir, opening.offset + opening.width / 2));
}
