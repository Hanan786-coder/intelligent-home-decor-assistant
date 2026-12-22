import { add, centroid, dist, segmentDistance, signedArea, dot, ensureOrientation, getWall, scale, sub, v } from './geometry';
import type { Opening, PlacedItem, Room, Vec2 } from './types';

export function makeId(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export interface RectRoomOptions {
  /** Add a door on wall 0 (the front wall). Default true. */
  door?: boolean;
  /** Add a window on wall 2 (the back wall). Default true. */
  window?: boolean;
}

/**
 * A rectangular room `width` × `length`, corner at the origin.
 * Wall 0 runs along +X at z = 0, wall 1 along +Z at x = width,
 * wall 2 back along -X at z = length, wall 3 back along -Z at x = 0.
 */
export function rectRoom(width: number, length: number, height = 2.9, opts: RectRoomOptions = {}): Room {
  const polygon = ensureOrientation([v(0, 0), v(width, 0), v(width, length), v(0, length)]);
  const openings: Opening[] = [];
  if (opts.door !== false && width >= 1.2) {
    openings.push({ id: makeId('o'), kind: 'door', wallIndex: 0, offset: Math.min(0.3, width - 1.0), width: 0.9, height: 2.1, sill: 0 });
  }
  if (opts.window !== false && width >= 1.8) {
    const w = Math.min(1.5, width - 0.6);
    openings.push({ id: makeId('o'), kind: 'window', wallIndex: 2, offset: (width - w) / 2, width: w, height: 1.2, sill: 0.9 });
  }
  return { polygon, height, openings };
}

/**
 * Tape-measure correction. Stretches the room along the direction of wall
 * `wallIndex` so that wall becomes `newLength` long. Walls parallel to it
 * stretch by the same ratio and walls at right angles keep their length,
 * which is what happens when one dimension of a scan is off.
 *
 * Furniture positions move with the room; door and window widths stay real.
 */
export function rescaleWall(
  room: Room,
  items: PlacedItem[],
  wallIndex: number,
  newLength: number,
): { room: Room; items: PlacedItem[] } {
  const wall = getWall(room, wallIndex);
  if (wall.length < 1e-6 || newLength <= 0) return { room, items };
  const k = newLength / wall.length;
  const c = centroid(room.polygon);
  const u = wall.dir;
  const map = (p: Vec2): Vec2 => {
    const d = sub(p, c);
    return add(add(c, d), scale(u, (k - 1) * dot(d, u)));
  };

  const oldLengths = room.polygon.map((_, i) => getWall(room, i).length);
  const polygon = room.polygon.map(map);
  const next: Room = { ...room, polygon };
  const openings = room.openings.map((o) => {
    const before = oldLengths[o.wallIndex];
    const after = getWall(next, o.wallIndex).length;
    const ratio = before > 1e-6 ? after / before : 1;
    const centre = (o.offset + o.width / 2) * ratio;
    const offset = Math.max(0, Math.min(after - o.width, centre - o.width / 2));
    return { ...o, offset };
  });

  return {
    room: { ...next, openings },
    items: items.map((it) => {
      const p = map(v(it.x, it.z));
      return { ...it, x: p.x, z: p.z };
    }),
  };
}

/**
 * Move one endpoint to the intersection of two circles: the requested
 * length from the fixed end, and the original length from the next corner.
 * Try either endpoint and keep the smallest valid displacement.
 */
export function editOneWall(room: Room, index: number, metres: number): Room | null {
  const poly = room.polygon;
  const n = poly.length;
  if (!Number.isFinite(metres) || metres <= 0 || !poly[index] || n < 3) return null;
  if (room.openings.some(o => o.wallIndex === index && o.offset + o.width > metres + 1e-7)) return null;
  let best: Room | null = null;
  let movement = Infinity;
  for (const step of [1, -1]) {
    const fixed = step === 1 ? index : (index + 1) % n;
    const moving = (fixed + step + n) % n;
    const a = poly[fixed], c = poly[(moving + step + n) % n];
    const radius = dist(poly[moving], c);
    const d = dist(c, a);
    if (d < 1e-6 || d >= radius + metres || d <= Math.abs(radius - metres)) continue;
    const u = scale(sub(c, a), 1 / d);
    const along = (metres ** 2 - radius ** 2 + d ** 2) / (2 * d);
    const normal = v(-u.z, u.x);
    const side = Math.sign(dot(sub(poly[moving], a), normal));
    const height = Math.sqrt(Math.max(0, metres ** 2 - along ** 2));
    if (!side || height < .01) continue;
    const point = add(add(a, scale(u, along)), scale(normal, side * height));
    const polygon = poly.map((p, i) => i === moving ? point : p);
    if (signedArea(polygon) * signedArea(poly) <= 0) continue;
    const crosses = polygon.some((p, i) => polygon.some((q, j) =>
      j > i + 1 && !(i === 0 && j === n - 1) &&
      segmentDistance(p, polygon[(i + 1) % n], q, polygon[(j + 1) % n]) < .001));
    const delta = dist(point, poly[moving]);
    if (!crosses && delta < movement) {
      best = { ...room, polygon };
      movement = delta;
    }
  }
  return best;
}

/** Change the ceiling height (from a tape measurement). */
export function setRoomHeight(room: Room, height: number): Room {
  return { ...room, height: Math.max(1.8, Math.min(6, height)) };
}
