import { useCallback, useEffect, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { Yolo26 } from "./yolo26";
import type { YoloObservation } from "./yolo26.worker";

export type Settings = {
  warningLimit: number; yaw: number; pitch: number; violationSeconds: number; reconnectSeconds: number;
  rules: { head: boolean; noFace: boolean; multiple: boolean; phone: boolean; camera: boolean };
};
export type ViolationType = "HEAD" | "GAZE" | "NO_FACE" | "MULTIPLE" | "PHONE" | "CAMERA" | "DISCONNECTED";
type Pose = { yaw: number; pitch: number; roll: number };
type Gaze = { x: number; y: number };
type VisionStatus = { ready: boolean; face: number; bright: boolean; forward: boolean; gazeAway: boolean; gazeAvailable: boolean; yoloReady: boolean; calibrated: boolean; mic: boolean; message: string };
const initial: VisionStatus = { ready: false, face: 0, bright: false, forward: false, gazeAway: false, gazeAvailable: false, yoloReady: false, calibrated: false, mic: false, message: "Camera and models are not started." };
const degrees = (n: number) => n * 180 / Math.PI;
function poseFromMatrix(m: number[]): Pose {
  return { yaw: degrees(Math.atan2(-m[8], Math.hypot(m[0], m[4]))),
    pitch: degrees(Math.atan2(m[9], m[10])), roll: degrees(Math.atan2(m[4], m[0])) };
}
function gazeFromLandmarks(points: { x: number; y: number }[]): Gaze | null {
  if (points.length < 478) return null;
  const eye = (a: number, b: number, top: number, bottom: number, iris: number) => {
    const left = points[a], right = points[b], upper = points[top], lower = points[bottom], center = points[iris];
    const width = right.x - left.x, height = lower.y - upper.y;
    if (width < 0.01 || height < width * 0.12) return null;
    return { x: (center.x - left.x) / width, y: (center.y - upper.y) / height };
  };
  const a = eye(33, 133, 159, 145, 468), b = eye(362, 263, 386, 374, 473);
  return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
}
export function useProctor(enabled: boolean, active: boolean, settings: Settings, onViolation: (type: ViolationType, snapshot?: string) => void) {
  const video = useRef<HTMLVideoElement | null>(null); const stream = useRef<MediaStream | null>(null);
  const models = useRef<{ face: FaceLandmarker; yolo: Yolo26 } | null>(null);
  const gaze = useRef<Gaze | null>(null), gazeBaseline = useRef<Gaze | null>(null);
  const yoloReady = useRef(false);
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
    models.current?.face.close(); models.current?.yolo.close(); models.current = null; baseline.current = null;
    gaze.current = null; gazeBaseline.current = null;
    yoloReady.current = false;
  }, []);
  useEffect(() => {
    alive.current = true;
    if (!enabled) { stop(); setStatus(initial); setLoading(false); }
    return () => { alive.current = false; stop(); };
  }, [enabled, stop]);
  async function start() {
    setLoading(true); const token = ++generation.current;
    let face: FaceLandmarker | undefined;
    let yolo: Yolo26 | undefined;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: true });
      if (token !== generation.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current?.getTracks().forEach(t => t.stop()); stream.current = media;
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
      const filesPromise = FilesetResolver.forVisionTasks("/vision/wasm").then(files =>
        FaceLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/vision/face_landmarker.task" },
          runningMode: "VIDEO",
          numFaces: 3,
          outputFacialTransformationMatrixes: true
        })
      );
      yolo = new Yolo26();
      const yoloPromise = yolo.init();
      face = await filesPromise;
      if (token !== generation.current) { face.close(); yolo.close(); return; }
      models.current?.face.close(); models.current?.yolo.close(); models.current = { face, yolo };
      setStatus({ ...initial, ready: true, mic: media.getAudioTracks().some(t => t.readyState === "live"), message: "Models ready. Look straight at the camera to calibrate." });
      void yoloPromise.then(() => {
        if (token === generation.current && alive.current) {
          yoloReady.current = true;
          setStatus(s => s.yoloReady ? s : { ...s, yoloReady: true });
        }
      }).catch(() => {
        // Keep interview flow running with face/head/gaze proctoring if YOLO26 cannot load
        if (token === generation.current && alive.current) {
          yoloReady.current = true;
          setStatus(s => s.yoloReady ? s : { ...s, yoloReady: true });
        }
      });
    } catch (e) {
      face?.close(); yolo?.close();
      stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
      if (alive.current) setStatus({ ...initial, message: e instanceof Error ? e.message : "Camera or model loading failed." });
    } finally { if (alive.current) setLoading(false); }
  }
  function calibrate() {
    if (!pose.current || !gaze.current || !yoloReady.current || Math.abs(pose.current.yaw) > 35 || Math.abs(pose.current.pitch) > 30) return;
    baseline.current = { ...pose.current };
    gazeBaseline.current = gaze.current ? { ...gaze.current } : null;
    setStatus(s => ({ ...s, calibrated: true, message: "Forward position calibrated." }));
  }
  useEffect(() => {
    if (!enabled || !status.ready) return;
    const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 120;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    function snapshot(video: HTMLVideoElement) {
      const capture = document.createElement("canvas");
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      capture.width = Math.max(1, Math.round(video.videoWidth * scale));
      capture.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = capture.getContext("2d");
      if (!context) return canvas.toDataURL("image/jpeg", 0.7);
      context.drawImage(video, 0, 0, capture.width, capture.height);
      const image = capture.toDataURL("image/jpeg", 0.8);
      if (image.length <= 490000) return image;
      const smaller = capture.toDataURL("image/jpeg", 0.55);
      return smaller.length <= 490000 ? smaller : canvas.toDataURL("image/jpeg", 0.7);
    }
    let last = -1, lastObjects = 0, observation: YoloObservation | null = null;
    let processing = false, failed = false, cancelled = false, violation: ViolationType | null = null;
    let gazeSince = 0, gazeReported = false;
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
        const measured = count === 1 ? gazeFromLandmarks(result.faceLandmarks[0]) : null;
        const previousGaze = gaze.current;
        gaze.current = measured && previousGaze
          ? { x: previousGaze.x * 0.75 + measured.x * 0.25, y: previousGaze.y * 0.75 + measured.y * 0.25 }
          : measured;
        ctx.drawImage(el, 0, 0, 160, 120);
        const pixels = ctx.getImageData(0, 0, 160, 120).data;
        let light = 0;
        for (let i = 0; i < pixels.length; i += 4) light += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        const bright = light / (pixels.length / 4) > 30;
        const p = pose.current, b = baseline.current;
        const forward = !!p && observation?.bodyStraight !== false && (b ? Math.abs(p.yaw - b.yaw) <= options.current.yaw && Math.abs(p.pitch - b.pitch) <= options.current.pitch
          : Math.abs(p.yaw) < 35 && Math.abs(p.pitch) < 30);
        if (!processing && !failed && now - lastObjects > 800) {
          processing = true;
          void model.yolo.observe(el).then(value => {
            if (!cancelled) {
              observation = value; lastObjects = performance.now(); yoloReady.current = true;
              setStatus(s => s.yoloReady ? s : { ...s, yoloReady: true });
            }
          }).catch(() => {
            if (cancelled) return;
            failed = true;
            setStatus(s => ({ ...s, ready: false, yoloReady: false, message: "YOLO26 processing failed. Restart the system check." }));
            if (active) callback.current("DISCONNECTED");
          }).finally(() => { processing = false; });
        }
        const g = gaze.current, gb = gazeBaseline.current;
        const gazeAway = !!g && !!gb && (Math.abs(g.x - gb.x) > 0.22 || Math.abs(g.y - gb.y) > 0.32);
        const gazeAvailable = !!g;
        setStatus(s => s.face === count && s.bright === bright && s.forward === forward && s.gazeAway === gazeAway && s.gazeAvailable === gazeAvailable
          ? s : { ...s, face: count, bright, forward, gazeAway, gazeAvailable });
        if (!active || !b) return;
        const rules = options.current.rules;
        if (rules.head && gazeAway && count === 1) {
          if (!gazeSince) gazeSince = now;
          if (!gazeReported && now - gazeSince >= Math.max(2000, options.current.violationSeconds * 1000)) {
            callback.current("GAZE", snapshot(el));
            gazeReported = true;
          }
        } else { gazeSince = 0; gazeReported = false; }
        const type: ViolationType | null = rules.camera && !bright ? "CAMERA" :
          rules.multiple && (count > 1 || (observation?.persons ?? 0) > 1) ? "MULTIPLE" : rules.phone && observation?.phone ? "PHONE" :
          rules.noFace && count === 0 ? "NO_FACE" : rules.head && count === 1 && !forward ? "HEAD" : null;
        if (type !== violation) { violation = type; since = now; }
        if (type && now - since >= options.current.violationSeconds * 1000) {
          callback.current(type, snapshot(el)); since = now;
        }
      } catch (e) {
        setStatus(s => ({ ...s, message: "Vision processing failed. Restart the system check." }));
        if (active) callback.current("DISCONNECTED");
      }
    }, 180);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [enabled, active, status.ready]);
  return { attach, status, loading, start, calibrate };
}
