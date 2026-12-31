import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface ChatbotCourse {
  id: number;
  name: string;
  aliases: string[];
  duration: string;
  fee: number;
  emi: string;
  details: string;
}

export interface ChatbotIntent {
  id: string;
  priority: number;
  keywords: string[];
  answer: string;
}

export interface ChatbotData {
  fallback: string;
  courses: ChatbotCourse[];
  intents: ChatbotIntent[];
}

const DATA_PATH = fileURLToPath(new URL("./chatbot_data.json", import.meta.url));
const MIN_INITIAL_PAYMENT = 3000;
const MAX_INPUT_LENGTH = 500;

let cachedData: ChatbotData | null = null;
export function loadChatbotData(): ChatbotData {
  if (!cachedData) {
    cachedData = JSON.parse(readFileSync(DATA_PATH, "utf-8")) as ChatbotData;
  }
  return cachedData;
}

function normalize(text: string): string {
  return text
    .slice(0, MAX_INPUT_LENGTH)
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[.,!?;:()[\]{}"/\\|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasPhrase(normalizedInput: string, phrase: string): boolean {
  const normPhrase = normalize(phrase);
  if (!normPhrase) return false;
  // Tamil/non-ASCII phrases use simple substring match
  if (/[^\x00-\x7f]/.test(normPhrase)) {
    return normalizedInput.includes(normPhrase);
  }
  const re = new RegExp(`(^|\\s)${escapeRegex(normPhrase)}(\\s|$)`, "i");
  return re.test(normalizedInput);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function parseMonths(duration: string): number {
  const match = /(\d+)/.exec(duration);
  return match ? Math.max(1, Number(match[1])) : 1;
}

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function extractInitialPayment(rawInput: string): number | null {
  const cleaned = rawInput.replace(/,/g, "");
  // Match patterns like "5000", "₹5000", "rs 5000", "5k", "initial 6000", "pay 10000"
  const kMatch = /\b(\d+(?:\.\d+)?)\s*k\b/i.exec(cleaned);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    if (val >= 1000 && val <= 100000) return val;
  }
  const numMatches = [...cleaned.matchAll(/\b(\d{4,6})\b/g)].map(m => Number(m[1]));
  if (numMatches.length > 0) {
    return numMatches[0];
  }
  return null;
}

export function calculateEmiBreakdown(fee: number, durationStr: string, requestedInitial?: number | null): string {
  const months = parseMonths(durationStr);
  const initial = requestedInitial && requestedInitial > 0 ? requestedInitial : MIN_INITIAL_PAYMENT;

  if (initial < MIN_INITIAL_PAYMENT) {
    return `Minimum initial payment is ${formatINR(MIN_INITIAL_PAYMENT)}. ${calculateEmiBreakdown(fee, durationStr, MIN_INITIAL_PAYMENT)}`;
  }

  if (initial >= fee) {
    return `Initial payment: ${formatINR(fee)}\nRemaining balance: ₹0 (Fully paid, no EMI needed). No interest or extra charges.`;
  }

  const remaining = fee - initial;
  const base = Math.floor(remaining / months);
  const last = remaining - base * (months - 1);

  if (months === 1) {
    return `Initial payment: ${formatINR(initial)}\nRemaining balance: ${formatINR(remaining)}\nEMI: 1 × ${formatINR(remaining)}\nTotal: ${formatINR(initial + remaining)} (No interest or extra charges.)`;
  }

  if (base === last) {
    return `Initial payment: ${formatINR(initial)}\nRemaining balance: ${formatINR(remaining)}\nEMI: ${months} × ${formatINR(base)}\nTotal: ${formatINR(initial + remaining)} (No interest or extra charges.)`;
  }

  return `Initial payment: ${formatINR(initial)}\nRemaining balance: ${formatINR(remaining)}\nEMI: ${months - 1} × ${formatINR(base)} + final instalment of ${formatINR(last)}\nTotal: ${formatINR(initial + remaining)} (No interest or extra charges.)`;
}

function detectCourse(normalizedInput: string, data: ChatbotData): ChatbotCourse | null {
  if (!normalizedInput) return null;

  // 1. Exact alias match (longest alias wins)
  let best: { course: ChatbotCourse; len: number } | null = null;
  for (const course of data.courses) {
    for (const alias of course.aliases) {
      if (hasPhrase(normalizedInput, alias) && (!best || alias.length > best.len)) {
        best = { course, len: alias.length };
      }
    }
    if (hasPhrase(normalizedInput, course.name) && (!best || course.name.length > best.len)) {
      best = { course, len: course.name.length };
    }
  }
  if (best) return best.course;

  // 2. Fuzzy match on single tokens >= 5 chars (handles simple typos like "pythn", "devop", "generativ")
  const tokens = normalizedInput.split(" ").filter(t => t.length >= 5 && /^[a-z]+$/.test(t));
  for (const token of tokens) {
    let bestFuzzy: { course: ChatbotCourse; dist: number } | null = null;
    for (const course of data.courses) {
      for (const alias of course.aliases) {
        const normAlias = normalize(alias);
        if (normAlias.includes(" ") || normAlias.length < 5) continue;
        const dist = levenshtein(token, normAlias);
        const maxDist = normAlias.length >= 8 ? 2 : 1;
        if (dist <= maxDist && (!bestFuzzy || dist < bestFuzzy.dist)) {
          bestFuzzy = { course, dist };
        }
      }
    }
    if (bestFuzzy) return bestFuzzy.course;
  }

  return null;
}

function detectTopic(normalizedInput: string): "fee" | "emi" | "duration" | "syllabus" | null {
  if (/\b(emi|instalment|installment|monthly|pay monthly|initial payment|advance|joining amount)\b/.test(normalizedInput)) {
    return "emi";
  }
  if (/\b(fee|fees|price|cost|how much|amount)\b/.test(normalizedInput)) {
    return "fee";
  }
  if (/\b(duration|how long|months|month)\b/.test(normalizedInput)) {
    return "duration";
  }
  if (/\b(syllabus|roadmap|topics|curriculum|brochure|details|detail)\b/.test(normalizedInput)) {
    return "syllabus";
  }
  return null;
}

function detectIntent(normalizedInput: string, data: ChatbotData): ChatbotIntent | null {
  if (!normalizedInput) return null;

  let best: { intent: ChatbotIntent; priority: number; kwLen: number } | null = null;
  for (const intent of data.intents) {
    for (const kw of intent.keywords) {
      if (hasPhrase(normalizedInput, kw)) {
        const better =
          !best ||
          intent.priority > best.priority ||
          (intent.priority === best.priority && kw.length > best.kwLen);
        if (better) {
          best = { intent, priority: intent.priority, kwLen: kw.length };
        }
      }
    }
  }
  if (best) return best.intent;

  // Fuzzy match for single misspelled English keywords (>= 5 chars)
  const tokens = normalizedInput.split(" ").filter(t => t.length >= 5 && /^[a-z]+$/.test(t));
  for (const token of tokens) {
    for (const intent of data.intents) {
      for (const kw of intent.keywords) {
        const normKw = normalize(kw);
        if (normKw.includes(" ") || /[^\x00-\x7f]/.test(normKw) || normKw.length < 5) continue;
        const dist = levenshtein(token, normKw);
        const maxDist = normKw.length >= 8 ? 2 : 1;
        if (dist <= maxDist) {
          const better =
            !best ||
            intent.priority > best.priority ||
            (intent.priority === best.priority && normKw.length > best.kwLen);
          if (better) {
            best = { intent, priority: intent.priority, kwLen: normKw.length };
          }
        }
      }
    }
  }

  return best ? best.intent : null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export function ruleChatbotReply(messages: ChatTurn[]): { reply: string; lastCourseId: number | null } {
  const data = loadChatbotData();
  const safeMessages = Array.isArray(messages) ? messages : [];
  const lastUser = [...safeMessages].reverse().find(m => m.role === "user")?.content ?? "";

  if (!lastUser.trim()) {
    return { reply: data.fallback, lastCourseId: null };
  }

  // Recover the most recently mentioned course from previous user turns
  let lastCourse: ChatbotCourse | null = null;
  for (let i = 0; i < safeMessages.length - 1; i++) {
    const m = safeMessages[i];
    if (m.role === "user") {
      const found = detectCourse(normalize(m.content), data);
      if (found) lastCourse = found;
    }
  }

  const normalized = normalize(lastUser);
  const directCourse = detectCourse(normalized, data);
  const topic = detectTopic(normalized);
  const initialPayment = extractInitialPayment(lastUser);
  const intent = detectIntent(normalized, data);

  // High-priority safety / refusal intents always win
  if (intent && (intent.id === "notinterested" || intent.id === "credentials")) {
    return { reply: intent.answer, lastCourseId: lastCourse?.id ?? null };
  }

  // Active course is either newly detected or carried over for follow-ups like "fee?" or "syllabus?"
  const activeCourse = directCourse ?? (topic ? lastCourse : null);

  if (activeCourse) {
    if (topic === "fee" || topic === "emi") {
      const emiText = calculateEmiBreakdown(activeCourse.fee, activeCourse.duration, initialPayment);
      const reply = `${activeCourse.name}\nDuration: ${activeCourse.duration}\nReference fee: ${formatINR(activeCourse.fee)}\n${emiText}\nOur authorized training team will confirm the current fee. Would you like the syllabus or batch timings?`;
      return { reply, lastCourseId: activeCourse.id };
    }
    if (topic === "duration") {
      const reply = `${activeCourse.name} duration: ${activeCourse.duration}.\nWould you like the syllabus or fee details?`;
      return { reply, lastCourseId: activeCourse.id };
    }
    if (topic === "syllabus") {
      const reply = `${activeCourse.name} (${activeCourse.duration})\n\n${activeCourse.details}\n\nWould you like the fee and EMI details?`;
      return { reply, lastCourseId: activeCourse.id };
    }
    // If a course was mentioned with a policy/refusal intent (discount, job, demo, seats, accreditation), answer that intent first
    const policyOverride = new Set(["discount", "job", "demo", "seats", "accreditation", "expensive", "mode", "internship"]);
    if (intent && policyOverride.has(intent.id)) {
      return { reply: intent.answer, lastCourseId: activeCourse.id };
    }
    // Default course summary
    const reply = `${activeCourse.name}\nDuration: ${activeCourse.duration}\nReference fee: ${formatINR(activeCourse.fee)}\nEMI (with ₹3,000 initial payment): ${activeCourse.emi}\n\n${activeCourse.details}\n\nWould you like batch timings or a demo?`;
    return { reply, lastCourseId: activeCourse.id };
  }

  if (intent) {
    return { reply: intent.answer, lastCourseId: lastCourse?.id ?? null };
  }

  return { reply: data.fallback, lastCourseId: lastCourse?.id ?? null };
}
