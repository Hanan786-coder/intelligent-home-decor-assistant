import * as THREE from 'three';
import {
  findEntry,
  footprint,
  getFinish,
  getWalls,
  openingZone,
  t,
  type CatalogEntry,
  type PlacedItem,
  type Project,
  type StringKey,
  type Vec2,
} from '@decor/scene';
import { buildFurniture } from './furniture';

/**
 * Carpenter sheet as printable HTML (A4): a dimensioned room plan, then for
 * every piece a front, side and top view made by orthographic projection of
 * its 3D parts, plus a cut list. Every label is in English and Urdu.
 *
 * HTML rather than a PDF library because Urdu needs proper Arabic-script
 * shaping: the phone (expo-print, Android WebView) and the browser both
 * shape it correctly and print it to PDF.
 */

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const bi = (key: StringKey) => `${esc(t(key, 'en'))} <span class="ur" lang="ur" dir="rtl">${esc(t(key, 'ur'))}</span>`;

/** "210 cm · 6′ 10¾″" — carpenters here often work in feet and inches. */
export function formatLength(m: number): string {
  const cm = Math.round(m * 100);
  const quarterInches = Math.round((m / 0.0254) * 4);
  const feet = Math.floor(quarterInches / 48);
  const rest = quarterInches - feet * 48;
  const inches = Math.floor(rest / 4);
  const frac = ['', '¼', '½', '¾'][rest % 4];
  return `${cm} cm · ${feet}′ ${inches}${frac}″`;
}

interface Part {
  min: THREE.Vector3;
  max: THREE.Vector3;
  color: string;
}

function partsOf(entry: CatalogEntry, item: PlacedItem): Part[] {
  const g = buildFurniture(entry, item.finish, item.fabric);
  g.updateMatrixWorld(true);
  const parts: Part[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const box = new THREE.Box3().setFromObject(m);
    const mat = m.material as THREE.MeshStandardMaterial;
    parts.push({ min: box.min, max: box.max, color: `#${mat.color.getHexString(THREE.SRGBColorSpace)}` });
  });
  return parts;
}

type View = 'front' | 'side' | 'top';

/**
 * Orthographic projection of the parts onto one view plane. Parts are drawn
 * far-to-near with a white-tinted fill, so nearer parts hide the edges of
 * those behind them (painter's algorithm).
 */
function viewSvg(parts: Part[], entry: CatalogEntry, view: View): string {
  // u: right on paper, v: up on paper, d: towards the viewer.
  const proj = (p: Part) => {
    switch (view) {
      case 'front': // looking at the front (+Z) face
        return { u0: p.min.x, u1: p.max.x, v0: p.min.y, v1: p.max.y, d: p.max.z };
      case 'side': // looking from the right (+X); the front is on the left
        return { u0: -p.max.z, u1: -p.min.z, v0: p.min.y, v1: p.max.y, d: p.max.x };
      case 'top': // looking down; the front is at the bottom
        return { u0: p.min.x, u1: p.max.x, v0: -p.max.z, v1: -p.min.z, d: p.max.y };
    }
  };
  const rects = parts.map((p) => ({ ...proj(p), color: p.color })).sort((a, b) => a.d - b.d);
  const U = view === 'side' ? entry.depth : entry.width;
  const V = view === 'top' ? entry.depth : entry.height;
  const W = 210;
  const H = 150;
  const s = Math.min((W - 50) / U, (H - 40) / V);
  const ox = 10 + (W - 50 - U * s) / 2;
  const oy = 10 + (H - 40 - V * s) / 2 + V * s;
  const u0 = view === 'side' ? -entry.depth / 2 : -entry.width / 2;
  const v0 = view === 'top' ? -entry.depth / 2 : 0;
  const X = (u: number) => ox + (u - u0) * s;
  const Y = (v: number) => oy - (v - v0) * s;

  let out = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
  for (const r of rects) {
    const x = X(r.u0);
    const y = Y(r.v1);
    const w = Math.max(0.5, (r.u1 - r.u0) * s);
    const h = Math.max(0.5, (r.v1 - r.v0) * s);
    const geom = `x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"`;
    // An opaque white rectangle first hides the edges of parts behind it,
    // then a light tint of the part's material with its outline.
    out += `<rect ${geom} fill="#fff"/><rect ${geom} fill="${r.color}" fill-opacity="0.18" stroke="#222" stroke-width="0.6"/>`;
  }
  // Overall dimensions: width/depth under the drawing, height/depth on the right.
  out += dimH(X(u0), X(u0 + U), oy + 14, formatLength(U));
  out += dimV(X(u0 + U) + 14, Y(v0), Y(v0 + V), formatLength(V));
  return out + '</svg>';
}

function dimH(x0: number, x1: number, y: number, label: string): string {
  return `<g stroke="#1f4fa8" stroke-width="0.6" fill="#1f4fa8">
    <line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>
    <line x1="${x0}" y1="${y - 4}" x2="${x0}" y2="${y + 4}"/><line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${y + 4}"/>
    <text x="${(x0 + x1) / 2}" y="${y + 11}" font-size="8" text-anchor="middle" stroke="none">${esc(label)}</text></g>`;
}

function dimV(x: number, y0: number, y1: number, label: string): string {
  const cy = (y0 + y1) / 2;
  return `<g stroke="#1f4fa8" stroke-width="0.6" fill="#1f4fa8">
    <line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}"/>
    <line x1="${x - 4}" y1="${y0}" x2="${x + 4}" y2="${y0}"/><line x1="${x - 4}" y1="${y1}" x2="${x + 4}" y2="${y1}"/>
    <text x="${x + 10}" y="${cy}" font-size="8" text-anchor="middle" stroke="none" transform="rotate(-90 ${x + 10} ${cy})">${esc(label)}</text></g>`;
}

/** Top-down room plan with wall lengths, doors, windows and numbered pieces. */
function planSvg(project: Project, numberOf: (it: PlacedItem) => number): string {
  const { room } = project;
  const xs = room.polygon.map((p) => p.x);
  const zs = room.polygon.map((p) => p.z);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const w = Math.max(...xs) - minX;
  const d = Math.max(...zs) - minZ;
  const W = 680;
  const H = 440;
  const s = Math.min((W - 120) / w, (H - 100) / d);
  const ox = (W - w * s) / 2;
  const oy = (H - d * s) / 2;
  const P = (p: Vec2) => `${(ox + (p.x - minX) * s).toFixed(1)},${(oy + (p.z - minZ) * s).toFixed(1)}`;

  let out = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
  out += `<polygon points="${room.polygon.map(P).join(' ')}" fill="#faf8f4" stroke="#222" stroke-width="5" stroke-linejoin="miter"/>`;
  for (const o of room.openings) {
    const z = openingZone(room, o, o.kind === 'door' ? o.width : 0.0);
    out += `<line x1="${P(z[0]).split(',')[0]}" y1="${P(z[0]).split(',')[1]}" x2="${P(z[1]).split(',')[0]}" y2="${P(z[1]).split(',')[1]}" stroke="${o.kind === 'door' ? '#faf8f4' : '#7fb3d5'}" stroke-width="6"/>`;
    if (o.kind === 'door') {
      // Swing arc from the hinge (near end) across the opening.
      const [hx, hy] = P(z[0]).split(',').map(Number);
      const [ex, ey] = P(z[1]).split(',').map(Number);
      const [lx, ly] = P(z[3]).split(',').map(Number);
      const r = o.width * s;
      out += `<path d="M${lx},${ly} A${r},${r} 0 0 ${sweep(hx, hy, ex, ey, lx, ly)} ${ex},${ey}" fill="none" stroke="#8a6d4b" stroke-dasharray="4 3"/>`;
      out += `<line x1="${hx}" y1="${hy}" x2="${lx}" y2="${ly}" stroke="#8a6d4b" stroke-width="1.5"/>`;
    }
  }
  // Wall lengths, written just outside each wall.
  for (const wl of getWalls(room)) {
    const mid = { x: (wl.a.x + wl.b.x) / 2 - wl.inward.x * 0.28, z: (wl.a.z + wl.b.z) / 2 - wl.inward.z * 0.28 };
    const [mx, my] = P(mid).split(',');
    const ang = (Math.atan2(wl.dir.z, wl.dir.x) * 180) / Math.PI;
    const upright = ang > 90 || ang < -90 ? ang + 180 : ang;
    out += `<text x="${mx}" y="${my}" font-size="12" fill="#1f4fa8" text-anchor="middle" dominant-baseline="middle" transform="rotate(${upright.toFixed(1)} ${mx} ${my})">${esc(formatLength(wl.length))}</text>`;
  }
  for (const it of project.items) {
    const e = findEntry(it.catalogId);
    if (!e) continue;
    const fp = footprint(it, e);
    const n = numberOf(it);
    out += `<polygon points="${fp.map(P).join(' ')}" fill="${e.flat ? 'none' : '#fff'}" stroke="#444" stroke-width="1" ${e.flat ? 'stroke-dasharray="5 3"' : ''}/>`;
    if (n > 0) {
      const [cx, cy] = P({ x: it.x, z: it.z }).split(',');
      out += `<circle cx="${cx}" cy="${cy}" r="10" fill="#7b4a2d"/><text x="${cx}" y="${cy}" font-size="11" fill="#fff" text-anchor="middle" dominant-baseline="central">${n}</text>`;
    }
  }
  return out + '</svg>';
}

/** SVG arc sweep flag so the arc bulges away from the wall (towards the leaf). */
function sweep(hx: number, hy: number, ex: number, ey: number, lx: number, ly: number): number {
  const cross = (lx - hx) * (ey - hy) - (ly - hy) * (ex - hx);
  return cross > 0 ? 1 : 0;
}

export function carpenterSheetHtml(project: Project, opts: { date?: Date } = {}): string {
  // One row per distinct piece + finish; rugs aren't built by a carpenter.
  const groups: { key: string; entry: CatalogEntry; item: PlacedItem; qty: number }[] = [];
  for (const it of project.items) {
    const e = findEntry(it.catalogId);
    if (!e || e.flat) continue;
    const key = `${it.catalogId}|${it.finish}|${it.fabric ?? ''}`;
    const g = groups.find((x) => x.key === key);
    if (g) g.qty++;
    else groups.push({ key, entry: e, item: it, qty: 1 });
  }
  const numberOf = (it: PlacedItem) => groups.findIndex((g) => g.key === `${it.catalogId}|${it.finish}|${it.fabric ?? ''}`) + 1;
  const date = (opts.date ?? new Date()).toISOString().slice(0, 10);
  const walls = getWalls(project.room);

  const rows = groups
    .map((g, i) => {
      const fin = getFinish(g.item.finish);
      const fab = g.item.fabric ? getFinish(g.item.fabric) : null;
      return `<tr><td>${i + 1}</td><td>${esc(g.entry.name)}<br><span class="ur" lang="ur" dir="rtl">${esc(g.entry.nameUr)}</span></td>
        <td>${formatLength(g.entry.width)}<br>× ${formatLength(g.entry.depth)}<br>× ${formatLength(g.entry.height)}</td>
        <td>${esc(fin.name)} <span class="ur" lang="ur" dir="rtl">${esc(fin.nameUr)}</span>${fab ? `<br>${esc(fab.name)} <span class="ur" lang="ur" dir="rtl">${esc(fab.nameUr)}</span>` : ''}</td>
        <td>${g.qty}</td></tr>`;
    })
    .join('');

  const pieces = groups
    .map((g, i) => {
      const parts = partsOf(g.entry, g.item);
      return `<section class="piece"><h3><span class="num">${i + 1}</span> ${esc(g.entry.name)} <span class="ur" lang="ur" dir="rtl">${esc(g.entry.nameUr)}</span> × ${g.qty}</h3>
        <div class="views">
          <figure>${viewSvg(parts, g.entry, 'front')}<figcaption>${bi('sheetFront')}</figcaption></figure>
          <figure>${viewSvg(parts, g.entry, 'side')}<figcaption>${bi('sheetSide')}</figcaption></figure>
          <figure>${viewSvg(parts, g.entry, 'top')}<figcaption>${bi('sheetTop')}</figcaption></figure>
        </div></section>`;
    })
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(project.name)} · Carpenter sheet</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: system-ui, Roboto, "Segoe UI", sans-serif; color: #1d1b18; margin: 0; font-size: 12px; }
  .ur { unicode-bidi: isolate; font-family: "Noto Nastaliq Urdu", "Noto Naskh Arabic", "Jameel Noori Nastaleeq", "Urdu Typesetting", serif; font-size: 1.1em; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #7b4a2d; padding-bottom: 6px; margin-bottom: 10px; }
  h1 { font-size: 20px; margin: 0; } h2 { font-size: 15px; margin: 14px 0 6px; } h3 { font-size: 13px; margin: 0 0 4px; }
  .meta { color: #5f5a52; }
  table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #cfc8bc; padding: 5px 6px; text-align: start; vertical-align: top; }
  th { background: #f3eee6; }
  .piece { break-inside: avoid; border: 1px solid #e2ddd4; border-radius: 6px; padding: 8px; margin-bottom: 8px; }
  .views { display: flex; gap: 6px; justify-content: space-between; }
  figure { margin: 0; text-align: center; } figcaption { color: #5f5a52; }
  .num { display: inline-block; width: 18px; height: 18px; border-radius: 50%; background: #7b4a2d; color: #fff; text-align: center; line-height: 18px; font-size: 11px; }
  .note { margin-top: 10px; padding: 8px; background: #fff4d6; border-radius: 6px; }
  .plan { break-after: page; }
</style></head><body>
<header><div><h1>${esc(project.name)}</h1><div class="meta">${bi('carpenterSheet')}</div></div>
<div class="meta">${date}<br>${walls.length} ${esc(t('walls', 'en'))} · ${formatLength(project.room.height)} ${esc(t('height', 'en').replace(' (m)', ''))}</div></header>
<section class="plan"><h2>${bi('sheetPlan')}</h2>${planSvg(project, numberOf)}
<h2>${bi('furniture')}</h2>
<table><thead><tr><th>#</th><th>${bi('sheetPiece')}</th><th>${bi('sheetSize')}</th><th>${bi('sheetMaterial')}</th><th>${bi('sheetQty')}</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">⚠️ ${esc(t('checkWithTape', 'en'))}<br><span class="ur" lang="ur" dir="rtl">${esc(t('checkWithTape', 'ur'))}</span></p></section>
${pieces}
</body></html>`;
}
