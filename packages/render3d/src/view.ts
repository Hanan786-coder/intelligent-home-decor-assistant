import * as THREE from 'three';
import {
  centroid,
  findEntry,
  statusByItem,
  wallMeasurements,
  type Issue,
  type Measurement,
  type Project,
  type Suggestion,
  type Vec2,
} from '@decor/scene';
import { buildFurniture } from './furniture';
import { buildMeasureLines, createZone, setZone, ZONE_COLORS } from './overlays';
import { buildRoom, type RoomMeshes } from './room';

export interface ViewState {
  lighting?: 'day' | 'dusk' | 'morning';
  project: Project;
  issues: Issue[];
  selectedId: string | null;
  /** Ghost spots for the piece being placed. */
  suggestions?: Suggestion[];
  suggestionFor?: string | null;
  /** Show piece-to-wall measurement lines for the selected piece. */
  measurements?: boolean;
}

export interface ScreenLabel {
  x: number;
  y: number;
  text: string;
}

export interface SurfaceHit {
  point: { x: number; y: number; z: number };
  itemId: string | null;
}

type Zone = ReturnType<typeof createZone>;

/**
 * The 3D design view shared by the phone app and the web viewer. The host
 * creates the THREE.WebGLRenderer (on an expo-gl context or a browser
 * canvas) and feeds pointer input in pixels; this class owns the scene,
 * camera, picking and overlays.
 */
export class DesignView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
  private width = 1;
  private height = 1;

  private roomMeshes: RoomMeshes | null = null;
  private roomKey: unknown[] = [];
  private items = new Map<string, { key: string; group: THREE.Group }>();
  private itemsGroup = new THREE.Group();
  private zones: Zone[] = [];
  private zonesGroup = new THREE.Group();
  private measureLine: THREE.LineSegments | null = null;
  private measurements: Measurement[] = [];
  private sun: THREE.DirectionalLight;
  private raycaster = new THREE.Raycaster();
  private state: ViewState | null = null;

  // Orbit camera
  private target = new THREE.Vector3();
  private radius = 8;
  private theta = Math.PI * 0.85;
  private phi = 0.95;
  private homeRadius = 8;

  constructor(private renderer: THREE.WebGLRenderer, opts: { shadows?: boolean } = {}) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = opts.shadows ?? true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.background = new THREE.Color('#ece7df');
    this.scene.add(new THREE.HemisphereLight(0xfff7ec, 0x8a7d6e, 1.4));
    this.sun = new THREE.DirectionalLight(0xffffff, 1.8);
    this.sun.castShadow = renderer.shadowMap.enabled;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.itemsGroup, this.zonesGroup);
  }

  setSize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
  }

  update(state: ViewState) {
    const prev = this.state;
    this.state = state;
    const p = state.project;
    const key = [p.room, p.wallPaint, p.floorFinish];
    if (!this.roomMeshes || key.some((k, i) => k !== this.roomKey[i])) {
      this.rebuildRoom(prev?.project.room !== p.room || !this.roomMeshes);
      this.roomKey = key;
    }
    const dusk = state.lighting === 'dusk';
    this.sun.color.set(dusk ? 0xffb678 : state.lighting === 'morning' ? 0xffe0b5 : 0xffffff);
    this.sun.intensity = dusk ? 1.2 : 1.8;
    const centre = this.sun.target.position;
    this.sun.position.x = centre.x + (state.lighting === 'morning' ? -1 : 1) * Math.abs(this.sun.position.x - centre.x);
    this.sun.position.y = p.room.height * (dusk ? 0.9 : 2.2);
    this.syncItems();
    this.syncOverlays();
  }

  private rebuildRoom(reframe: boolean) {
    const p = this.state!.project;
    if (this.roomMeshes) {
      this.scene.remove(this.roomMeshes.group);
      disposeGroup(this.roomMeshes.group);
    }
    this.roomMeshes = buildRoom(p.room, p.wallPaint, p.floorFinish);
    this.scene.add(this.roomMeshes.group);

    // Fit the light's shadow camera to the room.
    const c = centroid(p.room.polygon);
    const xs = p.room.polygon.map((q) => q.x);
    const zs = p.room.polygon.map((q) => q.z);
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    this.sun.position.set(c.x + extent * 0.4, p.room.height * 2.2, c.z + extent * 0.6);
    this.sun.target.position.set(c.x, 0, c.z);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -extent;
    cam.right = cam.top = extent;
    cam.near = 0.1;
    cam.far = p.room.height * 6 + extent * 2;
    cam.updateProjectionMatrix();

    if (reframe) {
      this.target.set(c.x, 0.6, c.z);
      this.homeRadius = extent * 1.25 + 2.5;
      this.resetCamera();
    }
  }

  private syncItems() {
    const { project } = this.state!;
    const seen = new Set<string>();
    for (const it of project.items) {
      const entry = findEntry(it.catalogId);
      if (!entry) continue;
      seen.add(it.id);
      const key = `${it.catalogId}|${it.finish}|${it.fabric ?? ''}`;
      let rec = this.items.get(it.id);
      if (!rec || rec.key !== key) {
        if (rec) this.itemsGroup.remove(rec.group);
        const group = buildFurniture(entry, it.finish, it.fabric);
        group.traverse((o) => (o.userData.itemId = it.id));
        group.userData.flat = !!entry.flat;
        rec = { key, group };
        this.items.set(it.id, rec);
        this.itemsGroup.add(group);
      }
      rec.group.position.set(it.x, 0, it.z);
      rec.group.rotation.set(0, it.rotation, 0);
    }
    for (const [id, rec] of this.items) {
      if (!seen.has(id)) {
        this.itemsGroup.remove(rec.group);
        this.items.delete(id);
      }
    }
  }

  private zone(i: number): Zone {
    while (this.zones.length <= i) {
      const z = createZone();
      this.zones.push(z);
      this.zonesGroup.add(z);
    }
    return this.zones[i];
  }

  private syncOverlays() {
    const { project, issues, selectedId, suggestions, suggestionFor, measurements } = this.state!;
    const status = statusByItem(issues);
    let n = 0;
    for (const it of project.items) {
      const entry = findEntry(it.catalogId);
      if (!entry) continue;
      const st = status.get(it.id);
      if (it.id !== selectedId && !st) continue;
      const color = st === 'error' ? ZONE_COLORS.error : st === 'warning' ? ZONE_COLORS.warning : ZONE_COLORS.ok;
      setZone(this.zone(n++), it.x, it.z, it.rotation, entry.width, entry.depth, color, st === 'error', it.id === selectedId ? 1 : 0.7);
    }
    const sEntry = suggestionFor ? findEntry(suggestionFor) : undefined;
    if (sEntry && suggestions) {
      for (const s of suggestions) {
        setZone(this.zone(n++), s.x, s.z, s.rotation, sEntry.width, sEntry.depth, ZONE_COLORS.suggestion, false, 0.9);
      }
    }
    this.zones.forEach((z, i) => (z.visible = i < n));

    if (this.measureLine) {
      this.scene.remove(this.measureLine);
      this.measureLine.geometry.dispose();
      this.measureLine = null;
    }
    this.measurements = [];
    const sel = selectedId ? project.items.find((i) => i.id === selectedId) : undefined;
    const selEntry = sel ? findEntry(sel.catalogId) : undefined;
    if (measurements !== false && sel && selEntry && !selEntry.flat) {
      this.measurements = wallMeasurements(project.room.polygon, sel, selEntry);
      this.measureLine = buildMeasureLines(this.measurements);
      this.scene.add(this.measureLine);
    }
  }

  // ---------- Camera ----------

  resetCamera() {
    this.radius = this.homeRadius;
    this.theta = Math.PI * 0.85;
    this.phi = 0.95;
    this.applyCamera();
  }

  /** Drag in pixels: horizontal turns around the room, vertical tilts. */
  orbit(dx: number, dy: number) {
    this.theta -= (dx / this.width) * Math.PI * 1.5;
    this.phi = Math.min(1.45, Math.max(0.12, this.phi - (dy / this.height) * Math.PI));
    this.applyCamera();
  }

  /** factor > 1 zooms in. */
  zoom(factor: number) {
    this.radius = Math.min(this.homeRadius * 2.5, Math.max(1.2, this.radius / factor));
    this.applyCamera();
  }

  /** Move the orbit centre across the floor, in pixels. */
  pan(dx: number, dy: number) {
    const s = (this.radius * 1.2) / this.height;
    const right = new THREE.Vector3(Math.cos(this.theta), 0, -Math.sin(this.theta));
    const forward = new THREE.Vector3(-Math.sin(this.theta), 0, -Math.cos(this.theta));
    this.target.addScaledVector(right, -dx * s).addScaledVector(forward, dy * s);
    this.applyCamera();
  }

  /** Look straight down at the room (plan view). */
  topView() {
    // θ = 0 puts +X to the right and +Z down the screen, like a drawn plan.
    this.phi = 0.12;
    this.theta = 0;
    this.applyCamera();
  }

  private applyCamera() {
    const sp = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sp * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sp * Math.cos(this.theta),
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  // ---------- Frame ----------

  render(timeMs = 0) {
    const t = timeMs / 1000;
    for (const z of this.zones) z.material.uniforms.uTime.value = t;
    // Dollhouse view: hide walls between the camera and the room.
    if (this.roomMeshes) {
      for (const w of this.roomMeshes.walls) {
        const toCam = this.camera.position.clone().sub(w.userData.centre as THREE.Vector3);
        // From straight above every wall is shown, so the plan reads as a closed room.
        w.visible = this.phi < 0.2 || toCam.dot(w.userData.inward as THREE.Vector3) > 0;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  // ---------- Picking ----------

  private ray(x: number, y: number) {
    const ndc = new THREE.Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster;
  }

  /** The piece under the pointer. Solid pieces win over rugs. */
  pickItem(x: number, y: number): string | null {
    const hits = this.ray(x, y).intersectObject(this.itemsGroup, true);
    const solid = hits.find((h) => !isFlat(h.object));
    return ((solid ?? hits[0])?.object.userData.itemId as string | undefined) ?? null;
  }

  /** Where the pointer meets the floor plane (y = 0). */
  pickFloor(x: number, y: number): Vec2 | null {
    const p = new THREE.Vector3();
    const hit = this.ray(x, y).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    return hit ? { x: p.x, z: p.z } : null;
  }

  /** Any visible surface (furniture, wall or floor), for pinning comments. */
  pickSurface(x: number, y: number): SurfaceHit | null {
    const targets: THREE.Object3D[] = [this.itemsGroup];
    if (this.roomMeshes) targets.push(this.roomMeshes.group);
    const hits = this.ray(x, y).intersectObjects(targets, true).filter((h) => isVisible(h.object) && (h.object as THREE.Mesh).isMesh);
    const h = hits[0];
    if (!h) return null;
    return { point: { x: h.point.x, y: h.point.y, z: h.point.z }, itemId: (h.object.userData.itemId as string) ?? null };
  }

  /** Project a world point to pixels. `visible` is false when it is behind the camera. */
  toScreen(p: { x: number; y: number; z: number }): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height, visible: v.z < 1 && v.z > -1 };
  }

  /** Labels (in pixels) for the measurement lines, e.g. "1.24 m". */
  measurementLabels(): ScreenLabel[] {
    return this.measurements.map((m) => {
      const s = this.toScreen({ x: (m.from.x + m.to.x) / 2, y: 0.03, z: (m.from.z + m.to.z) / 2 });
      return { x: s.x, y: s.y, text: `${m.length.toFixed(2)} m` };
    });
  }

  dispose() {
    if (this.roomMeshes) disposeGroup(this.roomMeshes.group);
    this.renderer.dispose();
  }
}

function isFlat(o: THREE.Object3D): boolean {
  let p: THREE.Object3D | null = o;
  while (p) {
    if (p.userData.flat !== undefined) return !!p.userData.flat;
    p = p.parent;
  }
  return false;
}

function isVisible(o: THREE.Object3D): boolean {
  let p: THREE.Object3D | null = o;
  while (p) {
    if (!p.visible) return false;
    p = p.parent;
  }
  return true;
}

/** Free a room group's GPU buffers. Finish materials are cached and shared, so only line materials go. */
function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh | THREE.Line;
    if (m.geometry) m.geometry.dispose();
    if ((m as THREE.Line).isLine) (m.material as THREE.Material).dispose();
  });
}
