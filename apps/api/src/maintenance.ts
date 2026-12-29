import { db } from "./db.js";
import { getSettings } from "./core.js";
import { expireStaleAttempts } from "./attempts.js";

export async function purgeExpiredSnapshots() {
  const settings = await getSettings();
  const cutoff = new Date(Date.now() - settings.retentionDays * 86400000);
  await db.violation.updateMany({ where: { createdAt: { lt: cutoff }, snapshot: { not: null } }, data: { snapshot: null } });
}
export async function maintain() {
  await expireStaleAttempts();
  await purgeExpiredSnapshots();
}
