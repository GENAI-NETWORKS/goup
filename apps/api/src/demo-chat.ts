type ChatLine = { role: "user" | "assistant"; content: string };

export function demoFallback(messages: ChatLine[]): string | null {
  const lines = messages.filter(m => m.role === "user").map(m => m.content);
  let start = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/\b(book|schedule|confirm|want|need|free)\b.*\b(demo|session|visit)\b|\bdemo\b.*\b(book|schedule)\b/i.test(lines[i])) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  const last = messages[messages.length - 1];
  const previous = messages[messages.length - 2];
  if (last?.role === "user" && start < lines.length - 1 &&
      previous?.role === "assistant" && !previous.content.includes("preferred course or domain")) return null;
  const text = lines.slice(start).join(" ");
  const domains = ["Full Stack Python", "Full Stack Java", "Full Stack R", "Full Stack Development", "Data Science", "Data Analyst", "Generative AI", "AI Agent Development", "Machine Learning", "Deep Learning", "Prompt Engineering", "Power BI", "Cyber Security", "UI/UX Designing", "AWS", "Microsoft Azure", "Cloud Computing", "DevOps", "Python", "Java", "LLM", "SLM", "VLM", "GPT"];
  let domain = domains.find(d => text.toLowerCase().includes(d.toLowerCase()));
  if (!domain) {
    const shortMap: [RegExp, string][] = [
      [/\bds\b/i, "Data Science"],
      [/\bda\b/i, "Data Analyst"],
      [/\bml\b/i, "Machine Learning"],
      [/\bdl\b/i, "Deep Learning"],
      [/\bgen[\s-]*ai\b/i, "Generative AI"],
      [/\bai\s*agents?\b/i, "AI Agent Development"],
      [/\bui\s*\/?\s*ux\b/i, "UI/UX Designing"],
      [/\bfs\b/i, "Full Stack Development"],
      [/\bcyber\b/i, "Cyber Security"],
      [/\bai\b/i, "Generative AI"]
    ];
    domain = shortMap.find(([re]) => re.test(text))?.[1];
  }
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  let date = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (!date && /\btoday\b/i.test(text)) {
    date = today;
  } else if (!date && /\btomorrow\b/i.test(text)) {
    const base = new Date(today + "T00:00:00Z");
    base.setUTCDate(base.getUTCDate() + 1);
    date = base.toISOString().slice(0, 10);
  }
  if (!date) {
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const day = days.findIndex(d => new RegExp("\\b" + d + "\\b", "i").test(text));
    if (day >= 0) {
      const base = new Date(today + "T00:00:00Z");
      base.setUTCDate(base.getUTCDate() + ((day - base.getUTCDay() + 7) % 7 || 7));
      date = base.toISOString().slice(0, 10);
    }
  }
  const match = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  let time: string | undefined;
  if (match && +match[1] >= 1 && +match[1] <= 12 && +(match[2] || 0) < 60) {
    const hour = +match[1] % 12 + (match[3].toLowerCase() === "pm" ? 12 : 0);
    time = String(hour).padStart(2, "0") + ":" + (match[2] || "00");
  }
  if (!domain || !date || !time) return "Please share your preferred course or domain, date, and time for the demo (Monday to Saturday, 10 AM to 6 PM IST).";
  return "Please review your requested demo details and confirm your booking.\n\n" + "```demo\n" +
    JSON.stringify({ domain, date, time }) + "\n```";
}
