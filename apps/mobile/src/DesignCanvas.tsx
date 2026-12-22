import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import type * as THREE from 'three';
import { PanResponder, PixelRatio, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { DesignView, type ScreenLabel, type ViewState } from '@decor/render3d';
import { createExpoRenderer } from './three-expo';

export interface DesignCanvasHandle {
  resetCamera(): void;
  topView(): void;
}

interface Props {
  state: ViewState;
  /** Tap on a piece (id) or on empty space (null). */
  onSelect(id: string | null): void;
  /** Called while dragging (final = false) and once on release (final = true). */
  onMoveItem(id: string, x: number, z: number, final: boolean): void;
  onDragStart?(id: string): void;
  shadows?: boolean;
  /** Clients' comments, drawn as numbered pins at their 3D points. */
  pins?: CanvasPin[];
}

export interface CanvasPin {
  id: string;
  n: number;
  point: { x: number; y: number; z: number };
  active?: boolean;
}

/** Movement under this many dp still counts as a tap. */
const TAP_SLOP = 8;

type Gesture =
  | { mode: 'none' }
  | { mode: 'orbit'; lastX: number; lastY: number; moved: number; tapItem: string | null }
  | { mode: 'drag'; id: string; dx: number; dz: number; moved: number }
  | { mode: 'pinch'; dist: number; midX: number; midY: number };

function touchDistance(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * The 3D view on the phone: expo-gl surface + shared DesignView, with touch
 * gestures — one finger on a piece drags it across the floor, one finger on
 * empty space orbits, two fingers pinch to zoom and move to pan.
 */
export const DesignCanvas = forwardRef<DesignCanvasHandle, Props>(function DesignCanvas(
  { state, onSelect, onMoveItem, onDragStart, shadows = true, pins = [] },
  ref,
) {
  const viewRef = useRef<DesignView | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const glRef = useRef<ExpoWebGLRenderingContext | null>(null);
  const size = useRef({ w: 1, h: 1 });
  const gesture = useRef<Gesture>({ mode: 'none' });
  const stateRef = useRef(state);
  stateRef.current = state;
  const callbacks = useRef({ onSelect, onMoveItem, onDragStart });
  callbacks.current = { onSelect, onMoveItem, onDragStart };
  const [labels, setLabels] = useState<ScreenLabel[]>([]);
  const [pinPos, setPinPos] = useState<(CanvasPin & { x: number; y: number; visible: boolean })[]>([]);
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const frame = useRef<number | null>(null);

  const refreshLabels = () => {
    const v = viewRef.current;
    if (!v) return;
    setLabels(v.measurementLabels());
    setPinPos(pinsRef.current.map((p) => ({ ...p, ...v.toScreen(p.point) })));
  };

  useImperativeHandle(ref, () => ({
    resetCamera() {
      viewRef.current?.resetCamera();
      refreshLabels();
    },
    topView() {
      viewRef.current?.topView();
      refreshLabels();
    },
  }));

  useEffect(() => {
    viewRef.current?.update(state);
    refreshLabels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pins]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      viewRef.current?.dispose();
      viewRef.current = null;
    },
    [],
  );

  /**
   * Layout is in dp, the GL buffer in pixels. The GL context can be created
   * before the first layout pass, so fall back to the screen density until
   * a real width is known, and recompute on every layout.
   */
  const applySize = () => {
    const renderer = rendererRef.current;
    const gl = glRef.current;
    const view = viewRef.current;
    if (!renderer || !gl || !view) return;
    const { w, h } = size.current;
    const known = w > 1 && h > 1;
    renderer.setPixelRatio(known ? gl.drawingBufferWidth / w : PixelRatio.get());
    view.setSize(known ? w : gl.drawingBufferWidth / PixelRatio.get(), known ? h : gl.drawingBufferHeight / PixelRatio.get());
  };

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    const renderer = createExpoRenderer(gl);
    rendererRef.current = renderer;
    glRef.current = gl;
    const view = new DesignView(renderer, { shadows });
    viewRef.current = view;
    applySize();
    view.update(stateRef.current);
    refreshLabels();
    let lastRender = -Infinity;
    const loop = (t: number) => {
      if (!viewRef.current) return;
      if (!shadows && t-lastRender < 31) {
        frame.current = requestAnimationFrame(loop);
        return;
      }
      lastRender = t;
      view.render(t);
      gl.endFrameEXP();
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    size.current = { w: width, h: height };
    applySize();
    refreshLabels();
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const view = viewRef.current;
          if (!view) return;
          const { locationX: x, locationY: y } = e.nativeEvent;
          const id = view.pickItem(x, y);
          const st = stateRef.current;
          // Only the selected piece drags, so a stray touch doesn't move furniture.
          if (id && id === st.selectedId) {
            const it = st.project.items.find((i) => i.id === id);
            const floor = view.pickFloor(x, y);
            if (it && floor) {
              gesture.current = { mode: 'drag', id, dx: it.x - floor.x, dz: it.z - floor.z, moved: 0 };
              callbacks.current.onDragStart?.(id);
              return;
            }
          }
          gesture.current = { mode: 'orbit', lastX: x, lastY: y, moved: 0, tapItem: id };
        },
        onPanResponderMove: (e, g) => {
          const view = viewRef.current;
          if (!view) return;
          const touches = e.nativeEvent.touches;
          const cur = gesture.current;
          if (touches.length >= 2) {
            const dist = touchDistance(e);
            const midX = (touches[0].pageX + touches[1].pageX) / 2;
            const midY = (touches[0].pageY + touches[1].pageY) / 2;
            if (cur.mode === 'pinch') {
              view.zoom(dist / cur.dist);
              view.pan(midX - cur.midX, midY - cur.midY);
            } else if (cur.mode === 'drag') {
              // A second finger ends the drag where the piece is now.
              const it = stateRef.current.project.items.find((i) => i.id === cur.id);
              if (it) callbacks.current.onMoveItem(cur.id, it.x, it.z, true);
            }
            gesture.current = { mode: 'pinch', dist, midX, midY };
            refreshLabels();
            return;
          }
          const { locationX: x, locationY: y } = e.nativeEvent;
          if (cur.mode === 'drag') {
            const floor = view.pickFloor(x, y);
            if (floor) callbacks.current.onMoveItem(cur.id, floor.x + cur.dx, floor.z + cur.dz, false);
            cur.moved = Math.max(cur.moved, Math.hypot(g.dx, g.dy));
          } else if (cur.mode === 'orbit') {
            view.orbit(x - cur.lastX, y - cur.lastY);
            cur.lastX = x;
            cur.lastY = y;
            cur.moved = Math.max(cur.moved, Math.hypot(g.dx, g.dy));
            refreshLabels();
          }
        },
        onPanResponderRelease: () => {
          const cur = gesture.current;
          if (cur.mode === 'drag') {
            const it = stateRef.current.project.items.find((i) => i.id === cur.id);
            if (it) callbacks.current.onMoveItem(cur.id, it.x, it.z, true);
          } else if (cur.mode === 'orbit' && cur.moved < TAP_SLOP) {
            callbacks.current.onSelect(cur.tapItem);
          }
          gesture.current = { mode: 'none' };
        },
        onPanResponderTerminate: () => {
          const cur = gesture.current;
          if (cur.mode === 'drag') {
            const it = stateRef.current.project.items.find((i) => i.id === cur.id);
            if (it) callbacks.current.onMoveItem(cur.id, it.x, it.z, true);
          }
          gesture.current = { mode: 'none' };
        },
      }),
    [],
  );

  return (
    <View style={styles.fill} onLayout={onLayout}>
      <View style={styles.fill} {...responder.panHandlers}>
        <GLView style={styles.fill} onContextCreate={onContextCreate} />
      </View>
      {pinPos.map((p) =>
        p.visible ? (
          <View key={p.id} pointerEvents="none" style={[styles.pin, p.active && styles.pinActive, { left: p.x - 14, top: p.y - 34 }]}>
            <Text style={styles.pinText}>{p.n}</Text>
          </View>
        ) : null,
      )}
      {labels.map((l, i) => (
        <View key={i} pointerEvents="none" style={[styles.label, { left: l.x - 32, top: l.y - 12 }]}>
          <Text style={styles.labelText}>{l.text}</Text>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, direction: 'ltr' },
  label: {
    position: 'absolute',
    width: 64,
    alignItems: 'center',
    backgroundColor: '#1f4fa8',
    borderRadius: 6,
    paddingVertical: 2,
  },
  labelText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  pin: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1f4fa8',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActive: { backgroundColor: '#7b4a2d' },
  pinText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
