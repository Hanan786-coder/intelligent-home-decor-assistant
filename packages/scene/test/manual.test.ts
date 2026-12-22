import { it, expect } from 'vitest';
import { editOneWall, rectRoom, wallLengths } from '../src';

it('keeps all other lengths fixed across consecutive corrections, including the closing edge', () => {
  let room = rectRoom(4, 5);
  const lengths = wallLengths(room);
  for (const i of [0, 3, 1, 2, 0]) {
    lengths[i] += .15;
    room = editOneWall(room, i, lengths[i])!;
    wallLengths(room).forEach((length, j) => expect(length).toBeCloseTo(lengths[j], 8));
  }
});

it('rejects impossible geometry and openings wider than the available wall', () => {
  const room = rectRoom(4,5);
  expect(editOneWall(room, 0, .8)).toBeNull();
  expect(editOneWall(room, 1, 24)).toBeNull();
  expect(wallLengths(room)).toEqual([4,5,4,5]);
});
