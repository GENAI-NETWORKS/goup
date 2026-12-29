import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { AppError, audit } from "./core.js";
import type { Snapshot, TestSnapshot } from "./core.js";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { purgeExpiredSnapshots } from "./maintenance.js";
import { expireStaleAttempts } from "./attempts.js";

export const reports = Router();
const include = { user: { include: { profile: true } }, test: true,
  questions: { orderBy: { position: "asc" as const }, include: { answer: true } },
  violations: { orderBy: { createdAt: "asc" as const } } };
reports.get("/dashboard", async (_req, res) => {
  await expireStaleAttempts();
  const [students, attempts, violationsCount, recent] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.attempt.findMany({
      where: { status: { in: ["ACTIVE", "COMPLETED", "TERMINATED"] } },
      select: {
        id: true, status: true, score: true, overrideScore: true, maxScore: true,
        testSnapshot: true, createdAt: true,
        questions: { select: { snapshot: true, answer: { select: { score: true } } } }
      }
    }),
    db.violation.count(),
    db.attempt.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { user: { include: { profile: true } }, test: { select: { title: true } } }
    })
  ]);
  const complete = attempts.filter(a => a.status === "COMPLETED");
  const scored = complete.filter(a => a.maxScore && (a.overrideScore ?? a.score) !== null);
  const percentages = scored.map(a => 100 * (a.overrideScore ?? a.score ?? 0) / a.maxScore!);
  const passed = scored.filter((a, i) => percentages[i] >= (a.testSnapshot as unknown as TestSnapshot).passPercent).length;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - 6 + i);
    return { date: d.toISOString().slice(0, 10), count: attempts.filter(a => a.createdAt.toISOString().slice(0, 10) === d.toISOString().slice(0, 10)).length };
  });
  const domainTotals = new Map<string, { score: number; max: number }>();
  for (const a of complete) {
    for (const q of a.questions) {
      const s = q.snapshot as unknown as Snapshot;
      const prev = domainTotals.get(s.domain) ?? { score: 0, max: 0 };
      prev.score += q.answer?.score ?? 0;
      prev.max += s.marks;
      domainTotals.set(s.domain, prev);
    }
  }
  const domainPerformance = [...domainTotals.entries()].map(([domain, d]) => ({
    domain,
    percent: d.max > 0 ? Math.round((100 * d.score) / d.max) : 0
  }));
  res.json({
    students,
    live: attempts.filter(a => a.status === "ACTIVE").length,
    completed: complete.length,
    terminated: attempts.filter(a => a.status === "TERMINATED").length,
    violations: violationsCount,
    average: percentages.length ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length) : 0,
    passRate: scored.length ? Math.round(100 * passed / scored.length) : 0,
    days,
    domainPerformance,
    recentActivity: recent.map(a => ({
      id: a.id,
      student: a.user.profile?.name ?? a.user.email ?? "Student",
      test: a.test.title,
      status: a.status,
      score: a.overrideScore ?? a.score,
      maxScore: a.maxScore,
      createdAt: a.createdAt
    }))
  });
});
reports.get("/results", async (req, res) => {
  await expireStaleAttempts();
  await purgeExpiredSnapshots();
  const search = String(req.query.search ?? "");
  const status = z.enum(["COMPLETED", "TERMINATED", "ACTIVE", "RESET"]).optional().catch(undefined).parse(req.query.status || undefined);
  res.json(await db.attempt.findMany({ where: { status: status ?? { in: ["COMPLETED", "TERMINATED", "ACTIVE", "RESET"] },
    ...(search ? { OR: [{ user: { email: { contains: search, mode: "insensitive" } } },
      { user: { profile: { name: { contains: search, mode: "insensitive" } } } },
      { test: { title: { contains: search, mode: "insensitive" } } }] } : {}) },
    include: { user: { include: { profile: true } }, test: true }, orderBy: { createdAt: "desc" } }));
});
reports.get("/results/:id", async (req, res) => {
  await purgeExpiredSnapshots();
  const a = await db.attempt.findUniqueOrThrow({ where: { id: req.params.id }, include });
  res.json(a);
});
reports.patch("/results/:id", async (req, res) => {
  const { score, reason } = z.object({ score: z.number().min(0), reason: z.string().trim().min(3).max(1000) }).parse(req.body);
  const a = await db.attempt.findUniqueOrThrow({ where: { id: req.params.id } });
  if (a.maxScore === null || score > a.maxScore) throw new AppError(400, "Score must be within the available marks.");
  const updated = await db.attempt.update({ where: { id: a.id }, data: { overrideScore: score, overrideReason: reason } });
  await audit("override", "attempt", a.id, { score, reason }); res.json(updated);
});
reports.patch("/results/:id/answers/:answerId", async (req, res) => {
  const { score, feedback } = z.object({ score: z.number().min(0), feedback: z.string().max(2000) }).parse(req.body);
  const a = await db.attempt.findUniqueOrThrow({ where: { id: req.params.id }, include });
  const q = a.questions.find(q => q.answer?.id === req.params.answerId);
  if (!q?.answer || score > (q.snapshot as unknown as Snapshot).marks) throw new AppError(400, "Invalid answer score.");
  await db.answer.update({ where: { id: q.answer.id }, data: { score, feedback, manualReview: false } });
  const answers = await db.answer.findMany({ where: { attemptQuestion: { attemptId: a.id } } });
  await db.attempt.update({ where: { id: a.id }, data: { score: answers.some(x => x.manualReview) ? null : answers.reduce((sum, x) => sum + (x.score ?? 0), 0) } });
  await audit("grade", "answer", q.answer.id, { score, feedback }); res.json({ ok: true });
});
reports.delete("/results/:id/snapshots", async (req, res) => {
  const result = await db.violation.updateMany({ where: { attemptId: req.params.id }, data: { snapshot: null } });
  await audit("delete snapshots", "attempt", req.params.id, { count: result.count }); res.json(result);
});
reports.delete("/results/:id", async (req, res) => {
  await db.attempt.delete({ where: { id: req.params.id } });
  await audit("delete", "attempt", req.params.id);
  res.json({ ok: true });
});
reports.get("/results/:id/export", async (req, res) => {
  const a = await db.attempt.findUniqueOrThrow({ where: { id: req.params.id }, include });
  const profile = a.user.profile;
  if (req.query.format === "pdf") {
    res.type("application/pdf"); res.setHeader("Content-Disposition", 'attachment; filename="result.pdf"');
    const doc = new PDFDocument({ margin: 48 }); doc.pipe(res);
    doc.fontSize(20).text("GoUp | Gen-AI Tech"); doc.moveDown().fontSize(14).text(a.test.title);
    doc.fontSize(11).text(`${profile?.name ?? a.user.email} · ${a.status}`);
    doc.text(`Score: ${a.overrideScore ?? a.score ?? "Pending"} / ${a.maxScore ?? "Pending"}`);
    for (const q of a.questions) {
      const s = q.snapshot as unknown as Snapshot;
      doc.moveDown().fontSize(12).text(`${q.position + 1}. ${s.prompt}`);
      doc.fontSize(10).text(`Domain: ${s.domain} · Score: ${q.answer?.score ?? "Pending"} / ${s.marks}`);
      doc.text(`Answer: ${JSON.stringify(q.answer?.response ?? "")}`);
      doc.text(`Feedback: ${q.answer?.feedback ?? ""}`);
    }
    doc.moveDown().text(`Violations: ${a.violations.map(v => `${v.type} ${v.createdAt.toISOString()}`).join(", ") || "None"}`);
    doc.end(); return;
  }
  const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Results");
  sheet.addRow(["Student", "Test", "Status", "Domain", "Question", "Answer", "Score", "Maximum", "Feedback"]);
  for (const q of a.questions) {
    const s = q.snapshot as unknown as Snapshot;
    sheet.addRow([profile?.name ?? a.user.email, a.test.title, a.status, s.domain, s.prompt,
      JSON.stringify(q.answer?.response ?? ""), q.answer?.score ?? "", s.marks, q.answer?.feedback ?? ""]);
  }
  const timeline = book.addWorksheet("Violations"); timeline.addRow(["Type", "Time"]);
  a.violations.forEach(v => timeline.addRow([v.type, v.createdAt.toISOString()]));
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="result.xlsx"'); await book.xlsx.write(res); res.end();
});
