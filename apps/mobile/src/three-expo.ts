import * as THREE from 'three';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

/**
 * Create a three.js renderer on an expo-gl context (OpenGL ES 3 on Android).
 *
 * Three.js expects a browser canvas, so we pass a minimal stand-in. It also
 * rejects anything that looks like a WebGL1 context, and some expo-gl builds
 * register the context class under that global name, so the check is
 * bypassed while the renderer is constructed. This is the same set of
 * patches React Three Fiber applies on native.
 */
export function createExpoRenderer(gl: ExpoWebGLRenderingContext): THREE.WebGLRenderer {
  const width = gl.drawingBufferWidth;
  const height = gl.drawingBufferHeight;
  const canvas = {
    width,
    height,
    style: {},
    clientWidth: width,
    clientHeight: height,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;

  // expo-gl doesn't support every pixelStorei parameter; ignore the rest
  // instead of logging an error for each texture.
  const pixelStorei = gl.pixelStorei.bind(gl);
  gl.pixelStorei = (pname: number, param: number | boolean) => {
    if (pname === gl.UNPACK_FLIP_Y_WEBGL || pname === gl.UNPACK_ALIGNMENT) pixelStorei(pname, param as number);
  };
  if (typeof (gl as { getContextAttributes?: unknown }).getContextAttributes !== 'function') {
    (gl as unknown as { getContextAttributes: () => WebGLContextAttributes }).getContextAttributes = () => ({ alpha: true, antialias: false, depth: true, stencil: false });
  }

  const g = globalThis as { WebGLRenderingContext?: unknown };
  const saved = g.WebGLRenderingContext;
  g.WebGLRenderingContext = undefined;
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGL2RenderingContext, antialias: false });
    renderer.setPixelRatio(1);
    return renderer;
  } finally {
    g.WebGLRenderingContext = saved;
  }
}
