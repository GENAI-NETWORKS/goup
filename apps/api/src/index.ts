import express from "express";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import app from "./app.js";
import { db } from "./db.js";
import { maintain } from "./maintenance.js";

const webRoot = fileURLToPath(new URL("../../web/dist", import.meta.url));
app.use(express.static(webRoot, {
  maxAge: "1d",
  setHeaders(res, path) {
    if (path.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
    else if (path.includes("/assets/")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  }
}));
app.get("/{*path}", (_req, res) => {
  if (existsSync(webRoot + "/index.html")) { res.sendFile(webRoot + "/index.html"); return; }
  res.status(404).json({ error: "Use the Vite client in development." });
});
const server = app.listen(Number(process.env.PORT || 3000), () => console.log("GoUp API listening"));
const interval = setInterval(() => { void maintain().catch(console.error); }, 5000);
interval.unref();
export async function shutdown() {
  clearInterval(interval);
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await db.$disconnect();
}
process.on("SIGTERM", () => { void shutdown().catch(console.error); });
