import type { YoloObservation } from "./yolo26.worker";

export class Yolo26 {
  private worker = new Worker(new URL("./yolo26.worker.ts", import.meta.url), { type: "module" });
  private queue: Promise<unknown> = Promise.resolve();
  private closed = false;
  private pending: { resolve: (value: YoloObservation | undefined) => void; reject: (error: Error) => void; timer: number } | null = null;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<{ type: string; value?: YoloObservation; message?: string }>) => {
      if (!this.pending) return;
      const request = this.pending;
      this.pending = null;
      window.clearTimeout(request.timer);
      if (data.type === "error") request.reject(new Error(data.message || "YOLO26 failed."));
      else request.resolve(data.value);
    };
    this.worker.onerror = () => this.fail(new Error("YOLO26 worker failed to load."));
  }
  private fail(error: Error) {
    if (!this.pending) return;
    window.clearTimeout(this.pending.timer);
    this.pending.reject(error);
    this.pending = null;
  }
  private request(message: unknown, transfer: Transferable[], timeout: number) {
    if (this.closed) return Promise.reject(new Error("YOLO26 stopped."));
    if (this.pending) return Promise.reject(new Error("YOLO26 is already processing a frame."));
    return new Promise<YoloObservation | undefined>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.fail(new Error("YOLO26 timed out."));
        this.worker.terminate();
      }, timeout);
      this.pending = { resolve, reject, timer };
      try { this.worker.postMessage(message, transfer); }
      catch (error) { this.fail(error instanceof Error ? error : new Error("YOLO26 request failed.")); }
    });
  }
  async init() { await this.request({ type: "init" }, [], 60000); }
  async observe(video: HTMLVideoElement) {
    const bitmap = await createImageBitmap(video);
    try {
      const task = this.queue.then(() => this.request({ type: "frame", bitmap }, [bitmap], 20000));
      this.queue = task.catch(() => {});
      const result = await task;
      if (!result) throw new Error("YOLO26 returned no observation.");
      return result;
    } finally { bitmap.close(); }
  }
  close() {
    this.closed = true;
    this.fail(new Error("YOLO26 stopped."));
    this.worker.terminate();
  }
}
