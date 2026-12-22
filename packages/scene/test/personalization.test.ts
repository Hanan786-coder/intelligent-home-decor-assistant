import { expect, it } from 'vitest';
import { emptyPreferences, learnPosition, resetLearning, isExperiencedScanner, rankFinishes, recordPreference } from '../src';

it('stops learning when disabled and resets history without changing access settings', () => {
  const p = { ...emptyPreferences(), simple: true, lite: true, sound: false, scans: 2, tools: { paint: 3 } };
  const learned = learnPosition(learnPosition(p, 'chair', .2, .4), 'chair', .6, .8);
  expect(learned.placements?.chair.x).toBeCloseTo(.4);
  expect(isExperiencedScanner(learned)).toBe(true);
  const off = { ...learned, enabled: false, finishes: { oak: 5 } };
  expect(isExperiencedScanner(off)).toBe(false);
  expect(learnPosition(off, 'chair', 1, 1)).toBe(off);
  expect(recordPreference(off, {type:'finish', finishId:'oak'})).toBe(off);
  expect(rankFinishes(['pine','oak'], off)).toEqual(['pine','oak']);
  expect(resetLearning(off)).toEqual({ ...emptyPreferences(), enabled:false, simple:true, lite:true, sound:false });
});
