import { describe, expect, it } from 'vitest';
import { addOpening, coachFor, getWall, moveOpening, roomFromCorners, signedArea, wallLengths, type Vec2 } from '../src';

/** Rotate and shift points the way an arbitrary ARCore world frame would. */
function inWorld(pts: Vec2[], angle: number, ox: number, oz: number): Vec2[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return pts.map((p) => ({ x: ox + p.x * c - p.z * s, z: oz + p.x * s + p.z * c }));
}

describe('room from scanned corners', () => {
  it('squares a slightly-off rectangle and keeps its size', () => {
    // 4.5 × 3.6 room with 1–3 cm of tap error, in a rotated world frame.
    const noisy = [
      { x: 0, z: 0 },
      { x: 4.51, z: 0.02 },
      { x: 4.49, z: 3.62 },
      { x: -0.01, z: 3.59 },
    ];
    const { room, squared } = roomFromCorners(inWorld(noisy, 0.7, 2, -1), 2.9);
    expect(squared).toBe(true);
    const lens = wallLengths(room);
    expect(lens.length).toBe(4);
    expect(Math.abs(lens[0] - lens[2])).toBeLessThan(1e-6);
    expect(Math.abs(lens[1] - lens[3])).toBeLessThan(1e-6);
    expect(Math.abs(lens[0] - 4.5)).toBeLessThan(0.03);
    expect(Math.abs(lens[1] - 3.6)).toBeLessThan(0.03);
    expect(signedArea(room.polygon)).toBeGreaterThan(0);
    // First wall along +X, room starts at the origin.
    expect(getWall(room, 0).dir.z).toBeCloseTo(0);
    expect(Math.min(...room.polygon.map((p) => p.x))).toBeCloseTo(0);
  });

  it('handles corners tapped clockwise and an L-shaped room', () => {
    const L = [
      { x: 0, z: 0 },
      { x: 0, z: 4 },
      { x: 3, z: 4.02 },
      { x: 3.01, z: 2 },
      { x: 5, z: 2 },
      { x: 5, z: 0.01 },
    ];
    const { room, squared } = roomFromCorners(L, 2.8);
    expect(squared).toBe(true);
    expect(room.polygon.length).toBe(6);
    expect(signedArea(room.polygon)).toBeCloseTo(3 * 2 + 5 * 2, 1);
  });

  it('keeps an angled wall as measured', () => {
    const pent = [
      { x: 0, z: 0 },
      { x: 4, z: 0 },
      { x: 4, z: 3 },
      { x: 2, z: 4.5 },
      { x: 0, z: 3 },
    ];
    const { room, squared } = roomFromCorners(pent, 2.8);
    expect(squared).toBe(false);
    expect(room.polygon.length).toBe(5);
  });

  it('ignores double taps and rejects too few corners', () => {
    const { room } = roomFromCorners(
      [
        { x: 0, z: 0 },
        { x: 0.01, z: 0 },
        { x: 3, z: 0 },
        { x: 3, z: 3 },
        { x: 0, z: 3 },
      ],
      2.8,
    );
    expect(room.polygon.length).toBe(4);
    expect(() => roomFromCorners([{ x: 0, z: 0 }, { x: 1, z: 0 }], 2.8)).toThrow();
  });
});

describe('doors and windows', () => {
  it('adds an opening centred on the wall and keeps it on the wall', () => {
    const { room } = roomFromCorners(
      [
        { x: 0, z: 0 },
        { x: 4, z: 0 },
        { x: 4, z: 3 },
        { x: 0, z: 3 },
      ],
      2.8,
    );
    const withDoor = addOpening(room, 'door', 0);
    const door = withDoor.openings[0];
    expect(door.offset).toBeCloseTo((4 - 0.9) / 2);
    const moved = moveOpening(withDoor, door.id, 10);
    expect(moved.openings[0].offset).toBeCloseTo(4 - 0.9);
  });
});

describe('scan coaching', () => {
  it('puts problems before next steps', () => {
    expect(coachFor({ tracking: 'paused', reason: 'insufficient_light', floorFound: false, hit: false, corners: 0 }).key).toBe('coach_low_light');
    expect(coachFor({ tracking: 'tracking', reason: 'none', floorFound: false, hit: false, corners: 0 }).key).toBe('coach_find_floor');
    expect(coachFor({ tracking: 'tracking', reason: 'none', floorFound: true, hit: true, corners: 0 }).key).toBe('coach_first_corner');
    expect(coachFor({ tracking: 'tracking', reason: 'none', floorFound: true, hit: true, corners: 4 }).key).toBe('coach_can_finish');
  });
});
