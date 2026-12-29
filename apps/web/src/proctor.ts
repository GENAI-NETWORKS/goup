import { useCallback, useEffect, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver, ObjectDetector } from "@mediapipe/tasks-vision";

export type Settings = {
  warningLimit: number; yaw: number; pitch: number; violationSeconds: number; reconnectSeconds: number;
  rules: { head: boolean; noFace: boolean; multiple: boolean; phone: boolean; camera: boolean };
};
export type ViolationType = "HEAD" | "NO_FACE" | "MULTIPLE" | "PHONE" | "CAMERA" | "DISCONNECTED";
type Pose = { yaw: number; pitch: number; roll: number };
type VisionStatus = { ready: boolean; face: number; bright: boolean; forward: boolean; calibrated: boolean; mic: boolean; message: string };
const initial: VisionStatus = { ready: false, face: 0, bright: false, forward: false, calibrated: false, mic: false, message: "Camera and models are not started." };
const degrees = (n: number) => n * 180 / Math.PI;
function poseFromMatrix(m: number[]): Pose {
  return { yaw: degrees(Math.atan2(-m[8], Math.hypot(m[0], m[4]))),
    pitch: degrees(Math.atan2(m[9], m[10])), roll: degrees(Math.atan2(m[4], m[0])) };
}
export function useProctor(enabled: boolean, active: boolean, settings: Settings, onViolation: (type: ViolationType, snapshot?: string) => void) {
  const video = useRef<HTMLVideoElement | null>(null); const stream = useRef<MediaStream | null>(null);
  const models = useRef<{ face: FaceLandmarker; object: ObjectDetector } | null>(null);
  const baseline = useRef<Pose | null>(null); const pose = useRef<Pose | null>(null);
  const options = useRef(settings); options.current = settings;
  const callback = useRef(onViolation); callback.current = onViolation;
  const [status, setStatus] = useState(initial); const [loading, setLoading] = useState(false);
  const alive = useRef(true); const generation = useRef(0);
  const attach = useCallback((el: HTMLVideoElement | null) => {
    video.current = el;
    if (el && stream.current) { el.srcObject = stream.current; void el.play().catch(() => {}); }
  }, []);
  const stop = useCallback(() => {
    generation.current++; stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    models.current?.face.close(); models.current?.object.close(); models.current = null; baseline.current = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    if (!enabled) { stop(); setStatus(initial); setLoading(false); }
    return () => { alive.current = false; stop(); };
  }, [enabled, stop]);
  async function start() {
    setLoading(true); const token = ++generation.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: true });
      if (token !== generation.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current?.getTracks().forEach(t => t.stop()); stream.current = media;
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
      const files = await FilesetResolver.forVisionTasks("/vision/wasm");
      const face = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "/vision/face_landmarker.task" },
        runningMode: "VIDEO", numFaces: 3, outputFacialTransformationMatrixes: true });
      const object = await ObjectDetector.createFromOptions(files, { baseOptions: { modelAssetPath: "/vision/efficientdet_lite0.tflite" },
        runningMode: "VIDEO", scoreThreshold: 0.45, maxResults: 15 });
      if (token !== generation.current) { face.close(); object.close(); return; }
      models.current?.face.close(); models.current?.object.close(); models.current = { face, object };
      setStatus({ ...initial, ready: true, mic: media.getAudioTracks().some(t => t.readyState === "live"), message: "Models ready. Look straight at the camera to calibrate." });
    } catch (e) {
      stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
      if (alive.current) setStatus({ ...initial, message: e instanceof Error ? e.message : "Camera or model loading failed." });
    } finally { if (alive.current) setLoading(false); }
  }
  function calibrate() {
    if (!pose.current || Math.abs(pose.current.yaw) > 35 || Math.abs(pose.current.pitch) > 30) return;
    baseline.current = { ...pose.current };
    setStatus(s => ({ ...s, calibrated: true, message: "Forward position calibrated." }));
  }
  useEffect(() => {
    if (!enabled || !status.ready) return;
    const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 120;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let last = -1, lastObjects = 0, persons = 0, phone = false, violation: ViolationType | null = null;
    let since = 0, disconnected = 0, reconnecting = false;
    const interval = window.setInterval(() => {
      const el = video.current, model = models.current, media = stream.current;
      const now = performance.now();
      const connected = !!el && !!media?.getVideoTracks().some(t => t.readyState === "live" && !t.muted) && el.readyState >= 2;
      if (!connected || !el || !model) {
        if (active) {
          if (!disconnected) disconnected = now;
          if (!reconnecting && now - disconnected > 1000) {
            reconnecting = true;
            void navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(newStream => {
              const track = newStream.getVideoTracks()[0];
              if (track && stream.current) {
                stream.current.getVideoTracks().forEach(t => { stream.current!.removeTrack(t); t.stop(); });
                stream.current.addTrack(track); if (video.current) { video.current.srcObject = stream.current; void video.current.play().catch(() => {}); }
              } else newStream.getTracks().forEach(t => t.stop());
            }).catch(() => {}).finally(() => { reconnecting = false; });
          }
          if (now - disconnected >= options.current.reconnectSeconds * 1000) callback.current("DISCONNECTED");
        }
        return;
      }
      disconnected = 0;
      if (el.currentTime === last) return;
      last = el.currentTime;
      try {
        const result = model.face.detectForVideo(el, now);
        const count = result.faceLandmarks.length;
        const matrix = result.facialTransformationMatrixes?.[0]?.data;
        pose.current = matrix ? poseFromMatrix(matrix) : null;
        ctx.drawImage(el, 0, 0, 160, 120);
        const pixels = ctx.getImageData(0, 0, 160, 120).data;
        let light = 0;
        for (let i = 0; i < pixels.length; i += 4) light += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        const bright = light / (pixels.length / 4) > 30;
        const p = pose.current, b = baseline.current;
        const forward = !!p && (b ? Math.abs(p.yaw - b.yaw) <= options.current.yaw && Math.abs(p.pitch - b.pitch) <= options.current.pitch
          : Math.abs(p.yaw) < 35 && Math.abs(p.pitch) < 30);
        if (now - lastObjects > 650) {
          const cats = model.object.detectForVideo(el, now).detections.flatMap(d => d.categories.map(c => c.categoryName.toLowerCase()));
          persons = cats.filter(c => c === "person").length; phone = cats.some(c => c === "cell phone" || c === "mobile phone");
          lastObjects = now;
        }
        setStatus(s => s.face === count && s.bright === bright && s.forward === forward ? s : { ...s, face: count, bright, forward });
        if (!active || !b) return;
        const rules = options.current.rules;
        const type: ViolationType | null = rules.camera && !bright ? "CAMERA" :
          rules.multiple && (count > 1 || persons > 1) ? "MULTIPLE" : rules.phone && phone ? "PHONE" :
          rules.noFace && count === 0 ? "NO_FACE" : rules.head && count === 1 && !forward ? "HEAD" : null;
        if (type !== violation) { violation = type; since = now; }
        if (type && now - since >= options.current.violationSeconds * 1000) {
          callback.current(type, canvas.toDataURL("image/jpeg", 0.7)); since = now;
        }
      } catch (e) {
        setStatus(s => ({ ...s, message: "Vision processing failed. Restart the system check." }));
        if (active) callback.current("DISCONNECTED");
      }
    }, 180);
    return () => window.clearInterval(interval);
  }, [enabled, active, status.ready]);
  return { attach, status, loading, start, calibrate };
}
