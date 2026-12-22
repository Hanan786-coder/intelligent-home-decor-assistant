type Runtime = typeof import('onnxruntime-web');
const weights = 'https://huggingface.co/Xenova/segformer-b0-finetuned-ade-512-512/resolve/d3e5499fa8701ff0453ca940a8dfeae39b2f1504/onnx/model_quantized.onnx';
const labels: Record<number, [string, string]> = {
  0: ['Wall', '#f29b54'], 3: ['Floor', '#43cfa9'], 5: ['Ceiling', '#b9b3ff'],
  7: ['Bed', '#dd5886'], 8: ['Window', '#51acff'], 10: ['Cabinet', '#cc80ed'],
  14: ['Door', '#ffd02a'], 15: ['Table', '#ff6055'], 19: ['Chair', '#95d468'],
  23: ['Sofa', '#fe8a9d'], 28: ['Rug', '#7097dc'], 35: ['Wardrobe', '#bf884b']
};

async function load() {
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/ort/ort.wasm.min.js';
    script.onload = () => resolve();
    script.onerror = () => reject(Error('Unable to load the inference runtime.'));
    document.head.append(script);
  });
  const ort = (window as Window & { ort?: Runtime }).ort;
  if (!ort) throw Error('Inference runtime unavailable.');
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = location.origin + '/ort/';
  const response = await fetch(weights, { cache: 'force-cache', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw Error('Model download failed. Check the connection and retry.');
  const session = await ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ['wasm'] });
  return { ort, session };
}
let model: ReturnType<typeof load> | undefined;

export async function segment(source: HTMLCanvasElement, output: HTMLCanvasElement) {
  model ??= load().catch(e => { model = undefined; throw e; });
  const { ort, session } = await model;
  const input = document.createElement('canvas');
  input.width = input.height = 512;
  const ctx = input.getContext('2d')!;
  ctx.drawImage(source, 0, 0, 512, 512);
  const pixels = ctx.getImageData(0, 0, 512, 512).data;
  const size = 512 * 512;
  const data = new Float32Array(3 * size);
  const mean = [.485, .456, .406], std = [.229, .224, .225];
  for (let c = 0; c < 3; c++) for (let i = 0; i < size; i++)
    data[c * size + i] = (pixels[4 * i + c] / 255 - mean[c]) / std[c];

  const result = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', data, [1,3,512,512]) });
  const logits = result[session.outputNames[0]];
  const [, classes, h, w] = logits.dims;
  const scores = logits.data as Float32Array;
  const counts = new Map<number, number>();
  input.width = w;
  input.height = h;
  const mask = ctx.createImageData(w,h);
  for (let i = 0; i < w*h; i++) {
    let best = 0;
    for (let c = 1; c < classes; c++)
      if (scores[c*w*h+i] > scores[best*w*h+i]) best = c;
    if (!labels[best]) continue;
    const rgb = parseInt(labels[best][1].slice(1),16);
    mask.data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 145], 4*i);
    counts.set(best, (counts.get(best) ?? 0) + 1);
  }
  logits.dispose();
  ctx.putImageData(mask,0,0);
  output.width = source.width;
  output.height = source.height;
  const draw = output.getContext('2d')!;
  draw.drawImage(source,0,0);
  draw.drawImage(input,0,0,output.width,output.height);
  return [...counts].sort((a,b) => b[1]-a[1]).map(([id,n]) => ({
    name: labels[id][0], color: labels[id][1], percent: (100*n/(w*h)).toFixed(1)
  }));
}
