import { dist, ensureOrientation, getWall, signedArea, v } from './geometry';
import { makeId } from './room';
import type { Opening, OpeningKind, Room, Vec2 } from './types';

/** Corners closer than this are treated as the same tap. */
const DUPLICATE = 0.05;
/** Walls within this many degrees of a right angle are squared up. */
export const SQUARE_TOLERANCE_DEG = 8;

/**
 * Turn the floor corners tapped during an AR scan (ARCore world x/z, in
 * metres) into a clean room outline:
 *  1. drop double taps,
 *  2. rotate so the first wall runs along +X and move the room to the origin,
 *  3. if every wall is within a few degrees of square, square the room up
 *     (proposal step 3) by averaging each wall's line, which also closes the
 *     outline exactly,
 *  4. store it with the inside on the left of each wall.
 */
export function roomFromCorners(raw: Vec2[], height: number): { room: Room; squared: boolean } {
  const pts: Vec2[] = [];
  for (const p of raw) {
    if (!pts.length || dist(pts[pts.length - 1], p) > DUPLICATE) pts.push(p);
  }
  if (pts.length > 3 && dist(pts[0], pts[pts.length - 1]) <= DUPLICATE) pts.pop();
  if (pts.length < 3) throw new Error('A room needs at least 3 corners');

  // Rotate so the first wall lies along +X.
  const a0 = Math.atan2(pts[1].z - pts[0].z, pts[1].x - pts[0].x);
  const c = Math.cos(-a0);
  const s = Math.sin(-a0);
  let local = pts.map((p) => {
    const dx = p.x - pts[0].x;
    const dz = p.z - pts[0].z;
    return v(dx * c - dz * s, dx * s + dz * c);
  });

  const squaredPts = squareUp(local);
  const squared = squaredPts !== null;
  if (squaredPts) local = squaredPts;

  local = ensureOrientation(local);
  const minX = Math.min(...local.map((p) => p.x));
  const minZ = Math.min(...local.map((p) => p.z));
  const polygon = local.map((p) => v(round(p.x - minX), round(p.z - minZ)));
  return { room: { polygon, height, openings: [] }, squared };
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Square up an outline whose walls are all nearly axis-aligned and alternate
 * between X and Z. Returns null when it isn't (e.g. an angled bay wall), in
 * which case the measured corners are kept as they are.
 */
export function squareUp(pts: Vec2[]): Vec2[] | null {
  const n = pts.length;
  if (n < 4 || n % 2 !== 0) return null;
  const tol = (SQUARE_TOLERANCE_DEG * Math.PI) / 180;
  const axis: ('x' | 'z')[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    // Distance from the nearest multiple of 90°.
    const q = Math.round(ang / (Math.PI / 2));
    if (Math.abs(ang - q * (Math.PI / 2)) > tol) return null;
    axis.push(Math.abs(q) % 2 === 0 ? 'x' : 'z');
  }
  for (let i = 0; i < n; i++) if (axis[i] === axis[(i + 1) % n]) return null;

  // An X-wall has one z for both ends (their average); a Z-wall one x.
  const lineValue = axis.map((ax, i) => {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    return ax === 'x' ? (a.z + b.z) / 2 : (a.x + b.x) / 2;
  });
  // Corner i sits between wall i-1 and wall i.
  const out = pts.map((_, i) => {
    const prev = (i - 1 + n) % n;
    const xWall = axis[i] === 'x' ? i : prev;
    const zWall = axis[i] === 'z' ? i : prev;
    return v(lineValue[zWall], lineValue[xWall]);
  });
  return Math.abs(signedArea(out)) > 0.5 ? out : null;
}

// ---------- Doors and windows ----------

export const OPENING_DEFAULTS: Record<OpeningKind, Omit<Opening, 'id' | 'wallIndex' | 'offset' | 'kind'>> = {
  door: { width: 0.9, height: 2.1, sill: 0 },
  window: { width: 1.2, height: 1.2, sill: 0.9 },
};

/** Add a door or window in the middle of a wall (narrowed if the wall is short). Returns the room unchanged if it can't fit. */
export function addOpening(room: Room, kind: OpeningKind, wallIndex: number): Room {
  const w = getWall(room, wallIndex);
  const d = OPENING_DEFAULTS[kind];
  const width = Math.min(d.width, w.length - 0.2);
  if (width < 0.5) return room;
  const height = Math.min(d.height, room.height - d.sill - 0.1);
  const opening: Opening = { id: makeId('o'), kind, wallIndex, offset: (w.length - width) / 2, width, height, sill: d.sill };
  return { ...room, openings: [...room.openings, opening] };
}

/** Slide an opening along its wall, kept fully on the wall. */
export function moveOpening(room: Room, id: string, delta: number): Room {
  return {
    ...room,
    openings: room.openings.map((o) => {
      if (o.id !== id) return o;
      const len = getWall(room, o.wallIndex).length;
      return { ...o, offset: Math.max(0, Math.min(len - o.width, o.offset + delta)) };
    }),
  };
}

export function removeOpening(room: Room, id: string): Room {
  return { ...room, openings: room.openings.filter((o) => o.id !== id) };
}

// ---------- Scan coaching (the proposal's perceptive, supportive side) ----------

export type TrackingReason = 'none' | 'bad_state' | 'insufficient_light' | 'excessive_motion' | 'insufficient_features' | 'camera_unavailable';

export interface ScanStatus {
  tracking: 'tracking' | 'paused' | 'stopped';
  reason: TrackingReason;
  floorFound: boolean;
  hit: boolean;
  corners: number;
}

export type CoachKey =
  | 'coach_start'
  | 'coach_low_light'
  | 'coach_too_fast'
  | 'coach_more_detail'
  | 'coach_camera'
  | 'coach_find_floor'
  | 'coach_aim_floor'
  | 'coach_first_corner'
  | 'coach_next_corner'
  | 'coach_can_finish';

/** Which tip to show. Problems come first; then the next step. */
export function coachFor(s: ScanStatus): { key: CoachKey; problem: boolean } {
  if (s.reason === 'camera_unavailable') return { key: 'coach_camera', problem: true };
  if (s.tracking !== 'tracking') {
    if (s.reason === 'insufficient_light') return { key: 'coach_low_light', problem: true };
    if (s.reason === 'excessive_motion') return { key: 'coach_too_fast', problem: true };
    if (s.reason === 'insufficient_features') return { key: 'coach_more_detail', problem: true };
    return { key: 'coach_start', problem: false };
  }
  if (!s.floorFound) return { key: 'coach_find_floor', problem: false };
  if (!s.hit) return { key: 'coach_aim_floor', problem: true };
  if (s.corners === 0) return { key: 'coach_first_corner', problem: false };
  if (s.corners < 3) return { key: 'coach_next_corner', problem: false };
  return { key: 'coach_can_finish', problem: false };
}
