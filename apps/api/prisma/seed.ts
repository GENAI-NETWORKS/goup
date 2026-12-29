import { db } from "../src/db.js";
import { defaultSettings, generateStudentPassword, json } from "../src/core.js";

const pages = {
  ABOUT: `# About Gen-AI Tech
Gen-AI Tech is a global technology partner focused on practical digital solutions and AI-enabled learning.
GoUp brings structured interviews to college students, helping educators review technical knowledge and communication skills.
## Your assessment
You will answer questions from the domains selected by your college. Read the instructions carefully and complete the system check before starting.`,
  INSTRUCTIONS: `# Interview rules
Keep your camera and microphone available throughout the assessment. Sit in a well-lit space and face the camera.
- Keep exactly one face visible and look forward.
- Do not use a mobile phone during the assessment.
- Keep the interview in full screen. Exiting full screen ends the attempt.
- Switching tabs, leaving the window, refreshing, closing the page or using browser Back ends the attempt.
- Sustained camera, face, head-position or phone violations receive warnings according to the configured limit. The next violation ends the attempt.
- A camera disconnection ends the attempt after the configured reconnect window.
- The assessment ends when its timer expires. Saved answers are submitted.
Copy, paste and context-menu actions are unavailable during the interview.`,
  CONSENT: `I consent to camera and microphone access for the interview and to storage of my profile, answers, assessment events and violation snapshots for review. Spoken answers may be processed by the browser speech service. Text and spoken responses may be sent to the configured AI scoring provider for feedback.`
};
const bank = [
  { domain: "Python", type: "SINGLE" as const, difficulty: "EASY" as const, topic: "Types", prompt: "Which Python type stores an ordered, mutable sequence?", options: [{ text: "list", correct: true }, { text: "tuple", correct: false }, { text: "set", correct: false }], modelAnswer: "", keywords: [] },
  { domain: "Python", type: "TEXT" as const, difficulty: "MEDIUM" as const, topic: "Functions", prompt: "Explain the difference between a list and a generator.", options: [], modelAnswer: "A list stores its elements in memory. A generator produces values lazily as they are requested.", keywords: ["lazy", "memory", "iterator"] },
  { domain: "Python", type: "MULTIPLE" as const, difficulty: "HARD" as const, topic: "Iteration", prompt: "Which of these produce iterators in Python 3?", options: [{ text: "iter([1, 2])", correct: true }, { text: "enumerate([1, 2])", correct: true }, { text: "[1, 2]", correct: false }], modelAnswer: "", keywords: [] },
  { domain: "Java", type: "SINGLE" as const, difficulty: "EASY" as const, topic: "Classes", prompt: "Which keyword defines a Java class?", options: [{ text: "class", correct: true }, { text: "define", correct: false }, { text: "struct", correct: false }], modelAnswer: "", keywords: [] },
  { domain: "Java", type: "TEXT" as const, difficulty: "MEDIUM" as const, topic: "Interfaces", prompt: "What is the purpose of an interface in Java?", options: [], modelAnswer: "An interface defines a contract that implementing classes agree to satisfy.", keywords: ["contract", "implements"] },
  { domain: "Java", type: "SPOKEN" as const, difficulty: "HARD" as const, topic: "Concurrency", prompt: "Explain how a Java synchronized block coordinates threads.", options: [], modelAnswer: "A synchronized block acquires a monitor lock, providing mutual exclusion and memory visibility.", keywords: ["monitor", "lock", "visibility"] },
  { domain: "HR", type: "SPOKEN" as const, difficulty: "EASY" as const, topic: "Communication", prompt: "Describe a time you worked successfully in a team.", options: [], modelAnswer: "A clear example describing the situation, contribution and outcome.", keywords: ["team", "contribution", "outcome"] },
  { domain: "HR", type: "TEXT" as const, difficulty: "MEDIUM" as const, topic: "Conflict", prompt: "How would you handle a disagreement with a teammate?", options: [], modelAnswer: "Listen to both perspectives, clarify the shared goal and agree on a practical next step.", keywords: ["listen", "goal", "resolve"] },
  { domain: "HR", type: "SINGLE" as const, difficulty: "HARD" as const, topic: "Prioritisation", prompt: "Two urgent tasks have conflicting deadlines. What is the best first step?", options: [{ text: "Clarify impact and priorities with stakeholders", correct: true }, { text: "Choose the easier task without discussion", correct: false }, { text: "Wait for the deadlines to pass", correct: false }], modelAnswer: "", keywords: [] }
];
async function seed() {
  await db.user.upsert({ where: { email: "admin@goup.local" }, update: {}, create: { email: "admin@goup.local", role: "ADMIN" } });
  for (const name of ["Python", "Java", "HR"]) {
    const domain = await db.domain.upsert({ where: { name }, update: {}, create: { name } });
    for (const q of bank.filter(q => q.domain === name)) {
      if (await db.question.findFirst({ where: { domainId: domain.id, prompt: q.prompt } })) continue;
      const { domain: _domain, options, ...data } = q;
      await db.question.create({ data: { ...data, marks: 2, domainId: domain.id, options: { create: options.map((o, position) => ({ ...o, position })) } } });
    }
  }
  for (const [kind, body] of Object.entries(pages)) {
    const k = kind as "ABOUT" | "INSTRUCTIONS" | "CONSENT";
    if (!await db.contentPage.findFirst({ where: { kind: k } })) await db.contentPage.create({ data: { kind: k, version: 1, body } });
  }
  await db.setting.upsert({ where: { id: "proctoring" }, update: {}, create: { id: "proctoring", value: json(defaultSettings) } });
  const student = await db.user.upsert({ where: { email: "alex.student@example.test" }, update: {}, create: {
    email: "alex.student@example.test", role: "STUDENT", profile: { create: { name: "Alex Morgan", registerNumber: "GUP001", password: generateStudentPassword(), college: "Example College", department: "Computer Science" } }
  } });
  if (!await db.test.findFirst({ where: { title: "Foundations interview" } })) {
    const domains = await db.domain.findMany({ where: { name: { in: ["Python", "Java", "HR"] } } });
    const test = await db.test.create({ data: { title: "Foundations interview", published: true, durationMinutes: 30, questionSeconds: 0,
      passPercent: 60, negativeMarks: 0.5, randomize: true, attemptLimit: 1,
      rules: { create: domains.map(d => ({ domainId: d.id, easy: 1, medium: 1, hard: 1 })) } } });
    await db.assignment.create({ data: { userId: student.id, testId: test.id } });
  }
}
seed().then(() => console.log("GoUp seed complete.")).finally(() => db.$disconnect());
