import { mkdir, copyFile, readdir, writeFile, access } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve("apps/web/public/vision");
await mkdir(resolve(root, "wasm"), { recursive: true });
const wasm = resolve("node_modules/@mediapipe/tasks-vision/wasm");
for (const file of await readdir(wasm)) await copyFile(resolve(wasm, file), resolve(root, "wasm", file));
await mkdir(resolve(root, "onnx"), { recursive: true });
const onnx = resolve("node_modules/onnxruntime-web/dist");
for (const file of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  await copyFile(resolve(onnx, file), resolve(root, "onnx", file));
}
const models = [
  ["face_landmarker.task", "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"],
  ["efficientdet_lite0.tflite", "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite"]
];
for (const [file, url] of models) {
  const target = resolve(root, file);
  try { await access(target); continue; } catch {}
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Cannot download ${file}: ${response.status}`);
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
}
console.log("Vision assets ready.");
