import express from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { admin } from "./admin.js";
import { flow } from "./attempts.js";
import { reports } from "./results.js";
import { AppError } from "./core.js";
import { demoBookings } from "./demo-bookings.js";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api", admin, flow, reports, demoBookings);
app.use("/api", (_req, res) => { res.status(404).json({ error: "API route not found." }); });
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) { res.status(400).json({ error: err.issues.map(i => i.message).join("; ") }); return; }
  if (err instanceof AppError) { res.status(err.status).json({ error: err.message }); return; }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2021" || err.code === "P2022") {
      res.status(503).json({ error: "The database needs the latest GoUp migration." }); return;
    }
    if (err.code === "P2002") {
      const error = req.path.startsWith("/api/students")
        ? "A student with this register number or email already exists."
        : "A record with the same unique value already exists.";
      res.status(409).json({ error }); return;
    }
    if (err.code === "P2025") { res.status(404).json({ error: "The requested record was not found." }); return; }
    if (err.code === "P2003") { res.status(409).json({ error: "This record is still in use." }); return; }
  }
  console.error(err); res.status(500).json({ error: "The request could not be completed." });
});
export default app;
