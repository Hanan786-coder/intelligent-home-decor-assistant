import { describe, expect, it } from 'vitest';
import { demoProject } from '@decor/scene';
import { carpenterSheetHtml, formatLength, furnitureToGLB } from '../src';

describe('GLB export for Scene Viewer', () => {
  it('writes a valid glTF 2.0 binary with furniture at true size', () => {
    const glb = furnitureToGLB(demoProject());
    const dv = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
    expect(dv.getUint32(0, true)).toBe(0x46546c67); // "glTF"
    expect(dv.getUint32(4, true)).toBe(2);
    expect(dv.getUint32(8, true)).toBe(glb.byteLength);
    expect(glb.byteLength % 4).toBe(0);

    const jsonLen = dv.getUint32(12, true);
    expect(dv.getUint32(16, true)).toBe(0x4e4f534a); // "JSON"
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
    expect(json.asset.version).toBe('2.0');
    const binHeader = 20 + jsonLen;
    expect(dv.getUint32(binHeader + 4, true)).toBe(0x004e4942); // "BIN"
    expect(dv.getUint32(binHeader, true)).toBeGreaterThanOrEqual(json.buffers[0].byteLength);

    // The 2.1 m sofa should make the model at least 2 m across, and nothing is taller than a room.
    const pos = json.accessors.filter((a: { min?: number[] }) => a.min);
    const minX = Math.min(...pos.map((a: { min: number[] }) => a.min[0]));
    const maxX = Math.max(...pos.map((a: { max: number[] }) => a.max[0]));
    const maxY = Math.max(...pos.map((a: { max: number[] }) => a.max[1]));
    expect(maxX - minX).toBeGreaterThan(2);
    expect(maxY).toBeLessThan(2.5);
    for (const m of json.materials) expect(m.pbrMetallicRoughness.baseColorFactor).toHaveLength(4);
  });

  it('handles an empty design', () => {
    const p = { ...demoProject(), items: [] };
    const glb = furnitureToGLB(p);
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer).getUint32(12, true))));
    expect(json.meshes).toBeUndefined();
  });
});

describe('carpenter sheet', () => {
  it('formats lengths in cm and feet-inches', () => {
    expect(formatLength(2.1)).toBe('210 cm · 6′ 10¾″');
    expect(formatLength(0.9)).toBe('90 cm · 2′ 11½″');
  });

  it('has a plan, a row and three views per piece, in both languages, without rugs', () => {
    const html = carpenterSheetHtml(demoProject(), { date: new Date('2026-12-09') });
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Room plan');
    expect(html).toContain('کمرے کا نقشہ');
    // sofa, table, armchair, TV unit; not the rug
    expect((html.match(/<section class="piece">/g) ?? []).length).toBe(4);
    expect((html.match(/<figure>/g) ?? []).length).toBe(12);
    expect(html).not.toContain('>Rug<');
    expect(html).toContain('210 cm');
  });
});
