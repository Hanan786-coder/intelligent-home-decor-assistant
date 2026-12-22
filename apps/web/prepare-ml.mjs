import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const dist = dirname(createRequire(import.meta.url).resolve('onnxruntime-web/wasm'));
mkdirSync('public/ort', { recursive: true });
for (const name of ['ort.wasm.min.js', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) {
  copyFileSync(join(dist, name), join('public/ort', name));
}
