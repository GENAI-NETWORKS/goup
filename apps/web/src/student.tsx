import { DemoBooking, type DemoDetails } from "./demo-booking";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorText } from "./api";
import { Brand, Empty, Field, Icon, Markdown, Notice, Panel, Skeleton, StatusChip } from "./ui";
import { useProctor, type Settings, type ViolationType } from "./proctor";

const defaults: Settings = {
  warningLimit: 1, yaw: 25, pitch: 20, violationSeconds: 2, reconnectSeconds: 5,
  rules: { head: true, noFace: true, multiple: true, phone: true, camera: true }
};
const LETTERS = ["A", "B", "C", "D"] as const;
type Answer = { selected: string[]; text: string };
type Pending = { questionId: string; response: Answer };
const blankAnswer = (): Answer => ({ selected: [], text: "" });

function supported() {
  const ua = navigator.userAgent;
  return !/Android|iPhone|iPad|Mobile|OPR\/|EdgA\/|EdgiOS\//.test(ua) && /Chrome\//.test(ua) && !/Firefox\//.test(ua);
}

function Avatar() {
  return (
    <div className="avatar" aria-label="AI interviewer">
      <div className="avatar-inner">
        <svg viewBox="0 0 120 90" aria-hidden="true">
          <path d="M28 47q32-30 64 0" fill="none" stroke="rgba(255,255,255,.38)" strokeWidth="2" />
          <ellipse cx="45" cy="45" rx="5" ry="9" fill="white" />
          <ellipse cx="75" cy="45" rx="5" ry="9" fill="white" />
          <path d="M48 65q12 10 24 0" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

type StudentSession = { userId: string; username: string };
function extractCandidateName(username: string) {
  const match = username.trim().match(/^[A-Za-z]+/);
  const base = match ? match[0] : username.trim().split(/[^A-Za-z0-9]+/)[0] || "Candidate";
  return base.charAt(0).toUpperCase() + base.slice(1).toLowerCase();
}
function loadSession(): StudentSession | null {
  try {
    const raw = sessionStorage.getItem("goup-student");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentSession>;
    return parsed.userId && parsed.username ? { userId: parsed.userId, username: parsed.username } : null;
  } catch { return null; }
}

function WaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t = 0;

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      if (!canvas || !ctx) return;
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      const cy = h * 0.5;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, "rgba(239, 68, 68, 0.36)");
      grad.addColorStop(0.28, "rgba(219, 39, 119, 0.34)");
      grad.addColorStop(0.54, "rgba(124, 58, 237, 0.36)");
      grad.addColorStop(0.78, "rgba(59, 130, 246, 0.34)");
      grad.addColorStop(1.0, "rgba(6, 182, 212, 0.34)");

      const lines = 26;
      const step = Math.max(10, Math.floor(w / 90));

      for (let i = 0; i < lines; i++) {
        const p = i / (lines - 1);
        const spread = (p - 0.5) * 2;
        const phase = t * (0.55 + p * 0.18) + p * 2.2;
        const amp = 46 + Math.sin(p * Math.PI) * 58;

        ctx.beginPath();
        for (let x = -20; x <= w + 20; x += step) {
          const nx = x / Math.max(1, w);
          const env = 0.55 + 0.45 * Math.sin(nx * Math.PI);
          const y =
            cy +
            Math.sin(nx * 5.2 + phase) * amp * env +
            Math.sin(nx * 9.8 - t * 0.4 + spread * 1.4) * (18 + Math.abs(spread) * 14) +
            spread * 28 * Math.cos(nx * 3.1 + t * 0.25);
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.15 + Math.sin(p * Math.PI) * 1.25;
        ctx.globalAlpha = 0.24 + Math.sin(p * Math.PI) * 0.32;
        ctx.stroke();
      }

      ctx.restore();
      if (!reduced) {
        t += 0.014;
        raf = requestAnimationFrame(draw);
      }
    }

    resize();
    draw();
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="wave-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="wave-canvas" />
    </div>
  );
}

function WarningTriangle() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 2.5 1.8 20.5h20.4L12 2.5Z" fill="#facc15" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="11" y="9" width="2" height="6" rx="1" fill="#111827" />
      <circle cx="12" cy="17.5" r="1.1" fill="#111827" />
    </svg>
  );
}

function AudioQuestionPlayer({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [plays, setPlays] = useState(0);

  useEffect(() => {
    return () => {
      try { window.speechSynthesis?.cancel(); } catch {}
    };
  }, [text]);

  function play() {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(v => /aria|jenny|sonia|natasha|neerja|heera|zira|samantha|karen|victoria|google uk english female|google us english/i.test(v.name) && /^en/i.test(v.lang)) ??
        voices.find(v => /female|woman/i.test(v.name) && /^en/i.test(v.lang)) ??
        voices.find(v => /^en-(us|gb|in)/i.test(v.lang)) ??
        voices.find(v => /^en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      utter.lang = preferred?.lang || "en-US";
      utter.rate = 0.96;
      utter.pitch = 1.12;
      utter.volume = 1;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setPlays(p => p + 1);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  }

  function stop() {
    try { window.speechSynthesis?.cancel(); } catch {}
    setSpeaking(false);
  }

  return (
    <div
      className="inset"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        flexWrap: "wrap",
        padding: "14px 16px",
        marginBottom: 14,
        background: "linear-gradient(135deg, rgba(37,99,235,0.08), rgba(124,58,237,0.08))",
        borderColor: "rgba(99,102,241,0.3)"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            background: speaking ? "linear-gradient(135deg, #2563eb, #7c3aed)" : "var(--primary-soft)",
            color: speaking ? "#fff" : "var(--primary)"
          }}
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 5 6 9H2v6h4l5 4V5Z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M19 5a9 9 0 0 1 0 14" />
          </svg>
        </div>
        <div>
          <strong style={{ display: "block", fontSize: "0.95rem" }}>
            {speaking ? "Playing audio question..." : "Listen to the audio question"}
          </strong>
          <small style={{ color: "var(--text-muted)" }}>
            {plays === 0 ? "Click Play to hear the question, then write your answer below." : `Played ${plays} time${plays === 1 ? "" : "s"}.`}
          </small>
        </div>
      </div>
      <div className="toolbar" style={{ gap: 8 }}>
        <button type="button" onClick={play}>
          {speaking ? "Replay" : plays > 0 ? "Replay audio" : "Play audio"}
        </button>
        {speaking && (
          <button type="button" className="secondary" onClick={stop}>
            Stop
          </button>
        )}
      </div>
    </div>
  );
}

type CodingTestCase = { input: string; expected: string };
type CodingMeta = { kind: "python"; starterCode: string; testCases: CodingTestCase[] };
type TestResult = { input: string; expected: string; actual: string; passed: boolean; error?: string };

let pyodidePromise: Promise<any> | null = null;
function loadPyodideRuntime(): Promise<any> {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = new Promise((resolve, reject) => {
    const win = window as any;
    const init = () => {
      win.loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" })
        .then(resolve)
        .catch((err: unknown) => { pyodidePromise = null; reject(err); });
    };
    if (win.loadPyodide) { init(); return; }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
    script.async = true;
    script.onload = init;
    script.onerror = () => { pyodidePromise = null; reject(new Error("Could not load Python runtime.")); };
    document.head.appendChild(script);
  });
  return pyodidePromise;
}

function stripPytestMarker(text: string): string {
  return text.replace(/\n?# __PYTEST_RESULT__:\d+\/\d+\s*$/, "");
}

function PythonCodingRunner({
  coding,
  value,
  onChange
}: {
  coding: CodingMeta;
  value: string;
  onChange: (nextText: string) => void;
}) {
  const code = value ? stripPytestMarker(value) : coding.starterCode;
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [results, setResults] = useState<TestResult[] | null>(null);

  async function runTests() {
    setRunning(true);
    setStatus("Loading Python 3 runtime...");
    setResults(null);
    try {
      const py = await loadPyodideRuntime();
      const out: TestResult[] = [];
      let passedCount = 0;

      for (const tc of coding.testCases) {
        try {
          py.globals.set("__student_code__", code);
          py.globals.set("__test_input__", tc.input);
          const actualRaw = await py.runPythonAsync(`
import sys, io
_old_in, _old_out = sys.stdin, sys.stdout
sys.stdin = io.StringIO(__test_input__)
sys.stdout = _buf = io.StringIO()
try:
    _ns = {"__name__": "__main__"}
    exec(__student_code__, _ns)
finally:
    sys.stdin, sys.stdout = _old_in, _old_out
_buf.getvalue()
`);
          const actual = String(actualRaw ?? "").trim();
          const expected = tc.expected.trim();
          const passed = actual === expected;
          if (passed) passedCount++;
          out.push({ input: tc.input, expected, actual, passed });
        } catch (err: any) {
          out.push({
            input: tc.input,
            expected: tc.expected.trim(),
            actual: "",
            passed: false,
            error: String(err?.message || err).split("\n").slice(-3).join(" ")
          });
        }
      }

      setResults(out);
      setStatus(`Passed ${passedCount} of ${coding.testCases.length} test cases.`);
      onChange(`${code}\n# __PYTEST_RESULT__:${passedCount}/${coding.testCases.length}`);
    } catch (err: any) {
      setStatus(err?.message || "Failed to execute Python code.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="form" style={{ gap: 12 }}>
      <div className="toolbar" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <StatusChip tone="primary">Python 3 only</StatusChip>
        <button type="button" disabled={running || !code.trim()} onClick={() => void runTests()}>
          {running ? "Running tests..." : "Run Python tests"}
        </button>
      </div>
      <textarea
        rows={11}
        spellCheck={false}
        value={code}
        placeholder="# Write your Python 3 code here (use input() and print())"
        onChange={e => onChange(e.target.value)}
        style={{
          width: "100%",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
          fontSize: "0.92rem",
          lineHeight: 1.5,
          background: "#0f172a",
          color: "#e2e8f0",
          borderColor: "#334155",
          borderRadius: 10,
          padding: "12px 14px"
        }}
      />
      {status && (
        <div style={{ fontSize: "0.88rem", fontWeight: 600, color: results?.every(r => r.passed) ? "#16a34a" : "var(--text-muted)" }}>
          {status}
        </div>
      )}
      {results && (
        <div className="form" style={{ gap: 8 }}>
          {results.map((r, i) => (
            <div
              key={i}
              className="inset"
              style={{
                padding: "10px 12px",
                borderColor: r.passed ? "#16a34a" : "#dc2626",
                background: r.passed ? "rgba(22,163,74,0.08)" : "rgba(220,38,38,0.08)"
              }}
            >
              <div className="toolbar" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                <strong style={{ fontSize: "0.86rem" }}>Test case {i + 1}</strong>
                <StatusChip tone={r.passed ? "success" : "danger"}>{r.passed ? "PASS" : "FAIL"}</StatusChip>
              </div>
              <div style={{ fontSize: "0.82rem", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                <div>Input: {r.input || "(empty)"}</div>
                <div>Expected: {r.expected}</div>
                <div>{r.error ? `Error: ${r.error}` : `Output: ${r.actual || "(empty)"}`}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudentShell({
  title,
  session,
  onLogout,
  dark,
  toggleDark,
  activeTab,
  onTab,
  children
}: {
  title: string;
  session: StudentSession | null;
  onLogout?: () => void;
  dark: boolean;
  toggleDark: () => void;
  activeTab?: "interviews" | "counsellor";
  onTab?: (tab: "interviews" | "counsellor") => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const showWave = activeTab === "interviews" || activeTab === "counsellor";
  return (
    <div className={`admin-shell${showWave ? " student-float-shell" : ""}${collapsed ? " collapsed" : ""}`}>
      {showWave && <WaveBackground />}
      <aside className="cmd-sidebar">
        <div className="cmd-brand">
          <span className="brand-mark"><img src="/brand/favicon-180.png" alt="" width="38" height="38" /></span>
          <div className="cmd-brand-text">
            <strong>GoUp</strong>
            <small>Gen-AI Tech</small>
          </div>
          <button
            type="button"
            className="cmd-brand-toggle"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={15} />
          </button>
        </div>

        <nav aria-label="Student navigation">
          <a
            href="#interviews"
            className={!activeTab || activeTab === "interviews" ? "active" : ""}
            onClick={e => { e.preventDefault(); onTab?.("interviews"); }}
          >
            <Icon name="templates" size={18} />
            <span className="cmd-nav-label">{session ? "Interviews" : "Student sign in"}</span>
          </a>
          {session && onTab && (
            <a
              href="#counsellor"
              className={activeTab === "counsellor" ? "active" : ""}
              onClick={e => { e.preventDefault(); onTab("counsellor"); }}
            >
              <Icon name="sparkles" size={18} />
              <span className="cmd-nav-label">Career counsellor</span>
            </a>
          )}
        </nav>

        {session && onLogout && (
          <div className="cmd-side-bottom">
            <button type="button" className="cmd-signout-btn" onClick={onLogout} aria-label="Sign out" title="Sign out">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span className="cmd-nav-label">Sign out</span>
            </button>
          </div>
        )}
      </aside>

      <div className={`cmd-main${showWave ? " dark-footer" : ""}`}>
        <main className="cmd-content">{children}</main>
        <footer>
          GoUp <span>·</span> <a href="https://genaitechnology.in" target="_blank" rel="noopener noreferrer">Gen-AI Tech | Global Technology Partner</a>
        </footer>
      </div>
    </div>
  );
}

type ChatMessage = { role: "user" | "assistant"; content: string };
const STARTER_PROMPTS = [
  "Which IT course suits my career goals?",
  "Tell me about Neural Gen-AI Networks",
  "Book a free demo session",
  "Suggest an AI / Generative AI roadmap"
];

type RoadmapData = {
  title?: string;
  unit?: string;
  steps: { label: string; value: number }[];
  sequence?: string[];
  approach?: string;
  note?: string;
};

function RoadmapVisual({ data }: { data: RoadmapData }) {
  const rawMax = Math.max(...data.steps.map(s => Number(s.value) || 0), 0.1);
  const unitRaw = (data.unit || "months").toLowerCase();
  const isMonth = unitRaw.startsWith("month");
  const convertToWeeks = isMonth && rawMax <= 1;
  const displayUnit = convertToWeeks ? "weeks" : unitRaw;
  const steps = data.steps.map(s => ({
    label: s.label,
    value: convertToWeeks ? Number(((Number(s.value) || 0) * 4).toFixed(1)) : Number(s.value) || 0
  }));
  const maxVal = Math.max(1, Math.ceil(Math.max(...steps.map(s => s.value))));
  const ticks = Array.from({ length: maxVal + 1 }, (_, i) => maxVal - i);
  const unitLabel = (n: number) => (n === 1 ? displayUnit.replace(/s$/, "") : displayUnit);
  const shortUnit = displayUnit.startsWith("week") ? "wk" : displayUnit.startsWith("month") ? "mo" : displayUnit;

  return (
    <div className="roadmap-visual">
      <p className="roadmap-caption">
        {data.title || "Suggested learning duration; depends on practice and prior experience."}
      </p>
      <div className="roadmap-chart" role="img" aria-label="Learning duration chart">
        <div className="roadmap-yaxis" aria-hidden="true">
          {ticks.map(t => (
            <span key={t}>{t} {unitLabel(t)}</span>
          ))}
        </div>
        <div className="roadmap-plot">
          <div className="roadmap-grid" aria-hidden="true">
            {ticks.map(t => <div key={t} className="roadmap-gridline" />)}
          </div>
          <div className="roadmap-bars">
            {steps.map((s, i) => {
              const pct = Math.max(8, Math.min(100, (s.value / maxVal) * 100));
              return (
                <div key={`${s.label}-${i}`} className="roadmap-col">
                  <div className="roadmap-bar-wrap">
                    <div className="roadmap-bar" style={{ height: `${pct}%` }} title={`${s.label}: ${s.value} ${unitLabel(s.value)}`}>
                      <span className="roadmap-bar-val">{s.value} {shortUnit}</span>
                    </div>
                  </div>
                  <span className="roadmap-label">{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="roadmap-seq-box">
        {data.sequence && data.sequence.length > 0 && (
          <>
            <div className="roadmap-seq-title">Remember the learning sequence:</div>
            <div className="roadmap-seq-flow">
              {data.sequence.join(" \u2192 ")}
            </div>
          </>
        )}
        <div className="roadmap-divider" />
        <p className="roadmap-approach">
          <strong>Learning approach:</strong> {data.approach || "10% Concepts + 90% Hands-on Practical Training."}
        </p>
        <p className="roadmap-note">
          {data.note || "Build at least 5 real-world projects and maintain a GitHub portfolio."}
        </p>
      </div>
    </div>
  );
}

type CardsData = {
  title?: string;
  items: { icon?: string; label: string; value: string }[];
};

function CardIcon({ label, color }: { label: string; color: string }) {
  const l = label.toLowerCase();
  const props = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  if (/hour|time|duration|schedule|batch/.test(l)) return <svg {...props}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>;
  if (/project|portfolio|lab|build/.test(l)) return <svg {...props}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="m9 13 2 2 4-4"/></svg>;
  if (/cert|award|skill|badge/.test(l)) return <svg {...props}><circle cx="12" cy="8" r="5"/><path d="M8.5 13 7 21l5-3 5 3-1.5-8"/></svg>;
  if (/address|location|map|office|campus/.test(l)) return <svg {...props}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>;
  if (/phone|contact|call|whatsapp/.test(l)) return <svg {...props}><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L9 11a16 16 0 0 0 4 4l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/></svg>;
  if (/role|career|job|support|mentor|team/.test(l)) return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/></svg>;
  return <svg {...props}><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>;
}

const CARD_THEMES = [
  { cls: "grad-blue", color: "#0369a1" },
  { cls: "grad-green", color: "#047857" },
  { cls: "grad-orange", color: "#c2410c" },
  { cls: "grad-purple", color: "#6d28d9" }
] as const;

function CardsVisual({ data }: { data: CardsData }) {
  return (
    <div className="visual-card-group">
      {data.title && <div className="visual-group-title">{data.title}</div>}
      <div className="visual-cards-grid grad-cards-grid">
        {data.items.map((item, i) => {
          const theme = CARD_THEMES[i % CARD_THEMES.length];
          const isLocation = /\b(address|location|map)\b/i.test(item.label);
          const isWebsite = /\bwebsite\b/i.test(item.label) && /^https?:\/\//i.test(item.value.trim());
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Neural Gen-AI Networks ${item.value}`)}`;
          return (
            <div key={i} className={`visual-grad-card ${theme.cls}`}>
              <svg className="visual-grad-wave" viewBox="0 0 260 120" preserveAspectRatio="none" aria-hidden="true">
                <path d="M60 120 C130 95, 175 45, 260 28 L260 120 Z" fill="rgba(255,255,255,0.16)" />
                <path d="M110 120 C165 98, 200 60, 260 48 L260 120 Z" fill="rgba(255,255,255,0.14)" />
              </svg>
              <div className="visual-grad-icon">
                <CardIcon label={item.label} color={theme.color} />
              </div>
              <div className="visual-grad-divider" aria-hidden="true" />
              <div className="visual-grad-text">
                {isLocation ? (
                  <a className="visual-grad-value visual-grad-link" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                    {item.value}
                    <span className="visual-grad-sublink">Open in Google Maps →</span>
                  </a>
                ) : isWebsite ? (
                  <a className="visual-grad-value visual-grad-link" href={item.value.trim()} target="_blank" rel="noopener noreferrer">
                    {item.value}
                  </a>
                ) : (
                  <strong className="visual-grad-value">{item.value}</strong>
                )}
                <span className="visual-grad-label">{item.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type FeesData = {
  title?: string;
  initial?: string;
  items: { course: string; duration?: string; fee: string; emi?: string }[];
};

function FeesVisual({ data }: { data: FeesData }) {
  return (
    <div className="visual-card-group">
      <div className="visual-fees-head">
        <div className="visual-group-title">{data.title || "Course Fees & EMI"}</div>
        {data.initial && <span className="visual-fee-badge">Start with {data.initial}</span>}
      </div>
      <div className="visual-fees-grid">
        {data.items.map((item, i) => (
          <div key={i} className="visual-fee-row">
            <div>
              <strong className="visual-fee-course">{item.course}</strong>
              {item.duration && <span className="visual-fee-dur">{item.duration}</span>}
            </div>
            <div className="visual-fee-right">
              <strong className="visual-fee-amt">{item.fee}</strong>
              {item.emi && <span className="visual-fee-emi">{item.emi}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type WhatsappData = {
  phone?: string;
  label?: string;
  message: string;
};

function ChatMessageBody({
  content,
  onQuickReply,
  showActions = true
}: {
  content: string;
  onQuickReply?: (text: string) => void;
  showActions?: boolean;
}) {
  type Block =
    | { kind: "text"; value: string }
    | { kind: "roadmap"; data: RoadmapData }
    | { kind: "cards"; data: CardsData }
    | { kind: "fees"; data: FeesData }
    | { kind: "actions"; items: string[] }
    | { kind: "demo"; data: DemoDetails };
  const parts: Block[] = [];
  const regex = /```(roadmap|cards|fees|actions|whatsapp|demo)\s*([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ kind: "text", value: content.slice(lastIndex, match.index).trim() });
    }
    const type = match[1] as "roadmap" | "cards" | "fees" | "actions" | "whatsapp" | "demo";
    try {
      const parsed = JSON.parse(match[2].trim()) as unknown;
      if (type === "roadmap" && Array.isArray((parsed as RoadmapData).steps) && (parsed as RoadmapData).steps.length > 0) {
        parts.push({ kind: "roadmap", data: parsed as RoadmapData });
      } else if (type === "cards" && Array.isArray((parsed as CardsData).items) && (parsed as CardsData).items.length > 0) {
        parts.push({ kind: "cards", data: parsed as CardsData });
      } else if (type === "fees" && Array.isArray((parsed as FeesData).items) && (parsed as FeesData).items.length > 0) {
        parts.push({ kind: "fees", data: parsed as FeesData });
      } else if (type === "actions" && Array.isArray(parsed) && parsed.length > 0) {
        const items = parsed
          .map(x => {
            if (typeof x === "string") return x.trim();
            if (x && typeof x === "object") {
              const o = x as Record<string, unknown>;
              const v = o.label ?? o.text ?? o.title ?? o.value ?? o.name;
              return typeof v === "string" ? v.trim() : "";
            }
            return "";
          })
          .filter(Boolean);
        if (items.length > 0) parts.push({ kind: "actions", items });
      } else if (type === "whatsapp" && typeof (parsed as WhatsappData).message === "string") {
        const message = (parsed as WhatsappData).message;
        const domain = message.match(/(?:demo session|demo) for (.+?)(?: on |\.|$)/i)?.[1];
        parts.push({ kind: "demo", data: { domain } });
      } else if (type === "demo" && parsed && typeof parsed === "object") {
        const d = parsed as DemoDetails;
        parts.push({ kind: "demo", data: {
          domain: typeof d.domain === "string" ? d.domain : "",
          date: typeof d.date === "string" ? d.date : "",
          time: typeof d.time === "string" ? d.time : ""
        } });
      }
    } catch {
      parts.push({ kind: "text", value: match[0] });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    parts.push({ kind: "text", value: content.slice(lastIndex).trim() });
  }
  if (parts.length === 0) return <Markdown body={content} />;
  return (
    <>
      {parts.map((p, i) =>
        p.kind === "roadmap" ? <RoadmapVisual key={i} data={p.data} />
          : p.kind === "cards" ? <CardsVisual key={i} data={p.data} />
            : p.kind === "fees" ? <FeesVisual key={i} data={p.data} />
              : p.kind === "demo" ? (
                <div key={i} className="visual-actions-row"><DemoBooking details={p.data} /></div>
              )
              : p.kind === "actions" ? (
                showActions ? (
                  <div key={i} className="visual-actions-row">
                    {p.items.map(label => (
                      <button key={label} type="button" className="visual-action-btn" onClick={() => onQuickReply?.(label)}>
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null
              )
              : <Markdown key={i} body={p.value} />
      )}
    </>
  );
}

function CareerCounsellor({ candidateName }: { candidateName: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const latestReplyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    if (busy) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
    } else if (latestReplyRef.current) {
      const top = latestReplyRef.current.getBoundingClientRect().top
        - scroller.getBoundingClientRect().top + scroller.scrollTop - 16;
      scroller.scrollTo({
        top: Math.max(0, top),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
      });
    }
  }, [messages, busy]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const res = await api<{ reply: string }>("/student/chat", "POST", {
        candidateName,
        messages: next.slice(-20)
      });
      setMessages(old => [...old, { role: "assistant", content: res.reply }]);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gemini-chat">
      <div className="gemini-chat-scroll" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="gemini-empty">
            <h1 className="gemini-hello">Hi, {candidateName}</h1>
            <p className="gemini-empty-sub">How can I help shape your career today?</p>
            <div className="gemini-chips">
              {STARTER_PROMPTS.map(p => (
                <button key={p} type="button" className="gemini-chip" disabled={busy} onClick={() => void send(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="gemini-thread">
            {messages.map((m, i) => (
              <div key={i} className={`gemini-msg ${m.role}`}
                ref={m.role === "assistant" && i === messages.length - 1 ? latestReplyRef : undefined}>
                {m.role === "assistant" && (
                  <span className="gemini-spark" aria-hidden="true">
                    <Icon name="sparkles" size={16} />
                  </span>
                )}
                <div className="gemini-msg-body">
                  {m.role === "assistant" ? (
                    <ChatMessageBody
                      content={m.content}
                      showActions={i === messages.length - 1}
                      onQuickReply={text => void send(text)}
                    />
                  ) : m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="gemini-msg assistant is-thinking">
                <span className="gemini-spark" aria-hidden="true">
                  <Icon name="sparkles" size={16} />
                </span>
                <div className="gemini-msg-body gemini-thinking">
                  <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
                  <span>Thinking...</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {error && <div className="gemini-error-wrap"><Notice error>{error}</Notice></div>}

      <form className="gemini-composer" onSubmit={e => { e.preventDefault(); void send(input); }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask your career counsellor anything..."
          disabled={busy}
        />
        <button type="submit" className="gemini-send" disabled={busy || !input.trim()} aria-label="Send message">
          <Icon name="arrowRight" size={18} />
        </button>
      </form>
    </div>
  );
}

function StudentHome({ dark, toggleDark }: { dark: boolean; toggleDark: () => void }) {
  const nav = useNavigate(); const qc = useQueryClient();
  const [session, setSession] = useState<StudentSession | null>(loadSession);
  const [tab, setTab] = useState<"interviews" | "counsellor">(() =>
    loadSession() && sessionStorage.getItem("goup-student-tab") === "counsellor" ? "counsellor" : "interviews"
  );
  useEffect(() => {
    if (session) sessionStorage.setItem("goup-student-tab", tab);
  }, [session, tab]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const assignments = useQuery({
    queryKey: ["assignments", session?.userId],
    queryFn: () => api(`/assignments?userId=${encodeURIComponent(session!.userId)}`),
    enabled: !!session,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true
  });

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const result = await api<StudentSession>("/student/login", "POST", { username, password });
      sessionStorage.setItem("goup-student", JSON.stringify(result));
      setSession(result); setPassword(""); setTab("interviews");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("goup-student");
    sessionStorage.removeItem("goup-student-tab");
    setSession(null); setUsername(""); setPassword(""); setError("");
  }

  async function start(testId: string) {
    if (!session) return;
    try {
      const a = await api("/attempts", "POST", { userId: session.userId, testId });
      qc.setQueryData(["attempt", a.id], a);
      nav(`/student/${a.id}`);
    } catch (e) { setError(errorText(e)); }
  }

  if (!session) {
    return (
      <main className="login-screen">
        <video
          className="login-bg-video"
          src="/brand/login-bg.mp4"
          poster="/brand/login-bg.jpg"
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
        />
        <div className="login-bg-overlay" aria-hidden="true" />
        <div className="login-stack">
          <div className="login-logo">
            <img src="/brand/favicon-180.png" alt="GoUp" width="78" height="78" />
          </div>
          <h1 className="login-title">Ready to shine?</h1>
          <p className="login-subtitle">Sign in and give it your best</p>

          <form className="login-form" onSubmit={e => void login(e)}>
            <input
              className="login-input"
              type="text"
              autoComplete="username"
              placeholder="Username"
              aria-label="Username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
            />
            <input
              className="login-input"
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              aria-label="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
            {error && <div className="login-error" role="alert">{error}</div>}
            <button type="submit" className="login-submit" disabled={busy}>
              {busy ? "Signing in..." : "Login"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const candidateName = extractCandidateName(session.username);

  return (
    <StudentShell
      title={tab === "counsellor" ? "Career counsellor" : "Interviews"}
      session={session}
      onLogout={logout}
      dark={dark}
      toggleDark={toggleDark}
      activeTab={tab}
      onTab={setTab}
    >
      <div hidden={tab !== "counsellor"}>
        <CareerCounsellor candidateName={candidateName} />
      </div>
      {tab === "interviews" && (
        <div className="spotlight-stage">
          <div className="spotlight-card">
            <div className="orbit-wrap" aria-hidden="true">
              <div className="orbit-glow" />
              <div className="orbit-center">
                <img src="/brand/favicon-180.png" alt="GoUp" width="76" height="76" />
              </div>
              <span className="orbit-badge b1" title="AI Chip">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.5"/>
                  <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>
                </svg>
              </span>
              <span className="orbit-badge b2" title="Code">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/><path d="m14 4-4 16"/>
                </svg>
              </span>
              <span className="orbit-badge b3" title="Neural Network">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/>
                  <path d="m7.3 11 9.4-4M7.3 13l9.4 4M19 8.5v7"/>
                </svg>
              </span>
              <span className="orbit-badge b4" title="AI Intelligence"><Icon name="sparkles" size={19} /></span>
            </div>

            <h1 className="spotlight-title">Hi, {candidateName}</h1>
            <p className="spotlight-sub">
              Your AI-proctored interview workspace is ready. Keep your camera, mic, and full-screen mode enabled.
            </p>

            {error && <Notice error>{error}</Notice>}

            {assignments.isLoading ? (
              <div className="spotlight-meta">Loading your assigned interview...</div>
            ) : assignments.error ? (
              <Notice error>{errorText(assignments.error)}</Notice>
            ) : assignments.data?.length ? (
              <div className="spotlight-tests">
                {assignments.data.map((a: any) => (
                  <div className="spotlight-test" key={a.id}>
                    <div className="spotlight-test-info">
                      <strong>{a.test.title}</strong>
                    </div>
                    {a.attempts.some((x: any) => x.status === "TERMINATED") ? (
                      <div className="spotlight-pill danger"><WarningTriangle /> Terminated</div>
                    ) : a.attempts.some((x: any) => x.status === "COMPLETED") ? (
                      <button
                        type="button"
                        className="spotlight-cta"
                        onClick={() => {
                          const done = a.attempts.find((x: any) => x.status === "COMPLETED");
                          if (done) nav(`/student/${done.id}`);
                        }}
                      >
                        View result
                      </button>
                    ) : a.attempts.some((x: any) => x.status === "ACTIVE" || x.status === "PREPARING") ? (
                      <button
                        type="button"
                        className="spotlight-cta"
                        onClick={() => {
                          const active = a.attempts.find((x: any) => x.status === "ACTIVE" || x.status === "PREPARING");
                          if (active) nav(`/student/${active.id}`);
                        }}
                      >
                        Resume interview
                      </button>
                    ) : (
                      <button type="button" className="spotlight-cta" onClick={() => void start(a.testId)}>
                        Start interview
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="spotlight-tests">
                <div className="spotlight-meta">No tests assigned yet.</div>
                <button type="button" className="spotlight-cta" onClick={() => setTab("counsellor")}>
                  Ask Career Counsellor
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </StudentShell>
  );
}

function Interview({ id, dark, toggleDark }: { id: string; dark: boolean; toggleDark: () => void }) {
  const qc = useQueryClient(); const nav = useNavigate();
  const q = useQuery({ queryKey: ["attempt", id], queryFn: () => api(`/attempts/${id}`), refetchOnWindowFocus: false });
  const a = q.data;
  const [consent, setConsent] = useState(false); const [network, setNetwork] = useState(false);
  const [error, setError] = useState(""); const [warning, setWarning] = useState(""); const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({}); const [clock, setClock] = useState(Date.now());
  const [scoring, setScoring] = useState(false);
  const [starting, setStarting] = useState(false);
  const pending = useRef<Pending | undefined>(undefined); const timer = useRef<number | undefined>(undefined);
  const queued = useRef<Pending | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve()); const ending = useRef(false); const startedHere = useRef(false);
  const activeRef = useRef(false);

  const active = a?.status === "ACTIVE"; activeRef.current = active;
  const enabled = active || (a?.status === "PREPARING" && ["SYSTEM", "READY"].includes(a.phase));
  const settings: Settings = a?.settings ?? defaults;
  const endRef = useRef<(reason: string, beacon?: boolean) => void>(() => {});

  const proctor = useProctor(!!enabled, active, settings, (type: ViolationType, snapshot?: string) => {
    if (ending.current) return;
    if (type === "DISCONNECTED") { endRef.current("Camera disconnected"); return; }
    void api(`/attempts/${id}/violations`, "POST", { type, snapshot }).then(r => {
      if (r.terminated) { ending.current = true; setWarning("Attempt terminated due to a proctoring violation."); void q.refetch(); }
      else if (type === "GAZE") setWarning("Please look toward the screen. Sustained gaze changes are recorded for review.");
      else setWarning(`Warning: ${type.replace("_", " ").toLowerCase()}. Correct your position to continue.`);
    }).catch(e => setError(errorText(e)));
  });

  const browser = supported();
  useEffect(() => { void api("/health").then(() => setNetwork(true)).catch(() => setNetwork(false)); }, []);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const p = pending.current;
    if (!p) return queue.current;
    if (queued.current === p) return queue.current;
    queued.current = p;
    queue.current = queue.current.catch(() => {}).then(() => api(`/attempts/${id}/answers/${p.questionId}`, "PUT", p.response))
      .then(result => { if (pending.current === p) pending.current = undefined; return result; })
      .catch(e => { setError(errorText(e)); throw e; })
      .finally(() => { if (queued.current === p) queued.current = undefined; });
    return queue.current;
  }, [id]);

  function change(questionId: string, response: Answer) {
    setAnswers(old => ({ ...old, [questionId]: response }));
    pending.current = { questionId, response };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush().catch(() => {}); }, 250);
  }

  async function end(reason: string, beacon = false) {
    if (ending.current) return;
    ending.current = true; window.clearTimeout(timer.current);
    const isTermination = reason !== "Submitted" && reason !== "Time expired";
    if (isTermination) {
      qc.setQueryData(["attempt", id], (old: any) => old ? { ...old, status: "TERMINATED", reason } : old);
    }
    const payload = { reason, pending: pending.current };
    if (beacon) {
      navigator.sendBeacon(`/api/attempts/${id}/submit`, new Blob([JSON.stringify(payload)], { type: "application/json" }));
      return;
    }
    if (!isTermination) setScoring(true);
    try {
      await queue.current.catch(() => {});
      const result = await api(`/attempts/${id}/submit`, "POST", payload);
      qc.setQueryData(["attempt", id], result);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    } catch (e) { setError(errorText(e)); if (!isTermination) ending.current = false; }
    finally { setScoring(false); }
  }
  endRef.current = (reason, beacon) => { void end(reason, beacon); };

  useEffect(() => () => {
    if (activeRef.current && !ending.current) {
      ending.current = true;
      const body = JSON.stringify({ reason: "Browser navigation", pending: pending.current });
      navigator.sendBeacon(`/api/attempts/${id}/submit`, new Blob([body], { type: "application/json" }));
    }
  }, [id]);

  useEffect(() => {
    if (!active) return;
    if (!startedHere.current) { endRef.current("Page closed or reloaded"); return; }
    const fullscreen = () => { if (!document.fullscreenElement) endRef.current("Full screen exited"); };
    const visibility = () => { if (document.hidden) endRef.current("Tab changed", true); };
    const blur = () => endRef.current("Window blurred");
    const hide = () => endRef.current("Page closed or reloaded", true);
    const pop = () => endRef.current("Browser navigation");
    const block = (e: Event) => e.preventDefault();
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); endRef.current("Full screen exited"); return; }
      if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "p", "s", "u"].includes(e.key.toLowerCase())) e.preventDefault();
    };
    history.pushState({ interview: true }, "", location.href);
    document.addEventListener("fullscreenchange", fullscreen); document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", blur); window.addEventListener("pagehide", hide); window.addEventListener("popstate", pop);
    document.addEventListener("contextmenu", block); document.addEventListener("copy", block); document.addEventListener("paste", block);
    document.addEventListener("cut", block); document.addEventListener("keydown", keys);
    const heartbeat = window.setInterval(() => { void api(`/attempts/${id}/heartbeat`, "POST").catch(e => { setError(errorText(e)); void q.refetch(); }); }, 4000);
    const ticker = window.setInterval(() => setClock(Date.now()), 500);
    return () => {
      document.removeEventListener("fullscreenchange", fullscreen); document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", blur); window.removeEventListener("pagehide", hide); window.removeEventListener("popstate", pop);
      document.removeEventListener("contextmenu", block); document.removeEventListener("copy", block); document.removeEventListener("paste", block);
      document.removeEventListener("cut", block); document.removeEventListener("keydown", keys); clearInterval(heartbeat); clearInterval(ticker);
      window.speechSynthesis?.cancel();
    };
  }, [active, id]);

  async function step(step: string, extra: object = {}) {
    setError("");
    try { const result = await api(`/attempts/${id}/step`, "POST", { step, ...extra }); qc.setQueryData(["attempt", id], result); }
    catch (e) { setError(errorText(e)); }
  }

  async function begin() {
    if (starting) return;
    setStarting(true);
    setError("");
    try {
      const fsPromise = document.documentElement.requestFullscreen();
      const apiPromise = api(`/attempts/${id}/step`, "POST", { step: "start", ready: true });
      startedHere.current = true;
      const [, result] = await Promise.all([fsPromise, apiPromise]);
      qc.setQueryData(["attempt", id], result);
      setIndex(0);
      setClock(Date.now());
    } catch (e) {
      setError(errorText(e));
      if (document.fullscreenElement) void document.exitFullscreen();
    } finally {
      setStarting(false);
    }
  }

  async function move(position: number) {
    if (ending.current) return;
    try {
      do { await flush(); } while (pending.current);
      const result = await api(`/attempts/${id}/position`, "POST", { position });
      qc.setQueryData(["attempt", id], result); setIndex(position); setClock(Date.now()); window.speechSynthesis?.cancel();
    } catch (e) { setError(errorText(e)); }
  }

  const questions: any[] = a?.questions ?? [];
  const current = questions[index];
  const totalRemaining = a?.deadline ? Math.max(0, Math.ceil((+new Date(a.deadline) - clock) / 1000)) : 0;
  const perSeconds = a?.test?.questionSeconds ?? 0;
  const questionRemaining = perSeconds && a?.questionStartedAt ? Math.max(0, Math.ceil((+new Date(a.questionStartedAt) + perSeconds * 1000 - clock) / 1000)) : 0;

  useEffect(() => {
    if (!active || ending.current) return;
    if (totalRemaining <= 0) { endRef.current("Time expired"); return; }
    if (perSeconds && questionRemaining <= 0) {
      if (index + 1 >= questions.length) endRef.current("Submitted"); else void move(index + 1);
    }
  }, [clock, active]);

  useEffect(() => {
    if (startedHere.current && ["COMPLETED", "TERMINATED", "RESET"].includes(a?.status) && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, [a?.status]);

  useEffect(() => {
    if (
      a?.status === "PREPARING" &&
      proctor.status.ready &&
      !proctor.status.calibrated &&
      proctor.status.forward &&
      proctor.status.face === 1 &&
      proctor.status.gazeAvailable &&
      proctor.status.yoloReady &&
      proctor.status.bright
    ) {
      proctor.calibrate();
    }
  }, [
    a?.status,
    proctor.status.ready,
    proctor.status.calibrated,
    proctor.status.forward,
    proctor.status.face,
    proctor.status.gazeAvailable,
    proctor.status.yoloReady,
    proctor.status.bright
  ]);

  if (q.isLoading) return <StudentShell title="Preparing" session={loadSession()} dark={dark} toggleDark={toggleDark}><Panel><Skeleton lines={5} /></Panel></StudentShell>;
  if (q.error || !a) return <StudentShell title="Unavailable" session={loadSession()} dark={dark} toggleDark={toggleDark}><Notice error>{errorText(q.error)}</Notice><button style={{ marginTop: 12 }} onClick={() => nav("/student")}>Return to portal</button></StudentShell>;

  const content = a.content as Record<string, string>;
  const answer: Answer = current ? answers[current.id] ?? current.response ?? blankAnswer() : blankAnswer();
  const duration = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

  if (["COMPLETED", "TERMINATED", "RESET"].includes(a.status)) {
    const isPending = a.status === "COMPLETED" && a.score === null;
    const score = Number(a.score ?? 0);
    const maxScore = Number(a.maxScore ?? 0);
    const percent = !isPending && maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passPercent = Number(a.test?.passPercent ?? 60);
    const passed = !isPending && a.status === "COMPLETED" && maxScore > 0 && percent >= passPercent;
    const candidate = loadSession()?.username || "Candidate";

    async function downloadReport() {
      const { createAssessmentReport } = await import("./result-pdf");
      const doc = await createAssessmentReport(a, candidate);
      const safeName = candidate.replace(/[^a-zA-Z0-9_-]+/g, "_") || "Candidate";
      doc.save(safeName + "_Assessment_Result.pdf");
    }

    return (
      <StudentShell title="Completed" session={loadSession()} dark={dark} toggleDark={toggleDark}>
        <Panel>
          <div className="finish">
            {a.status === "TERMINATED" ? (
              <span className="terminated-badge"><WarningTriangle /> TERMINATED</span>
            ) : (
              <StatusChip tone={a.status === "COMPLETED" ? "success" : "danger"}>{a.status}</StatusChip>
            )}
            <h1>{a.status === "COMPLETED" ? "Assessment submitted" : "Assessment ended"}</h1>
            {a.status !== "COMPLETED" && a.reason && <p>{a.reason}</p>}

            {a.status === "COMPLETED" && maxScore > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 14,
                  width: "100%",
                  maxWidth: 560,
                  margin: "12px auto 20px"
                }}
              >
                <div className="stat-card" style={{ textAlign: "center", padding: "18px 16px" }}>
                  <small>Score</small>
                  <strong style={{ whiteSpace: "nowrap", fontSize: isPending ? "1.25rem" : "1.6rem" }}>
                    {isPending ? `Pending / ${maxScore}` : `${score} / ${maxScore}`}
                  </strong>
                </div>
                <div className="stat-card" style={{ textAlign: "center", padding: "18px 16px" }}>
                  <small>Percentage</small>
                  <strong style={{ whiteSpace: "nowrap", fontSize: isPending ? "1.25rem" : "1.6rem" }}>
                    {isPending ? "Pending" : `${percent}%`}
                  </strong>
                </div>
                <div className="stat-card" style={{ textAlign: "center", padding: "18px 16px" }}>
                  <small>Result</small>
                  <strong
                    style={{
                      whiteSpace: "nowrap",
                      fontSize: "1.25rem",
                      color: isPending ? "#d97706" : passed ? "#16a34a" : "#dc2626"
                    }}
                  >
                    {isPending ? "Under review" : passed ? "Passed" : "Not passed"}
                  </strong>
                </div>
              </div>
            )}

            <div className="result-actions">
              {(a.status === "COMPLETED" || a.status === "TERMINATED") && (
                <button type="button" className="result-glass-icon" aria-label="Download result PDF" title="Download result PDF" onClick={() => void downloadReport()}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 15H6a4 4 0 0 1-.5-8 6.5 6.5 0 0 1 12.4 1.4A3.5 3.5 0 0 1 20 15h-1" />
                    <path d="M10 12h5l3 3v7h-8zM15 12v3h3M14 16v4m-2-2 2 2 2-2" />
                  </svg>
                </button>
              )}
              <button type="button" className="result-glass-icon" aria-label="Return to portal" title="Return to portal" onClick={() => nav("/student")}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-7h6v7" />
                </svg>
              </button>
            </div>
          </div>
        </Panel>
      </StudentShell>
    );
  }

  if (a.status === "PREPARING" && a.phase === "ABOUT") {
    return (
      <StudentShell title="About Gen-AI Tech" session={loadSession()} dark={dark} toggleDark={toggleDark}>
        <div className="page-heading"><div><span className="eyebrow">Step 1 of 3</span><h1>About Gen-AI Tech</h1><p>Read the company introduction before continuing.</p></div></div>
        <Panel><ReadToEnd body={content.ABOUT} onConfirm={() => void step("about")} /></Panel>
        {error && <Notice error>{error}</Notice>}
      </StudentShell>
    );
  }

  if (a.status === "PREPARING" && a.phase === "INSTRUCTIONS") {
    return (
      <StudentShell title="Instructions" session={loadSession()} dark={dark} toggleDark={toggleDark}>
        <div className="page-heading"><div><span className="eyebrow">Step 2 of 3</span><h1>Interview Instructions</h1><p>Review the rules and consent before the system check.</p></div></div>
        <Panel>
          <div className="form">
            <Markdown body={content.INSTRUCTIONS} />
            <hr style={{ border: 0, borderTop: "1px solid var(--border-subtle)" }} />
            <h3>Consent</h3>
            <Markdown body={content.CONSENT} />
            <label className="check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I consent to camera, microphone and data storage.</label>
            {error && <Notice error>{error}</Notice>}
            <div><button disabled={!consent} onClick={() => void step("instructions", { consent })}>Continue to system check</button></div>
          </div>
        </Panel>
      </StudentShell>
    );
  }

  if (a.status === "PREPARING") {
    if (starting) {
      return (
        <div className="spotlight-stage" style={{ margin: 0, width: "100%", height: "100vh", maxHeight: "100vh" }}>
          <div className="spotlight-card">
            <h2 className="spotlight-title" style={{ fontSize: "1.4rem" }}>Starting your interview...</h2>
            <p className="spotlight-sub">Preparing your full-screen assessment workspace.</p>
          </div>
        </div>
      );
    }
    const ready = browser && network && proctor.status.ready && proctor.status.calibrated && proctor.status.face === 1 &&
      proctor.status.forward && proctor.status.bright && proctor.status.mic;
    return (
      <StudentShell title="System check" session={loadSession()} dark={dark} toggleDark={toggleDark}>
        <div className="page-heading"><div><span className="eyebrow">Step 3 of 3</span><h1>System check</h1><p>Check your equipment and look directly at the camera.</p></div></div>
        <div className="check-layout">
          <Panel title="Camera preview">
            <div className="video-box">
              <video ref={proctor.attach} autoPlay muted playsInline />
              {!proctor.status.ready && <div className="video-placeholder">{proctor.loading ? "Loading vision models…" : "Camera preview"}</div>}
            </div>
            <div className="form">
              <p>{proctor.status.message}</p>
              <div className="toolbar">
                {!proctor.status.ready && <button disabled={proctor.loading} onClick={() => void proctor.start()}>{proctor.loading ? "Loading…" : "Enable camera & microphone"}</button>}
              </div>
            </div>
          </Panel>
          <Panel title="Readiness checks">
            <div className="check-list">
              {[
                ["Desktop Chrome or Edge", browser], ["Network connection", network], ["Camera and models", proctor.status.ready],
                ["YOLO26 pose and object detection", proctor.status.yoloReady], ["Eye landmarks", proctor.status.gazeAvailable],
                ["Microphone", proctor.status.mic], ["Lighting", proctor.status.bright], ["One forward-facing face", proctor.status.face === 1 && proctor.status.forward],
                ["Forward position calibrated", proctor.status.calibrated]
              ].map(([label, ok]) => <div key={String(label)}><span>{label}</span><StatusChip tone={ok ? "success" : "neutral"}>{ok ? "Ready" : "Pending"}</StatusChip></div>)}
            </div>
            {!browser && <Notice error>Use desktop Chrome or Edge to continue.</Notice>}
            {error && <Notice error>{error}</Notice>}
            <div style={{ marginTop: 12 }}><button style={{ width: "100%" }} disabled={!ready} onClick={() => void begin()}>Start full-screen interview</button></div>
          </Panel>
        </div>
      </StudentShell>
    );
  }

  if (a.status !== "ACTIVE" || !current) return <StudentShell title="Interview" session={loadSession()} dark={dark} toggleDark={toggleDark}><Panel><Skeleton lines={4} /></Panel></StudentShell>;

  return (
    <div className="student-shell">
      <header className="topbar">
        <Brand />
        <div className="toolbar">
          <StatusChip tone="ai">Live Interview</StatusChip>
        </div>
      </header>
      <main className="interview-main">
      <div className="page-heading" style={{ marginBottom: 12 }}>
        <div>
          <span className="eyebrow ai">AI Interview · {current.domain}</span>
          <h1>{a.test.title}</h1>
        </div>
        <div className="timer">
          <small>TIME REMAINING</small>
          <strong>{duration(totalRemaining)}</strong>
        </div>
      </div>

      <div className="progress"><span style={{ width: `${(100 * (index + 1)) / questions.length}%` }} /></div>
      {warning && (
        <div className="proctor-warning" role="alert">
          <WarningTriangle />
          <span>{warning}</span>
        </div>
      )}
      {error && <Notice error>{error}</Notice>}

      <div className="interview-grid">
        <section className="panel">
          <div className="toolbar" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <StatusChip tone="primary">{current.domain}</StatusChip>
            <span className="tabular" style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Question {index + 1} of {questions.length} · {current.marks} mark{current.marks === 1 ? "" : "s"}
            </span>
          </div>

          {current.coding ? (
            <h2 style={{ fontSize: "1.22rem", marginBottom: 14, whiteSpace: "pre-wrap" }}>{current.prompt}</h2>
          ) : current.type === "TEXT" || current.type === "SPOKEN" ? (
            <h2 style={{ fontSize: "1.2rem", marginBottom: 14 }}>Audio Listening Question</h2>
          ) : (
            <h2 style={{ fontSize: "1.25rem", marginBottom: 16, whiteSpace: "pre-wrap" }}>{current.prompt}</h2>
          )}
          {perSeconds > 0 && <p style={{ marginBottom: 12 }}>Question time remaining: <strong className="tabular">{duration(questionRemaining)}</strong></p>}

          {current.coding ? (
            <PythonCodingRunner
              coding={current.coding}
              value={answer.text}
              onChange={nextText => change(current.id, { selected: [], text: nextText })}
            />
          ) : current.type === "TEXT" || current.type === "SPOKEN" ? (
            <div className="form" style={{ gap: 10 }}>
              <AudioQuestionPlayer text={current.prompt} />
              <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", margin: 0 }}>
                Listen carefully to the audio question above and write a clear, professional response in English.
              </p>
              <textarea
                rows={7}
                value={answer.text}
                placeholder="Type your response here..."
                onChange={e => change(current.id, { selected: [], text: e.target.value })}
                style={{ width: "100%", fontSize: "0.96rem", lineHeight: 1.55 }}
              />
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "right" }}>
                {answer.text.trim() ? answer.text.trim().split(/\s+/).length : 0} words
              </div>
            </div>
          ) : (
            <div className="answer-options">
              {current.options.map((o: any, optIdx: number) => {
                const checked = answer.selected.includes(o.id);
                return (
                  <label key={o.id} className={`answer-card${checked ? " selected" : ""}`}>
                    <input
                      type={current.type === "SINGLE" ? "radio" : "checkbox"}
                      name={current.id}
                      checked={checked}
                      onChange={e => change(current.id, {
                        text: "",
                        selected: current.type === "SINGLE" ? [o.id] : e.target.checked ? [...answer.selected, o.id] : answer.selected.filter(x => x !== o.id)
                      })}
                    />
                    <span className="option-letter">{LETTERS[optIdx] ?? optIdx + 1}</span>
                    <span style={{ fontSize: "0.95rem", fontWeight: 500 }}>{o.text}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="form-actions" style={{ marginTop: 20, justifyContent: "space-between" }}>
            <button type="button" className="secondary" disabled={index === 0 || !!perSeconds || scoring} onClick={() => void move(index - 1)}>Previous</button>
            {index < questions.length - 1
              ? <button type="button" disabled={scoring} onClick={() => void move(index + 1)}>Next question <Icon name="arrowRight" size={15} /></button>
              : <button type="button" disabled={scoring} onClick={() => void end("Submitted")}>{scoring ? "Scoring…" : "Submit assessment"}</button>}
          </div>
        </section>

        <aside style={{ display: "grid", gap: 16 }}>
          <Panel title="Camera status">
            <div className="video-box"><video ref={proctor.attach} autoPlay muted playsInline /></div>
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <span className="toolbar" style={{ fontSize: "0.82rem" }}><Icon name="camera" size={14} /> Proctoring</span>
              <StatusChip tone={proctor.status.face === 1 && proctor.status.forward ? "success" : "warning"}>
                {proctor.status.face === 1 && proctor.status.forward ? "Facing forward" : "Check position"}
              </StatusChip>
            </div>
            <p style={{ marginTop: 8, fontSize: ".8rem" }}>
              Eye direction {!proctor.status.gazeAvailable ? "unavailable" : proctor.status.gazeAway ? "away from baseline" : "near baseline"}
            </p>
          </Panel>
          <Panel title="Question navigator">
            <div className="navigator">
              {questions.map((x, i) => (
                <button
                  key={x.id}
                  type="button"
                  className={i === index ? "" : "secondary"}
                  disabled={!!perSeconds || scoring}
                  onClick={() => void move(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </Panel>
        </aside>
      </div>
    </main>
    </div>
  );
}

function ReadToEnd({ body, onConfirm }: { body: string; onConfirm: () => void }) {
  const ref = useRef<HTMLDivElement>(null); const [read, setRead] = useState(false);
  useEffect(() => { const el = ref.current; if (el && el.scrollHeight <= el.clientHeight + 2) setRead(true); }, [body]);
  return (
    <div className="form">
      <div className="read-area" ref={ref} tabIndex={0} onScroll={e => {
        const el = e.currentTarget; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) setRead(true);
      }}>
        <Markdown body={body} />
      </div>
      <div><button disabled={!read} onClick={onConfirm}>I have read this · Continue</button></div>
    </div>
  );
}

export function Student({ dark, toggleDark }: { dark: boolean; toggleDark: () => void }) {
  const { attemptId } = useParams();
  return attemptId ? <Interview key={attemptId} id={attemptId} dark={dark} toggleDark={toggleDark} /> : <StudentHome dark={dark} toggleDark={toggleDark} />;
}
