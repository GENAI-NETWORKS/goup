import { Router, raw } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { AppError, audit, generateStudentPassword, getSettings, json, settingsSchema, validateRules } from "./core.js";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { studentImportRow } from "./student-import.js";
import { questionImportRow } from "./question-import.js";
import { getCounsellorPrompt } from "./counsellor-kb.js";

export const admin = Router();
const name = z.string().trim().min(1).max(200);
const domainInput = z.object({ name, enabled: z.boolean().default(true) });
const questionInput = z.object({
  domainId: name, type: z.enum(["SINGLE", "MULTIPLE", "TEXT", "SPOKEN"]).default("SINGLE"),
  status: z.enum(["DRAFT", "APPROVED"]).default("APPROVED"),
  prompt: z.string().trim().min(1).max(10000), modelAnswer: z.string().max(10000).default(""),
  keywords: z.array(name).default([]), marks: z.number().positive().max(1000),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]), topic: name,
  options: z.array(z.object({ text: name, correct: z.boolean() })).default([])
}).superRefine((q, ctx) => {
  const choice = q.type === "SINGLE" || q.type === "MULTIPLE";
  const correct = q.options.filter(o => o.correct).length;
  if (choice && (q.options.length < 2 || correct < 1 || (q.type === "SINGLE" && correct !== 1)))
    ctx.addIssue({ code: "custom", message: "Choice questions need at least two options and valid correct selections." });
});
const ruleInput = z.object({
  domainId: name, easy: z.number().int().min(0).max(500),
  medium: z.number().int().min(0).max(500), hard: z.number().int().min(0).max(500)
});
const testInput = z.object({
  title: name, description: z.string().max(2000).default(""),
  selectionMode: z.enum(["RANDOM", "PICKED"]).default("RANDOM"),
  pickedQuestionIds: z.array(name).default([]),
  durationMinutes: z.number().int().min(1).max(1440),
  questionSeconds: z.number().int().min(0).max(86400), passPercent: z.number().min(0).max(100),
  negativeMarks: z.number().min(0).max(1000), randomize: z.boolean(),
  attemptLimit: z.number().int().min(1).max(100),
  opensAt: z.string().datetime().nullable().default(null), closesAt: z.string().datetime().nullable().default(null),
  rules: z.array(ruleInput).default([])
}).superRefine((t, ctx) => {
  if (new Set(t.rules.map(r => r.domainId)).size !== t.rules.length)
    ctx.addIssue({ code: "custom", message: "Each domain may appear once." });
  if (t.selectionMode === "RANDOM" && (!t.rules.length || !t.rules.some(r => r.easy + r.medium + r.hard > 0)))
    ctx.addIssue({ code: "custom", message: "Select at least one question." });
  if (t.selectionMode === "PICKED" && !t.pickedQuestionIds.length)
    ctx.addIssue({ code: "custom", message: "Pick at least one question." });
});
const studentInput = z.object({
  email: z.string().email().optional(), name, registerNumber: z.string().trim().max(200).default(""),
  phone: z.string().trim().min(1).max(40), college: z.string().trim().max(200).default(""), department: name
});
const kindInput = z.enum(["ABOUT", "INSTRUCTIONS", "CONSENT"]);

admin.get("/domains", async (_req, res) => {
  const [domains, grouped] = await Promise.all([
    db.domain.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { questions: true } } } }),
    db.question.groupBy({ by: ["domainId", "difficulty", "status"], _count: { _all: true } })
  ]);
  const countsByDomain = new Map<string, { easy: number; medium: number; hard: number; approved: number; drafts: number }>();
  for (const row of grouped) {
    const entry = countsByDomain.get(row.domainId) ?? { easy: 0, medium: 0, hard: 0, approved: 0, drafts: 0 };
    if (row.status === "DRAFT") {
      entry.drafts += row._count._all;
    } else {
      entry.approved += row._count._all;
      if (row.difficulty === "EASY") entry.easy += row._count._all;
      else if (row.difficulty === "MEDIUM") entry.medium += row._count._all;
      else if (row.difficulty === "HARD") entry.hard += row._count._all;
    }
    countsByDomain.set(row.domainId, entry);
  }
  res.json(domains.map(d => ({ ...d, counts: countsByDomain.get(d.id) ?? { easy: 0, medium: 0, hard: 0, approved: 0, drafts: 0 } })));
});
admin.post("/domains", async (req, res) => {
  const item = await db.domain.create({ data: domainInput.parse(req.body) });
  await audit("create", "domain", item.id); res.status(201).json(item);
});
admin.patch("/domains/:id", async (req, res) => {
  const item = await db.domain.update({ where: { id: req.params.id }, data: domainInput.parse(req.body) });
  await audit("update", "domain", item.id); res.json(item);
});
admin.delete("/domains/:id", async (req, res) => {
  const domainId = req.params.id;
  const affected = await db.testDomainRule.findMany({ where: { domainId }, select: { testId: true } });
  await db.$transaction([
    db.test.updateMany({ where: { id: { in: affected.map(r => r.testId) } }, data: { published: false } }),
    db.testDomainRule.deleteMany({ where: { domainId } }),
    db.question.deleteMany({ where: { domainId } }),
    db.domain.delete({ where: { id: domainId } })
  ]);
  await audit("delete", "domain", domainId, { unpublishedTests: affected.map(r => r.testId) }); res.json({ ok: true });
});

admin.get("/questions", async (req, res) => res.json(await db.question.findMany({
  where: {
    ...(typeof req.query.domainId === "string" && req.query.domainId ? { domainId: req.query.domainId } : {}),
    ...(req.query.status === "DRAFT" || req.query.status === "APPROVED" ? { status: req.query.status } : {})
  },
  include: { options: { orderBy: { position: "asc" } }, domain: true }, orderBy: { createdAt: "desc" }
})));
async function createQuestion(input: z.infer<typeof questionInput>) {
  const { options, ...data } = input;
  return db.question.create({
    data: { ...data, options: { create: options.map((o, position) => ({ ...o, position })) } },
    include: { options: { orderBy: { position: "asc" } }, domain: true }
  });
}
admin.post("/questions", async (req, res) => {
  const parsed = questionInput.parse(req.body);
  const duplicate = await db.question.findFirst({
    where: { domainId: parsed.domainId, prompt: { equals: parsed.prompt, mode: "insensitive" } },
    select: { id: true }
  });
  if (duplicate) throw new AppError(409, "A question with this prompt already exists in this domain.");
  const item = await createQuestion(parsed);
  await audit("create", "question", item.id); res.status(201).json(item);
});
admin.patch("/questions/:id", async (req, res) => {
  const { options, ...data } = questionInput.parse(req.body);
  const item = await db.question.update({ where: { id: req.params.id }, data: {
    ...data, options: { deleteMany: {}, create: options.map((o, position) => ({ ...o, position })) }
  }, include: { options: { orderBy: { position: "asc" } }, domain: true } });
  await audit("update", "question", item.id); res.json(item);
});
admin.delete("/questions/:id", async (req, res) => {
  await db.question.delete({ where: { id: req.params.id } });
  await audit("delete", "question", req.params.id); res.json({ ok: true });
});
admin.post("/questions/:id/duplicate", async (req, res) => {
  const q = await db.question.findUniqueOrThrow({ where: { id: req.params.id }, include: { options: { orderBy: { position: "asc" } } } });
  const item = await db.question.create({
    data: {
      domainId: q.domainId, type: q.type, status: "DRAFT", prompt: `${q.prompt} (Copy)`,
      modelAnswer: q.modelAnswer, keywords: q.keywords, marks: q.marks, difficulty: q.difficulty, topic: q.topic,
      options: { create: q.options.map((o, position) => ({ text: o.text, correct: o.correct, position })) }
    },
    include: { options: { orderBy: { position: "asc" } }, domain: true }
  });
  await audit("duplicate", "question", item.id); res.status(201).json(item);
});
admin.post("/questions/bulk-delete", async (req, res) => {
  const { ids } = z.object({ ids: z.array(name).min(1) }).parse(req.body);
  await db.question.deleteMany({ where: { id: { in: ids } } });
  await audit("bulk_delete", "question", undefined, { count: ids.length }); res.json({ deleted: ids.length });
});
admin.post("/questions/bulk-move", async (req, res) => {
  const { ids, domainId } = z.object({ ids: z.array(name).min(1), domainId: name }).parse(req.body);
  await db.question.updateMany({ where: { id: { in: ids } }, data: { domainId } });
  await audit("bulk_move", "question", domainId, { count: ids.length }); res.json({ moved: ids.length });
});
admin.post("/questions/bulk-approve", async (req, res) => {
  const { ids } = z.object({ ids: z.array(name).min(1) }).parse(req.body);
  await db.question.updateMany({ where: { id: { in: ids } }, data: { status: "APPROVED" } });
  await audit("bulk_approve", "question", undefined, { count: ids.length }); res.json({ approved: ids.length });
});
admin.post("/questions/ai-generate", async (req, res) => {
  const { domainId, topic, difficulty, count } = z.object({
    domainId: name, topic: name, difficulty: z.enum(["EASY", "MEDIUM", "HARD"]), count: z.number().int().min(1).max(10)
  }).parse(req.body);
  const domain = await db.domain.findUniqueOrThrow({ where: { id: domainId } });
  const provider = process.env.AI_PROVIDER;
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey || (provider !== "openai" && provider !== "gemini")) {
    throw new AppError(400, "Set AI_PROVIDER=gemini (or openai) and AI_API_KEY in .env to generate draft questions with AI.");
  }

  const promptText = `Generate ${count} ${difficulty} multiple-choice questions for domain "${domain.name}" on topic "${topic}". Each must have exactly 4 distinct options and 1 correct index (0-3). Return JSON: { "questions": [{ "prompt": string, "options": [string, string, string, string], "correctIndex": 0|1|2|3 }] }.`;

  let content = "";
  if (provider === "gemini") {
    const model = process.env.AI_MODEL && !process.env.AI_MODEL.startsWith("gpt-") && process.env.AI_MODEL !== "gemini-2.5-flash" ? process.env.AI_MODEL : "gemini-3.5-flash-lite";
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST", signal: AbortSignal.timeout(30000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => null) as { error?: { message?: string } } | null;
      throw new AppError(502, err?.error?.message || `Gemini AI request failed (${response.status}).`);
    }
    const rawJson = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    content = rawJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  } else {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Generate multiple-choice interview questions. Return JSON: { questions: [{ prompt: string, options: string[4], correctIndex: 0|1|2|3 }] }." },
          { role: "user", content: promptText }
        ]
      })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => null) as { error?: { message?: string } } | null;
      throw new AppError(502, err?.error?.message || `OpenAI request failed (${response.status}).`);
    }
    const rawJson = await response.json() as { choices: { message: { content: string } }[] };
    content = rawJson.choices[0].message.content;
  }

  const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const generated = z.object({
    questions: z.array(z.object({ prompt: name, options: z.array(name).length(4), correctIndex: z.number().int().min(0).max(3) }))
  }).parse(JSON.parse(cleaned));
  const created = [];
  for (const g of generated.questions) {
    const item = await createQuestion({
      domainId, type: "SINGLE", status: "DRAFT", prompt: g.prompt, modelAnswer: "", keywords: [],
      marks: difficulty === "HARD" ? 2 : 1, difficulty, topic,
      options: g.options.map((text, idx) => ({ text, correct: idx === g.correctIndex }))
    });
    created.push(item);
  }
  await audit("ai_generate", "question", domainId, { count: created.length, topic, difficulty });
  res.status(201).json({ generated: created.length, questions: created });
});

admin.get("/tests", async (_req, res) => res.json(await db.test.findMany({
  include: {
    rules: { include: { domain: true } },
    pickedQuestions: { include: { question: { include: { domain: true, options: { orderBy: { position: "asc" } } } } }, orderBy: { position: "asc" } },
    _count: { select: { assignments: true, attempts: true } }
  },
  orderBy: [{ createdAt: "desc" }]
})));
admin.post("/tests", async (req, res) => {
  const { rules, pickedQuestionIds, ...data } = testInput.parse(req.body);
  const item = await db.test.create({
    data: {
      ...data,
      rules: { create: rules },
      pickedQuestions: { create: pickedQuestionIds.map((questionId, position) => ({ questionId, position })) }
    },
    include: { rules: { include: { domain: true } }, pickedQuestions: { orderBy: { position: "asc" } } }
  });
  await audit("create", "test", item.id); res.status(201).json(item);
});
admin.patch("/tests/:id", async (req, res) => {
  const { rules, pickedQuestionIds, ...data } = testInput.parse(req.body);
  const existing = await db.test.findUniqueOrThrow({ where: { id: req.params.id } });
  if (existing.published) {
    const nextVersion = await db.test.create({
      data: {
        ...data,
        version: existing.version + 1,
        parentId: existing.parentId ?? existing.id,
        published: false,
        rules: { create: rules },
        pickedQuestions: { create: pickedQuestionIds.map((questionId, position) => ({ questionId, position })) }
      },
      include: { rules: { include: { domain: true } }, pickedQuestions: { orderBy: { position: "asc" } } }
    });
    await audit("version", "test", nextVersion.id, { fromId: existing.id, version: nextVersion.version });
    res.status(201).json(nextVersion);
    return;
  }
  const item = await db.test.update({
    where: { id: req.params.id },
    data: {
      ...data,
      published: false,
      rules: { deleteMany: {}, create: rules },
      pickedQuestions: { deleteMany: {}, create: pickedQuestionIds.map((questionId, position) => ({ questionId, position })) }
    },
    include: { rules: { include: { domain: true } }, pickedQuestions: { orderBy: { position: "asc" } } }
  });
  await audit("update", "test", item.id); res.json(item);
});
admin.post("/tests/:id/duplicate", async (req, res) => {
  const t = await db.test.findUniqueOrThrow({ where: { id: req.params.id }, include: { rules: true, pickedQuestions: { orderBy: { position: "asc" } } } });
  const copy = await db.test.create({
    data: {
      title: `${t.title} (Copy)`, description: t.description, version: 1, selectionMode: t.selectionMode,
      published: false, durationMinutes: t.durationMinutes, questionSeconds: t.questionSeconds,
      passPercent: t.passPercent, negativeMarks: t.negativeMarks, randomize: t.randomize, attemptLimit: t.attemptLimit,
      rules: { create: t.rules.map(r => ({ domainId: r.domainId, easy: r.easy, medium: r.medium, hard: r.hard })) },
      pickedQuestions: { create: t.pickedQuestions.map((p, position) => ({ questionId: p.questionId, position })) }
    },
    include: { rules: { include: { domain: true } } }
  });
  await audit("duplicate", "test", copy.id, { sourceId: t.id }); res.status(201).json(copy);
});
admin.post("/tests/:id/publish", async (req, res) => {
  const test = await db.test.findUniqueOrThrow({
    where: { id: req.params.id },
    include: { rules: true, pickedQuestions: { include: { question: { include: { domain: true } } } } }
  });
  if (test.selectionMode === "PICKED") {
    const valid = test.pickedQuestions.filter(p => p.question.status === "APPROVED" && p.question.domain.enabled);
    if (!valid.length || valid.length !== test.pickedQuestions.length) {
      throw new AppError(400, "All hand-picked questions must be approved and belong to enabled domains.");
    }
  } else {
    await validateRules(test.rules);
  }
  const item = await db.test.update({ where: { id: test.id }, data: { published: true } });
  await audit("publish", "test", item.id); res.json(item);
});
admin.delete("/tests/:id", async (req, res) => {
  const id = req.params.id;
  await db.test.findUniqueOrThrow({ where: { id } });
  await db.attempt.deleteMany({ where: { testId: id } });
  await db.assignment.deleteMany({ where: { testId: id } });
  await db.testQuestion.deleteMany({ where: { testId: id } });
  await db.testDomainRule.deleteMany({ where: { testId: id } });
  await db.test.delete({ where: { id } });
  await audit("delete", "test", id);
  res.json({ deleted: true });
});

admin.get("/students", async (_req, res) => res.json(await db.user.findMany({
  where: { role: "STUDENT" }, include: { profile: true, assignments: { include: { test: true } } }, orderBy: { email: "asc" }
})));
async function nextUsername(studentName: string) {
  const letters = studentName.trim().split(/\s+/)[0]?.replace(/[^A-Za-z]/g, "") || "Student";
  const prefix = letters.charAt(0).toUpperCase() + letters.slice(1).toLowerCase();
  const existing = await db.studentProfile.findMany({
    where: { registerNumber: { startsWith: prefix, mode: "insensitive" } },
    select: { registerNumber: true }
  });
  let max = 0;
  const re = new RegExp(`^${prefix}(\\d+)$`, "i");
  for (const row of existing) {
    const match = re.exec(row.registerNumber);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}
function createStudent(input: z.infer<typeof studentInput>) {
  const { email, ...profile } = input;
  return db.user.create({ data: { email, role: "STUDENT", profile: { create: { ...profile, password: generateStudentPassword() } } }, include: { profile: true } });
}
admin.post("/students", async (req, res) => {
  const parsed = studentInput.parse(req.body);
  const registerNumber = parsed.registerNumber || await nextUsername(parsed.name);
  const item = await createStudent({ ...parsed, registerNumber });
  await audit("create", "student", item.id); res.status(201).json(item);
});
admin.patch("/students/:id/password", async (req, res) => {
  const { password } = z.object({ password: z.string().trim().min(4).max(50) }).parse(req.body);
  const profile = await db.studentProfile.update({
    where: { userId: req.params.id },
    data: { password }
  });
  await audit("update_password", "student", req.params.id);
  res.json({ ok: true, password: profile.password });
});
admin.delete("/students/:id", async (req, res) => {
  const user = await db.user.findUniqueOrThrow({ where: { id: req.params.id } });
  if (user.role !== "STUDENT") throw new AppError(400, "Only student profiles can be deleted.");
  await db.$transaction([
    db.attempt.deleteMany({ where: { userId: user.id } }),
    db.user.delete({ where: { id: user.id } })
  ]);
  await audit("delete", "student", user.id);
  res.json({ ok: true });
});
admin.post("/assignments", async (req, res) => {
  const { userId, testId } = z.object({ userId: name, testId: name }).parse(req.body);
  const [user, test] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: userId } }), db.test.findUniqueOrThrow({ where: { id: testId } })]);
  if (user.role !== "STUDENT" || !test.published) throw new AppError(400, "Choose a student and a published test.");
  const item = await db.assignment.upsert({ where: { userId_testId: { userId, testId } }, update: {}, create: { userId, testId } });
  await audit("assign", "assignment", item.id, { userId, testId }); res.json(item);
});
admin.post("/assignments/bulk", async (req, res) => {
  const { userIds, testId } = z.object({ userIds: z.array(name).min(1), testId: name }).parse(req.body);
  const test = await db.test.findUniqueOrThrow({ where: { id: testId } });
  if (!test.published) throw new AppError(400, "Choose a published test.");
  const result = await db.assignment.createMany({
    data: userIds.map(userId => ({ userId, testId })),
    skipDuplicates: true
  });
  await audit("bulk_assign", "assignment", testId, { count: result.count, requested: userIds.length });
  res.json({ assigned: result.count });
});
admin.post("/attempts/:id/reset", async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(3).max(1000) }).parse(req.body);
  const item = await db.attempt.update({ where: { id: req.params.id }, data: { status: "RESET", reason, endedAt: new Date() } });
  await audit("reset", "attempt", item.id, { reason }); res.json(item);
});

admin.get("/content", async (_req, res) => {
  const pages = await db.contentPage.findMany({ orderBy: [{ kind: "asc" }, { version: "desc" }] });
  res.json(["ABOUT", "INSTRUCTIONS", "CONSENT"].map(kind => pages.find(p => p.kind === kind) ?? { kind, version: 0, body: "" }));
});
admin.get("/content/:kind/history", async (req, res) => res.json(await db.contentPage.findMany({
  where: { kind: kindInput.parse(req.params.kind) }, orderBy: { version: "desc" }
})));
admin.post("/content", async (req, res) => {
  const { kind, body } = z.object({ kind: kindInput, body: z.string().min(1).max(100000) }).parse(req.body);
  const previous = await db.contentPage.findFirst({ where: { kind }, orderBy: { version: "desc" } });
  const page = await db.contentPage.create({ data: { kind, body, version: (previous?.version ?? 0) + 1 } });
  await audit("publish", "content", page.id, { kind, version: page.version }); res.status(201).json(page);
});
admin.get("/settings", async (_req, res) => res.json(await getSettings()));
admin.patch("/settings", async (req, res) => {
  const value = settingsSchema.parse(req.body);
  await db.setting.upsert({ where: { id: "proctoring" }, create: { id: "proctoring", value: json(value) }, update: { value: json(value) } });
  await audit("update", "settings"); res.json(value);
});
admin.get("/counsellor-kb", async (_req, res) => {
  res.json({ prompt: await getCounsellorPrompt() });
});
admin.patch("/counsellor-kb", async (req, res) => {
  const { prompt } = z.object({ prompt: z.string().trim().min(20).max(50000) }).parse(req.body);
  await db.setting.upsert({
    where: { id: "counsellor_kb" },
    create: { id: "counsellor_kb", value: json({ prompt }) },
    update: { value: json({ prompt }) }
  });
  await audit("update", "counsellor_kb");
  res.json({ prompt });
});
admin.get("/audit", async (_req, res) => res.json(await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 1000 })));

async function readRows(buffer: Buffer, format: string): Promise<Record<string, unknown>[]> {
  const book = new ExcelJS.Workbook();
  if (format === "csv") await book.csv.read(Readable.from(buffer), { map: value => value });
  else if (format === "xlsx") await book.xlsx.load(buffer as never);
  else throw new AppError(400, "Use CSV or XLSX.");
  const sheet = book.worksheets[0];
  if (!sheet) throw new AppError(400, "The workbook is empty.");
  const headers = (sheet.getRow(1).values as unknown[]).map(v => String(v ?? "").trim());
  const rows: Record<string, unknown>[] = [];
  sheet.eachRow((row, number) => {
    if (number === 1) return;
    const values = row.values as unknown[];
    rows.push(Object.fromEntries(headers.map((key, i) => [key, values[i]]).filter(([key]) => key)));
  });
  return rows;
}
admin.post("/students/import", raw({ type: "application/octet-stream", limit: "12mb" }), async (req, res) => {
  const rows = await readRows(req.body as Buffer, String(req.query.format));
  if (!rows.length) throw new AppError(400, "The student file has no data rows.");
  const students = rows.map((row, i) => {
    const parsed = studentInput.safeParse(studentImportRow(row));
    if (!parsed.success) throw new AppError(400, `Student row ${i + 2} is invalid. Provide register number, name, phone number and department.`);
    return parsed.data;
  });
  const numbers = students.map(s => s.registerNumber);
  if (new Set(numbers).size !== numbers.length) throw new AppError(400, "The file contains duplicate register numbers.");
  const existing = await db.studentProfile.findMany({ where: { registerNumber: { in: numbers } }, select: { registerNumber: true } });
  if (existing.length) throw new AppError(409, `Register numbers already exist: ${existing.map(s => s.registerNumber).join(", ")}`);
  await db.$transaction(students.map(createStudent));
  await audit("import", "student", undefined, { count: students.length });
  res.json({ imported: students.length });
});
admin.post("/questions/import", raw({ type: "application/octet-stream", limit: "12mb" }), async (req, res) => {
  const rows = await readRows(req.body as Buffer, String(req.query.format));
  if (!rows.length) throw new AppError(400, "The question file has no data rows.");
  const allDomains = await db.domain.findMany();
  const domainByName = new Map(allDomains.map(d => [d.name.trim().toLowerCase(), d]));

  const defaultDomainId = typeof req.query.domainId === "string" && req.query.domainId ? req.query.domainId : "";
  const defaultDomain = defaultDomainId ? allDomains.find(d => d.id === defaultDomainId) : undefined;
  if (defaultDomainId && !defaultDomain) throw new AppError(400, "Selected domain was not found.");

  const parsedRows: z.infer<typeof questionInput>[] = [];
  for (const [index, row] of rows.entries()) {
    const parsed = questionImportRow(row);
    if (!parsed.domain && !parsed.prompt && !parsed.type) continue;
    const domain = parsed.domain ? domainByName.get(parsed.domain.trim().toLowerCase()) : defaultDomain;
    if (!domain) {
      throw new AppError(400, parsed.domain
        ? `Unknown domain ${parsed.domain}.`
        : `Question row ${index + 2} is missing a domain. Select a domain or include a Domain column.`);
    }
    const validated = questionInput.safeParse({ ...parsed, domainId: domain.id });
    if (!validated.success) {
      throw new AppError(400, `Question row ${index + 2}: ${validated.error.issues.map(i => i.message).join("; ")}`);
    }
    parsedRows.push(validated.data);
  }
  if (!parsedRows.length) throw new AppError(400, "The question file has no data rows.");

  const domainIds = [...new Set(parsedRows.map(q => q.domainId))];
  const existing = await db.question.findMany({
    where: { domainId: { in: domainIds } },
    select: { domainId: true, prompt: true }
  });
  const seen = new Set(existing.map(q => `${q.domainId}:${q.prompt.trim().toLowerCase()}`));

  const questionRows: {
    id: string; domainId: string; type: "SINGLE" | "MULTIPLE" | "TEXT" | "SPOKEN";
    prompt: string; modelAnswer: string; keywords: string[]; marks: number;
    difficulty: "EASY" | "MEDIUM" | "HARD"; topic: string;
  }[] = [];
  const optionRows: { id: string; questionId: string; text: string; correct: boolean; position: number }[] = [];
  let skipped = 0;

  for (const q of parsedRows) {
    const key = `${q.domainId}:${q.prompt.trim().toLowerCase()}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    const questionId = randomUUID();
    const { options, ...data } = q;
    questionRows.push({ id: questionId, ...data });
    options.forEach((o, position) => {
      optionRows.push({ id: randomUUID(), questionId, text: o.text, correct: o.correct, position });
    });
  }

  if (questionRows.length) {
    await db.$transaction([
      db.question.createMany({ data: questionRows }),
      ...(optionRows.length ? [db.option.createMany({ data: optionRows })] : [])
    ]);
    await audit("import", "question", undefined, { count: questionRows.length, skipped });
  }
  res.json({ imported: questionRows.length, skipped });
});
admin.get("/questions/export", async (req, res) => {
  const rows = await db.question.findMany({ include: { domain: true, options: { orderBy: { position: "asc" } } } });
  const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Questions");
  sheet.columns = ["domain", "type", "prompt", "modelAnswer", "keywords", "marks", "difficulty", "topic", "options"].map(key => ({ header: key, key, width: 24 }));
  rows.forEach(q => sheet.addRow({ ...q, domain: q.domain.name, keywords: q.keywords.join("|"), options: JSON.stringify(q.options.map(o => ({ text: o.text, correct: o.correct }))) }));
  const csv = req.query.format === "csv";
  res.setHeader("Content-Disposition", `attachment; filename="questions.${csv ? "csv" : "xlsx"}"`);
  res.type(csv ? "text/csv" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  if (csv) await book.csv.write(res); else await book.xlsx.write(res);
  res.end();
});
