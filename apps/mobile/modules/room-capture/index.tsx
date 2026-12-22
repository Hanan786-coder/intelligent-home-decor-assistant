import { forwardRef, type ComponentType, type Ref } from 'react';
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ViewProps } from 'react-native';

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface FrameState {
  surfaceType?: 'floor' | 'wall' | 'door' | 'window' | '';
  rectangle?: boolean;
  wallCount?: number;
  openings?: Omit<import('@decor/scene').Opening,'id'>[];
  tracking: 'tracking' | 'paused' | 'stopped';
  reason: 'none' | 'bad_state' | 'insufficient_light' | 'excessive_motion' | 'insufficient_features' | 'camera_unavailable';
  floorFound: boolean;
  guidance?: 'angle' | 'range' | 'map' | 'steady' | 'edge' | 'level' | '';
  hit: boolean;
  cornerCount: number;
  /** Tapped corners projected to the screen, in dp. */
  corners: ScreenPoint[];
  /** Metres from the last corner to the aiming dot, or -1. */
  liveDistance: number;
  /** "", "unsupported" or "camera_unavailable". */
  error: string;
}

export interface RoomCaptureViewHandle {
  useRectangle(): Promise<number>;
  addCorner(): Promise<number>;
  undoCorner(): Promise<number>;
  resetCorners(): Promise<number>;
  getCorners(): Promise<{ x: number; z: number }[]>;
}

export interface RoomCaptureViewProps extends ViewProps {
  ceiling?: boolean;
  onFrameState?: (e: { nativeEvent: FrameState }) => void;
}

interface RoomCaptureModule {
  pickFurniture(): Promise<{aspect:number;red:number;green:number;blue:number} | null>;
  sound(warning: boolean): Promise<boolean>;
  checkAvailability(): Promise<'ready' | 'needs_install' | 'unsupported' | 'checking'>;
  requestInstall(): Promise<string>;
}

/**
 * Null in Expo Go, which can't load custom native code. The rest of the app
 * keeps working there; only scanning needs the development build.
 */
export const RoomCapture = requireOptionalNativeModule<RoomCaptureModule>('RoomCapture');

let NativeView: ComponentType<RoomCaptureViewProps & { ref?: Ref<RoomCaptureViewHandle> }> | null = null;

export const RoomCaptureView = forwardRef<RoomCaptureViewHandle, RoomCaptureViewProps>(function RoomCaptureView(props, ref) {
  if (!NativeView) NativeView = requireNativeView('RoomCapture');
  const V = NativeView;
  return <V {...props} ref={ref} />;
});
