import * as THREE from 'three';
import { getWalls, type Room } from '@decor/scene';
import { finishMaterial, fixedMaterial } from './materials';

export const WALL_THICKNESS = 0.12;

export interface RoomMeshes {
  group: THREE.Group;
  floor: THREE.Mesh;
  /** One group per wall (slab plus its door leaf / glass), hidden when the camera is behind it. */
  walls: THREE.Group[];
}

/**
 * Build the room: floor polygon, walls extruded to the ceiling height with
 * door and window openings cut out, a door leaf, window glass, and the door
 * swing arc on the floor.
 */
export function buildRoom(room: Room, wallPaint: string, floorFinish: string): RoomMeshes {
  const group = new THREE.Group();

  // Floor: shape in (x, -z), then laid flat so its normal points up.
  const floorShape = new THREE.Shape(room.polygon.map((p) => new THREE.Vector2(p.x, -p.z)));
  const floorGeo = new THREE.ShapeGeometry(floorShape);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, finishMaterial(floorFinish));
  floor.receiveShadow = true;
  floor.userData.kind = 'floor';
  group.add(floor);

  // Outline of the room at floor level, always visible even when walls hide.
  const outlinePts = room.polygon.map((p) => new THREE.Vector3(p.x, 0.003, p.z));
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(outlinePts),
    new THREE.LineBasicMaterial({ color: 0x5b5146 }),
  );
  group.add(outline);

  const wallMat = finishMaterial(wallPaint);
  const t = WALL_THICKNESS;
  const walls: THREE.Group[] = [];

  for (const w of getWalls(room)) {
    const H = room.height;
    const L = w.length;
    const openings = room.openings.filter((o) => o.wallIndex === w.index);
    const doors = openings.filter((o) => o.sill <= 0.001).sort((a, b) => a.offset - b.offset);
    const windows = openings.filter((o) => o.sill > 0.001);

    // Wall outline in wall-local 2D (u along the wall, v up). Doors are
    // notches in the bottom edge; windows are holes. The slab runs past both
    // ends by the wall thickness so corners close.
    const pts: THREE.Vector2[] = [new THREE.Vector2(-t, 0)];
    for (const d of doors) {
      const top = Math.min(d.height, H - 0.05);
      pts.push(new THREE.Vector2(d.offset, 0), new THREE.Vector2(d.offset, top), new THREE.Vector2(d.offset + d.width, top), new THREE.Vector2(d.offset + d.width, 0));
    }
    pts.push(new THREE.Vector2(L + t, 0), new THREE.Vector2(L + t, H), new THREE.Vector2(-t, H));
    const shape = new THREE.Shape(pts);
    for (const win of windows) {
      const top = Math.min(win.sill + win.height, H - 0.05);
      shape.holes.push(
        new THREE.Path([
          new THREE.Vector2(win.offset, win.sill),
          new THREE.Vector2(win.offset + win.width, win.sill),
          new THREE.Vector2(win.offset + win.width, top),
          new THREE.Vector2(win.offset, top),
        ]),
      );
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
    const slab = new THREE.Mesh(geo, wallMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    slab.userData.kind = 'wall';
    slab.userData.wallIndex = w.index;

    // Local X → wall direction, local Z → into the room. Shift outward by
    // the thickness so the inner face sits exactly on the measured line.
    const wallGroup = new THREE.Group();
    wallGroup.position.set(w.a.x - w.inward.x * t, 0, w.a.z - w.inward.z * t);
    wallGroup.rotation.y = Math.atan2(-w.dir.z, w.dir.x);
    wallGroup.add(slab);

    for (const win of windows) {
      const top = Math.min(win.sill + win.height, H - 0.05);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.width, top - win.sill), fixedMaterial('glass'));
      glass.position.set(win.offset + win.width / 2, (win.sill + top) / 2, t / 2);
      wallGroup.add(glass);
    }
    for (const d of doors) {
      // Door leaf open at 70°, hinged on the near edge, swinging into the room.
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(d.width - 0.02, Math.min(d.height, H - 0.05) - 0.01, 0.04), fixedMaterial('doorLeaf'));
      const hinge = new THREE.Group();
      hinge.position.set(d.offset, 0, t);
      hinge.rotation.y = -(70 * Math.PI) / 180;
      leaf.position.set((d.width - 0.02) / 2, leaf.geometry.parameters.height / 2, 0.02);
      leaf.castShadow = true;
      hinge.add(leaf);
      wallGroup.add(hinge);

      // Swing arc on the floor: the area that must stay clear.
      const arcPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * (Math.PI / 2);
        arcPts.push(new THREE.Vector3(d.offset + Math.cos(a) * d.width, 0.004, t + Math.sin(a) * d.width));
      }
      arcPts.push(new THREE.Vector3(d.offset, 0.004, t));
      arcPts.push(arcPts[0].clone());
      const arc = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arcPts),
        new THREE.LineDashedMaterial({ color: 0x8a6d4b, dashSize: 0.06, gapSize: 0.04 }),
      );
      arc.computeLineDistances();
      // The arc stays visible when the wall hides, so add it to the room group.
      arc.applyMatrix4(new THREE.Matrix4().compose(wallGroup.position, new THREE.Quaternion().setFromEuler(wallGroup.rotation), new THREE.Vector3(1, 1, 1)));
      group.add(arc);
    }

    wallGroup.userData.centre = new THREE.Vector3((w.a.x + w.b.x) / 2, H / 2, (w.a.z + w.b.z) / 2);
    wallGroup.userData.inward = new THREE.Vector3(w.inward.x, 0, w.inward.z);
    walls.push(wallGroup);
    group.add(wallGroup);
  }

  return { group, floor, walls };
}
