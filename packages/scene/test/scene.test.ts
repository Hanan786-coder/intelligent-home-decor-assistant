import { describe, expect, it } from 'vitest';
import {
  angleDiff,
  convexDistance,
  convexOverlap,
  decodeProject,
  demoProject,
  encodeProject,
  findIssues,
  footprint,
  getEntry,
  getWall,
  newItem,
  rankCatalog,
  CATALOG,
  emptyPreferences,
  recordPreference,
  rectRoom,
  rescaleWall,
  signedArea,
  snapToWall,
  suggestPlacements,
  wallLengths,
  createHistory,
  pushHistory,
  undo,
  redo,
  type PlacedItem,
} from '../src';

const near = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('room geometry', () => {
  it('builds a rectangle with the inside on the left of every wall', () => {
    const r = rectRoom(4, 3);
    expect(signedArea(r.polygon)).toBeCloseTo(12);
    expect(wallLengths(r)).toEqual([4, 3, 4, 3]);
    const w0 = getWall(r, 0);
    expect(w0.inward.z).toBeCloseTo(1);
  });

  it('footprint matches three.js rotation', () => {
    const corners = footprint({ x: 0, z: 0, rotation: Math.PI / 2 }, { width: 2, depth: 1 });
    // Width now runs along Z, depth along X.
    const xs = corners.map((c) => c.x);
    const zs = corners.map((c) => c.z);
    near(Math.max(...xs) - Math.min(...xs), 1);
    near(Math.max(...zs) - Math.min(...zs), 2);
  });

  it('measures overlap and distance between boxes', () => {
    const a = footprint({ x: 0, z: 0, rotation: 0 }, { width: 1, depth: 1 });
    const b = footprint({ x: 1.5, z: 0, rotation: 0 }, { width: 1, depth: 1 });
    const c = footprint({ x: 0.8, z: 0, rotation: 0 }, { width: 1, depth: 1 });
    expect(convexOverlap(a, b)).toBeLessThanOrEqual(0);
    near(convexDistance(a, b), 0.5);
    expect(convexOverlap(a, c)).toBeCloseTo(0.2);
  });
});

describe('tape-measure correction', () => {
  it('stretches one direction and keeps the other', () => {
    const r = rectRoom(4, 3);
    const { room } = rescaleWall(r, [], 0, 4.2);
    const lens = wallLengths(room);
    near(lens[0], 4.2);
    near(lens[2], 4.2);
    near(lens[1], 3);
    near(lens[3], 3);
  });

  it('keeps door width real and moves furniture with the room', () => {
    const r = rectRoom(4, 3);
    const item: PlacedItem = newItem('side-table', 3, 1.5);
    const { room, items } = rescaleWall(r, [item], 0, 5);
    const door = room.openings.find((o) => o.kind === 'door')!;
    near(door.width, 0.9);
    expect(items[0].x).toBeGreaterThan(3);
    near(items[0].z, 1.5);
  });
});

describe('clearance rules', () => {
  it('the demo room has no problems', () => {
    const p = demoProject();
    expect(findIssues(p.room, p.items)).toEqual([]);
  });

  it('flags a piece that blocks the door', () => {
    const room = rectRoom(4, 3);
    const items = [newItem('armchair', 0.75, 0.5)];
    const codes = findIssues(room, items).map((i) => i.code);
    expect(codes).toContain('blocks-door');
  });

  it('flags overlap and a piece through a wall', () => {
    const room = rectRoom(4, 3);
    const a = newItem('sofa-3', 2, 1.5);
    const b = newItem('sofa-2', 2.3, 1.6);
    const c = newItem('wardrobe-3', 3.9, 2);
    const codes = findIssues(room, [a, b, c]).map((i) => i.code);
    expect(codes).toContain('overlap');
    expect(codes).toContain('outside-room');
  });

  it('warns when the walkway between large pieces is under 90 cm', () => {
    const room = rectRoom(6, 5, 2.9, { door: false, window: false });
    const bed = newItem('bed-king', 2, 2.5);
    const wardrobe = newItem('wardrobe-3', 2 + 1.95 / 2 + 0.6 + 0.3, 2.5, -Math.PI / 2);
    const issues = findIssues(room, [bed, wardrobe]);
    const walk = issues.find((i) => i.code === 'narrow-walkway');
    expect(walk).toBeDefined();
    near(walk!.gap!, 0.6, 1e-3);
    expect(walk!.severity).toBe('warning');
  });

  it('rugs can sit under other furniture', () => {
    const room = rectRoom(4, 3);
    const items = [newItem('rug', 2, 1.8), newItem('coffee-table', 2, 1.8)];
    expect(findIssues(room, items)).toEqual([]);
  });
});

describe('snapping and suggestions', () => {
  it('snaps a piece flush against a nearby wall', () => {
    const room = rectRoom(4, 3);
    const entry = getEntry('tv-unit');
    const item = { ...newItem('tv-unit', 2, 2.6, Math.PI + 0.1) };
    const snapped = snapToWall(room, item);
    // π and −π are the same direction.
    near(angleDiff(snapped.rotation, Math.PI), 0, 1e-6);
    near(snapped.z, 3 - entry.depth / 2 - 0.01, 1e-6);
  });

  it('suggests valid spots that are not on top of each other', () => {
    const p = demoProject();
    const s = suggestPlacements(p.room, p.items, 'side-table', 3);
    expect(s.length).toBe(3);
    for (const sug of s) {
      const item = { ...newItem('side-table', sug.x, sug.z, sug.rotation) };
      const errors = findIssues(p.room, [...p.items, item]).filter((i) => i.itemId === item.id && i.severity === 'error');
      expect(errors).toEqual([]);
    }
  });

  it('puts a bed away from the door', () => {
    const room = rectRoom(4, 4.5);
    const [best] = suggestPlacements(room, [], 'bed-king', 1);
    expect(best).toBeDefined();
    expect(best.z).toBeGreaterThan(2);
  });
});

describe('preferences, history, share links', () => {
  it('ranks favourite styles first', () => {
    let prefs = emptyPreferences();
    prefs = recordPreference(prefs, { type: 'add', entry: getEntry('chair-carved') });
    prefs = recordPreference(prefs, { type: 'add', entry: getEntry('sofa-carved') });
    const ranked = rankCatalog(CATALOG, prefs);
    expect(ranked[0].style).toBe('carved');
    expect(rankCatalog(CATALOG, { ...prefs, enabled: false })).toBe(CATALOG);
  });

  it('undoes and redoes', () => {
    let h = createHistory(1);
    h = pushHistory(h, 2);
    h = pushHistory(h, 3);
    h = undo(h);
    expect(h.present).toBe(2);
    h = redo(h);
    expect(h.present).toBe(3);
  });

  it('round-trips a project through a share link, including Urdu text', () => {
    const p = { ...demoProject(), name: 'ڈرائنگ روم' };
    const decoded = decodeProject(encodeProject(p));
    expect(decoded.name).toBe(p.name);
    expect(decoded.items.length).toBe(p.items.length);
    near(decoded.items[0].x, p.items[0].x, 1e-3);
    expect(decoded.room.openings.map((o) => o.kind)).toEqual(p.room.openings.map((o) => o.kind));
  });
});
