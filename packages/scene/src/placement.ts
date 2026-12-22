import { getEntry } from './catalog';
import { issuesFor, resolveItems, type Placed } from './clearance';
import {
  add,
  angleDiff,
  closestPointOnSegment,
  dist,
  dot,
  footprint,
  getWalls,
  normalizeAngle,
  openingCenter,
  rotationFacing,
  scale,
  sub,
  v,
} from './geometry';
import type { CatalogEntry, PlacedItem, Room, Vec2 } from './types';

/** Gap left between a piece's back and the wall when snapped. */
export const WALL_GAP = 0.01;

/** Round a rotation to the nearest `step` (default 15°). */
export function snapRotation(theta: number, step = Math.PI / 12): number {
  return normalizeAngle(Math.round(theta / step) * step);
}

/**
 * If a piece's back is near a wall and it is roughly facing into the room,
 * turn it square to the wall and push it flush. Otherwise return it unchanged.
 */
export function snapToWall(room: Room, item: PlacedItem, threshold = 0.2, maxAngle = Math.PI / 6): PlacedItem {
  const entry = getEntry(item.catalogId);
  const centre = v(item.x, item.z);
  let best: { item: PlacedItem; d: number } | null = null;
  for (const w of getWalls(room)) {
    const facing = rotationFacing(w.inward);
    if (angleDiff(facing, item.rotation) > maxAngle) continue;
    const t = dot(sub(centre, w.a), w.dir);
    if (t < 0 || t > w.length) continue;
    const distToWall = dot(sub(centre, w.a), w.inward);
    const gapBehind = distToWall - entry.depth / 2;
    if (gapBehind > threshold || gapBehind < -entry.depth / 2) continue;
    // Keep the piece fully on this wall along its length.
    const half = entry.width / 2;
    const tt = w.length >= entry.width ? Math.max(half, Math.min(w.length - half, t)) : w.length / 2;
    const p = add(add(w.a, scale(w.dir, tt)), scale(w.inward, entry.depth / 2 + WALL_GAP));
    const d = Math.abs(gapBehind);
    if (!best || d < best.d) best = { item: { ...item, x: p.x, z: p.z, rotation: facing }, d };
  }
  return best ? best.item : item;
}

export interface Suggestion {
  x: number;
  z: number;
  rotation: number;
  score: number;
  /** Short machine-readable reason, translated by the app. */
  reason: 'against-wall' | 'facing-sofa' | 'away-from-door' | 'room-centre';
}

function candidatesAlongWalls(room: Room, entry: CatalogEntry, step = 0.1): Omit<Suggestion, 'score' | 'reason'>[] {
  const out: Omit<Suggestion, 'score' | 'reason'>[] = [];
  for (const w of getWalls(room)) {
    if (w.length < entry.width) continue;
    const rotation = rotationFacing(w.inward);
    for (let t = entry.width / 2; t <= w.length - entry.width / 2 + 1e-9; t += step) {
      const p = add(add(w.a, scale(w.dir, t)), scale(w.inward, entry.depth / 2 + WALL_GAP));
      out.push({ x: p.x, z: p.z, rotation });
    }
  }
  return out;
}

function candidatesInCentre(room: Room, step = 0.15): Omit<Suggestion, 'score' | 'reason'>[] {
  const xs = room.polygon.map((p) => p.x);
  const zs = room.polygon.map((p) => p.z);
  const out: Omit<Suggestion, 'score' | 'reason'>[] = [];
  for (let x = Math.min(...xs) + step; x < Math.max(...xs); x += step) {
    for (let z = Math.min(...zs) + step; z < Math.max(...zs); z += step) {
      out.push({ x, z, rotation: 0 }, { x, z, rotation: Math.PI / 2 });
    }
  }
  return out;
}

function nearestWallDistance(room: Room, p: Vec2): number {
  let best = Infinity;
  for (const w of getWalls(room)) best = Math.min(best, dist(p, closestPointOnSegment(p, w.a, w.b)));
  return best;
}

/**
 * Rule-based placement suggestions (the proposal's "predictive" intelligence).
 * Candidates that break a rule are dropped; the rest are scored by
 * distance from doors, walkway warnings, and simple category habits.
 */
export function suggestPlacements(
  room: Room,
  items: PlacedItem[],
  catalogId: string,
  count = 3,
  prefs?: import('./preferences').Preferences,
): Suggestion[] {
  const entry = getEntry(catalogId);
  const others: Placed[] = resolveItems(items);
  const doors = room.openings.filter((o) => o.kind === 'door').map((o) => openingCenter(room, o));
  const sofas = others.filter((p) => p.entry.category === 'sofa' || p.entry.category === 'diwan');

  const centreFirst = entry.category === 'table' || entry.category === 'rug' || entry.category === 'dining';
  const raw = centreFirst ? candidatesInCentre(room) : candidatesAlongWalls(room, entry);

  const learned = prefs?.enabled ? prefs.placements?.[entry.category] : undefined;
  const width = Math.max(...room.polygon.map(q => q.x));
  const depth = Math.max(...room.polygon.map(q => q.z));
  const matching = others.filter(o => o.entry.style === entry.style && !o.entry.flat);
  const affinity = prefs?.enabled ? Math.min(5, prefs.styles[entry.style] ?? 0) : 0;
  const scored: Suggestion[] = [];
  for (const c of raw) {
    const item: PlacedItem = { id: '__candidate__', catalogId, x: c.x, z: c.z, rotation: c.rotation, finish: entry.defaultFinish };
    const issues = issuesFor(room, { item, entry, corners: footprint(item, entry) }, others);
    if (issues.some((i) => i.severity === 'error')) continue;

    let score = 100 - 15 * issues.length;
    let reason: Suggestion['reason'] = centreFirst ? 'room-centre' : 'against-wall';
    const p = v(c.x, c.z);

    // Reward familiar zones and complementary groupings only after hard clearance checks.
    if (learned) score -= 8 * Math.hypot(c.x / width - learned.x, c.z / depth - learned.z);
    if (matching.length) {
      const gap = Math.min(...matching.map(o => dist(o.item, p)));
      score += (2 + affinity) / (1 + Math.abs(gap - 1.8));
    }
    const doorDist = doors.length ? Math.min(...doors.map((d) => dist(d, p))) : 3;
    score += Math.min(doorDist, 3) * (entry.category === 'bed' ? 10 : 4);
    if (entry.category === 'bed' && doorDist > 2) reason = 'away-from-door';

    if (entry.category === 'tv-unit' && sofas.length) {
      // Best when the TV unit faces a sofa from 2–3.5 m away.
      const s = sofas[0];
      const d = dist(v(s.item.x, s.item.z), p);
      const facing = angleDiff(c.rotation, normalizeAngle(s.item.rotation + Math.PI)) < 0.3;
      score += (facing ? 25 : 0) - Math.abs(d - 2.7) * 10;
      if (facing) reason = 'facing-sofa';
    }

    if (centreFirst) {
      const wallDist = nearestWallDistance(room, p);
      score += Math.min(wallDist, 1.5) * 10;
      if (entry.category === 'table' && sofas.length) {
        const s = sofas[0];
        const front = add(v(s.item.x, s.item.z), scale(v(Math.sin(s.item.rotation), Math.cos(s.item.rotation)), s.entry.depth / 2 + entry.depth / 2 + 0.45));
        score += 40 - dist(front, p) * 20;
        if (angleDiff(c.rotation, s.item.rotation) < 0.3 || angleDiff(c.rotation, s.item.rotation + Math.PI) < 0.3) score += 10;
      }
    }
    scored.push({ ...c, score, reason });
  }

  scored.sort((a, b) => b.score - a.score);
  const picked: Suggestion[] = [];
  for (const s of scored) {
    if (picked.every((p) => dist(v(p.x, p.z), v(s.x, s.z)) > 0.6)) picked.push(s);
    if (picked.length >= count) break;
  }
  return picked;
}
