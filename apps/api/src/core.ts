import { Prisma } from "@prisma/client";
import { db } from "./db.js";
import { z } from "zod";
export { choiceScore, generateStudentPassword, shuffled } from "./logic.js";

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const json = (value: unknown) => value as Prisma.InputJsonValue;
export const id = z.string().min(1);
export const settingsSchema = z.object({
  warningLimit: z.number().int().min(0).max(20),
  yaw: z.number().min(5).max(90),
  pitch: z.number().min(5).max(90),
  violationSeconds: z.number().min(0.5).max(30),
  reconnectSeconds: z.number().min(1).max(30),
  rules: z.object({
    head: z.boolean(), noFace: z.boolean(), multiple: z.boolean(),
    phone: z.boolean(), camera: z.boolean()
  }),
  retentionDays: z.number().int().min(1).max(3650)
});
export const defaultSettings = {
  warningLimit: 1, yaw: 25, pitch: 20, violationSeconds: 2,
  reconnectSeconds: 5, rules: { head: true, noFace: true, multiple: true, phone: true, camera: true },
  retentionDays: Number(process.env.DATA_RETENTION_DAYS || 90)
};
export async function getSettings() {
  const setting = await db.setting.findUnique({ where: { id: "proctoring" } });
  return settingsSchema.parse(setting?.value ?? defaultSettings);
}
let cachedAdminId: string | null = null;
async function getAdminActorId() {
  if (cachedAdminId) return cachedAdminId;
  const actor = await db.user.upsert({
    where: { email: "admin@goup.local" }, update: {},
    create: { email: "admin@goup.local", role: "ADMIN" }
  });
  cachedAdminId = actor.id;
  return actor.id;
}
export function audit(action: string, entity: string, entityId?: string, detail: unknown = {}) {
  void getAdminActorId()
    .then(actorId => db.auditLog.create({ data: { actorId, action, entity, entityId, detail: json(detail) } }))
    .catch(err => console.error("Audit log failed:", err));
  return Promise.resolve();
}
export type Snapshot = {
  sourceId: string; domainId: string; domain: string; type: "SINGLE" | "MULTIPLE" | "TEXT" | "SPOKEN";
  prompt: string; modelAnswer: string; keywords: string[]; marks: number; topic: string;
  options: { id: string; text: string; correct: boolean }[];
};
export type TestSnapshot = {
  title: string; durationMinutes: number; questionSeconds: number; passPercent: number; negativeMarks: number;
};
export type ResponseValue = { selected: string[]; text: string };
export async function validateRules(rules: { domainId: string; easy: number; medium: number; hard: number }[]) {
  if (!rules.length || !rules.some(r => r.easy + r.medium + r.hard > 0))
    throw new AppError(400, "Select at least one question.");
  for (const rule of rules) {
    const domain = await db.domain.findUnique({ where: { id: rule.domainId } });
    if (!domain?.enabled) throw new AppError(400, "A selected domain is unavailable.");
    for (const [difficulty, count] of [["EASY", rule.easy], ["MEDIUM", rule.medium], ["HARD", rule.hard]] as const) {
      if (!count) continue;
      const available = await db.question.count({ where: { domainId: rule.domainId, difficulty, status: "APPROVED" } });
      if (available < count) throw new AppError(400, `${domain.name}: needs ${count} approved ${difficulty.toLowerCase()} questions, has ${available}.`);
    }
  }
}
