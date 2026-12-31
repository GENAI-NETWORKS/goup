import * as ort from "onnxruntime-web/wasm";

type Box = { x: number; y: number; w: number; h: number; score: number; cls: number; index: number };
export type YoloObservation = { persons: number; phone: boolean; bodyStraight: boolean | null };
type Request = { type: "init" } | { type: "frame"; bitmap: ImageBitmap };
const worker = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void;
  postMessage: (message: unknown) => void;
  location: Location;
};
let detector: ort.InferenceSession | undefined;
let pose: ort.InferenceSession | undefined;
const canvas = new OffscreenCanvas(640, 640);
const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

function overlap(a: Box, b: Box) {
  const w = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2));
  const h = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
  return w * h / Math.max(1, a.w * a.h + b.w * b.h - w * h);
}

function boxes(output: ort.Tensor, isPose: boolean): Box[] {
  const [batch, channels, anchors] = output.dims;
  if (batch !== 1 || channels !== (isPose ? 56 : 84) || !anchors || !(output.data instanceof Float32Array)) {
    throw new Error("Unexpected YOLO26 output shape.");
  }
  const data = output.data;
  const candidates: Box[] = [];
  for (let i = 0; i < anchors; i++) {
    let cls = 0, score = data[4 * anchors + i];
    if (!isPose) {
      for (let c = 1; c < 80; c++) {
        if (data[(4 + c) * anchors + i] > score) { score = data[(4 + c) * anchors + i]; cls = c; }
      }
    }
    if (score < 0.45 || (cls !== 0 && cls !== 67)) continue;
    const w = data[2 * anchors + i], h = data[3 * anchors + i];
    if (w <= 0 || h <= 0) continue;
    candidates.push({ x: data[i], y: data[anchors + i], w, h, score, cls, index: i });
  }
  candidates.sort((a, b) => b.score - a.score);
  const kept: Box[] = [];
  for (const candidate of candidates.slice(0, 100)) {
    if (!kept.some(b => b.cls === candidate.cls && overlap(b, candidate) > 0.5)) kept.push(candidate);
  }
  return kept;
}

async function observe(bitmap: ImageBitmap): Promise<YoloObservation> {
  if (!detector || !pose) throw new Error("YOLO26 models are not loaded.");
  const scale = Math.min(640 / bitmap.width, 640 / bitmap.height);
  const w = bitmap.width * scale, h = bitmap.height * scale;
  ctx.fillStyle = "rgb(114,114,114)";
  ctx.fillRect(0, 0, 640, 640);
  ctx.drawImage(bitmap, (640 - w) / 2, (640 - h) / 2, w, h);
  const pixels = ctx.getImageData(0, 0, 640, 640).data;
  const values = new Float32Array(3 * 640 * 640);
  const plane = 640 * 640;
  for (let i = 0; i < plane; i++) {
    values[i] = pixels[4 * i] / 255;
    values[plane + i] = pixels[4 * i + 1] / 255;
    values[2 * plane + i] = pixels[4 * i + 2] / 255;
  }
  const input = new ort.Tensor("float32", values, [1, 3, 640, 640]);
  const detected = await detector.run({ [detector.inputNames[0]]: input });
  const posed = await pose.run({ [pose.inputNames[0]]: input });
  const detection = boxes(detected[detector.outputNames[0]], false);
  const poseOutput = posed[pose.outputNames[0]];
  const people = boxes(poseOutput, true);
  let bodyStraight: boolean | null = null;
  if (people.length && poseOutput.data instanceof Float32Array) {
    const anchors = poseOutput.dims[2], index = people[0].index, data = poseOutput.data;
    const point = (k: number) => ({
      x: data[(5 + 3 * k) * anchors + index],
      y: data[(6 + 3 * k) * anchors + index],
      confidence: data[(7 + 3 * k) * anchors + index]
    });
    const nose = point(0), left = point(5), right = point(6);
    const width = Math.hypot(left.x - right.x, left.y - right.y);
    if (Math.min(nose.confidence, left.confidence, right.confidence) > 0.5 && width > 12) {
      const tilt = Math.abs(Math.atan2(left.y - right.y, Math.abs(left.x - right.x))) * 180 / Math.PI;
      const offset = Math.abs(nose.x - (left.x + right.x) / 2) / width;
      bodyStraight = tilt < 22 && offset < 0.38;
    }
  }
  return {
    persons: Math.max(people.length, detection.filter(b => b.cls === 0).length),
    phone: detection.some(b => b.cls === 67),
    bodyStraight
  };
}

worker.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = new URL("/vision/onnx/", worker.location.origin).href;
      const base = new URL("/vision/yolo26/", worker.location.origin).href;
      detector = await ort.InferenceSession.create(base + "yolo26n.onnx", { executionProviders: ["wasm"] });
      pose = await ort.InferenceSession.create(base + "yolo26n-pose.onnx", { executionProviders: ["wasm"] });
      worker.postMessage({ type: "ready" });
    } else {
      try { worker.postMessage({ type: "observation", value: await observe(data.bitmap) }); }
      finally { data.bitmap.close(); }
    }
  } catch (error) {
    worker.postMessage({ type: "error", message: error instanceof Error ? error.message : "YOLO26 inference failed." });
  }
};
