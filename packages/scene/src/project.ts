import { getEntry } from './catalog';
import { makeId, rectRoom } from './room';
import type { PlacedItem, Project, Room } from './types';

export function createProject(name: string, room: Room): Project {
  const now = Date.now();
  return {
    id: makeId('p'),
    name,
    room,
    items: [],
    wallPaint: 'paint-offwhite',
    floorFinish: 'floor-marble',
    createdAt: now,
    updatedAt: now,
  };
}

export function newItem(catalogId: string, x: number, z: number, rotation = 0): PlacedItem {
  const e = getEntry(catalogId);
  return { id: makeId('i'), catalogId, x, z, rotation, finish: e.defaultFinish, fabric: e.defaultFabric };
}

/** A furnished 4.5 m × 3.6 m drawing room, used as a demo and in tests. */
export function demoProject(): Project {
  const p = createProject('Demo drawing room', rectRoom(4.5, 3.6, 2.9));
  p.id = 'demo';
  p.wallPaint = 'paint-beige';
  p.items = [
    { ...newItem('sofa-3', 2.4, 3.6 - 0.46, Math.PI), id: 'demo-sofa' },
    { ...newItem('rug', 2.4, 2.1), id: 'demo-rug' },
    { ...newItem('coffee-table', 2.4, 2.25), id: 'demo-table' },
    { ...newItem('armchair', 4.5 - 0.42, 1.9, -Math.PI / 2), id: 'demo-chair' },
    { ...newItem('tv-unit', 2.85, 0.235, 0), id: 'demo-tv' },
  ];
  return p;
}

// ---------- Share-link encoding ----------
// The whole design fits in the URL fragment (after #), which browsers never
// send to the server. Numbers are rounded to millimetres to keep links short.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8Encode(s: string): number[] {
  const out: number[] = [];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function utf8Decode(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let c: number;
    if (b < 0x80) c = b;
    else if (b < 0xe0) c = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) c = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else c = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    s += String.fromCodePoint(c);
  }
  return s;
}

function base64url(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) s += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) s += B64[n & 63];
  }
  return s;
}

function fromBase64url(s: string): number[] {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('Invalid share link');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return out;
}

const mm = (n: number) => Math.round(n * 1000) / 1000;

export function encodeProject(p: Project): string {
  const compact = {
    v: 1,
    n: p.name,
    w: p.wallPaint,
    f: p.floorFinish,
    r: {
      p: p.room.polygon.map((q) => [mm(q.x), mm(q.z)]),
      h: mm(p.room.height),
      o: p.room.openings.map((o) => [o.kind === 'door' ? 0 : 1, o.wallIndex, mm(o.offset), mm(o.width), mm(o.height), mm(o.sill)]),
    },
    i: p.items.map((it) => [it.catalogId, mm(it.x), mm(it.z), mm(it.rotation), it.finish, it.fabric ?? '']),
  };
  return base64url(utf8Encode(JSON.stringify(compact)));
}

export function decodeProject(s: string, id = 'shared'): Project {
  const c = JSON.parse(utf8Decode(fromBase64url(s)));
  if (c.v !== 1) throw new Error('Unsupported share link version');
  const room: Room = {
    polygon: c.r.p.map(([x, z]: number[]) => ({ x, z })),
    height: c.r.h,
    openings: c.r.o.map((o: number[], idx: number) => ({
      id: `o${idx}`,
      kind: o[0] === 0 ? 'door' : 'window',
      wallIndex: o[1],
      offset: o[2],
      width: o[3],
      height: o[4],
      sill: o[5],
    })),
  };
  const items: PlacedItem[] = c.i.map((it: [string, number, number, number, string, string], idx: number) => ({
    id: `i${idx}`,
    catalogId: it[0],
    x: it[1],
    z: it[2],
    rotation: it[3],
    finish: it[4],
    fabric: it[5] || undefined,
  }));
  return { id, name: c.n, room, items, wallPaint: c.w, floorFinish: c.f, createdAt: 0, updatedAt: 0 };
}
