import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type IconName =
  | "dashboard" | "studio" | "templates" | "students" | "results" | "proctoring" | "content"
  | "sparkles" | "search" | "chevronLeft" | "chevronRight" | "plus" | "copy" | "trash"
  | "check" | "alert" | "close" | "sun" | "moon" | "sort" | "camera" | "arrowRight";

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const props = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  switch (name) {
    case "dashboard": return <svg {...props}><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>;
    case "studio": return <svg {...props}><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>;
    case "templates": return <svg {...props}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/></svg>;
    case "students": return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
    case "results": return <svg {...props}><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>;
    case "proctoring": return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><circle cx="12" cy="11" r="2.5"/></svg>;
    case "content": return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>;
    case "sparkles": return <svg {...props}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>;
    case "search": return <svg {...props}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>;
    case "chevronLeft": return <svg {...props}><path d="m15 18-6-6 6-6"/></svg>;
    case "chevronRight": return <svg {...props}><path d="m9 18 6-6-6-6"/></svg>;
    case "plus": return <svg {...props}><path d="M12 5v14"/><path d="M5 12h14"/></svg>;
    case "copy": return <svg {...props}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;
    case "trash": return <svg {...props}><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>;
    case "check": return <svg {...props}><path d="M20 6 9 17l-5-5"/></svg>;
    case "alert": return <svg {...props}><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>;
    case "close": return <svg {...props}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>;
    case "sun": return <svg {...props}><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/></svg>;
    case "moon": return <svg {...props}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>;
    case "sort": return <svg {...props}><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>;
    case "camera": return <svg {...props}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg>;
    case "arrowRight": return <svg {...props}><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>;
  }
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><span className="brand-mark" aria-hidden="true"><img src="/brand/favicon-180.png" alt="" width="38" height="38"/></span><span><strong>GoUp</strong>{!compact && <small>Gen-AI Tech | Global Technology Partner</small>}</span></div>;
}

export function Panel({ title, subtitle, action, children }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel">{title && <div className="panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>}{children}</section>;
}

export function Notice({ children, error = false, success = false }: { children: ReactNode; error?: boolean; success?: boolean }) {
  return <div className={`notice${error ? " error" : success ? " success" : ""}`} role={error ? "alert" : "status"}>{children}</div>;
}

export type ChipTone = "neutral" | "primary" | "ai" | "success" | "warning" | "danger";
export function StatusChip({ children, tone = "neutral" }: { children: ReactNode; tone?: ChipTone }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}
export function Badge({ children }: { children: ReactNode }) { return <StatusChip tone="primary">{children}</StatusChip>; }

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Stepper({ value, min = 0, max = 500, onChange }: { value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return <div className="stepper">
    <button type="button" aria-label="Decrease" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
    <input type="number" min={min} max={max} value={value} onChange={e => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}/>
    <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
  </div>;
}

export function Empty({ children = "Nothing here yet.", action }: { children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><p>{children}</p>{action}</div>;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return <div className="form">{Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton" style={{ width: `${92 - i * 12}%` }}/>)}</div>;
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="modal" onCancel={close}><div className="modal-head"><h2>{title}</h2><button type="button" className="icon-button" onClick={close} aria-label="Close"><Icon name="close" size={16}/></button></div>{children}</dialog>;
}

export function Drawer({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  return <div className="drawer-backdrop" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={title}>
      <div className="drawer-head"><h2>{title}</h2><button type="button" className="icon-button" onClick={close} aria-label="Close drawer"><Icon name="close" size={16}/></button></div>
      <div className="drawer-body">{children}</div>
    </aside>
  </div>;
}

export function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger = false, onConfirm, onCancel }: {
  title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return <Modal title={title} close={onCancel}>
    <div className="form"><p>{message}</p>
      <div className="form-actions">
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
        <button type="button" className={danger ? "danger" : ""} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </div>
  </Modal>;
}

export type Column<T> = { key: string; label: string; sortValue?: (row: T) => string | number; render: (row: T) => ReactNode };
export function DataTable<T>({ rows, columns, empty, onRowClick }: {
  rows: T[]; columns: Column<T>[]; empty?: string; onRowClick?: (row: T) => void;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const sorted = !sort ? rows : [...rows].sort((a, b) => {
    const col = columns.find(c => c.key === sort.key);
    if (!col?.sortValue) return 0;
    const va = col.sortValue(a), vb = col.sortValue(b);
    const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
    return sort.dir === "asc" ? cmp : -cmp;
  });
  if (!rows.length) return <Empty>{empty}</Empty>;
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c.key}>
    {c.sortValue ? <button type="button" className="sort-btn" onClick={() => setSort(s => s?.key === c.key && s.dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" })}>
      {c.label} <Icon name="sort" size={12}/></button> : c.label}
  </th>)}</tr></thead><tbody>{sorted.map((r, i) => <tr key={i} onClick={onRowClick ? () => onRowClick(r) : undefined} style={onRowClick ? { cursor: "pointer" } : undefined}>
    {columns.map(c => <td key={c.key}>{c.render(r)}</td>)}
  </tr>)}</tbody></table></div>;
}

const BLUEPRINT_COLORS = ["#2563EB", "#7C3AED", "#059669", "#D97706", "#0284C7", "#DB2777"];
export type BlueprintSegment = { id: string; name: string; count: number; available?: number };
export function InterviewBlueprint({ title, version, durationMinutes, passPercent, segments, ready, warning }: {
  title: string; version?: number; durationMinutes: number; passPercent: number; segments: BlueprintSegment[]; ready?: boolean; warning?: string;
}) {
  const total = segments.reduce((n, s) => n + s.count, 0);
  return <div className="blueprint">
    <div className="blueprint-head">
      <div><span className="eyebrow">Interview Blueprint</span><h3>{title || "Untitled template"}{version ? ` · v${version}` : ""}</h3></div>
      {ready !== undefined && <StatusChip tone={ready ? "success" : "warning"}>{ready ? "Ready to publish" : "Needs attention"}</StatusChip>}
    </div>
    <div className="blueprint-bar" role="img" aria-label={`Interview blueprint with ${total} questions across ${segments.length} domains`}>
      {total > 0 ? segments.filter(s => s.count > 0).map((s, i) => (
        <div key={s.id} className="blueprint-seg" style={{ width: `${(100 * s.count) / total}%`, background: BLUEPRINT_COLORS[i % BLUEPRINT_COLORS.length] }} title={`${s.name}: ${s.count} questions`}>
          {s.name} ({s.count})
        </div>
      )) : <div style={{ width: "100%", display: "grid", placeItems: "center", fontSize: "0.78rem", color: "var(--text-muted)" }}>Add domains and questions to build your blueprint</div>}
    </div>
    <div className="blueprint-meta">
      <span>Total: <strong className="tabular">{total}</strong> questions</span>
      <span>Duration: <strong className="tabular">{durationMinutes}</strong> min</span>
      <span>Pass mark: <strong className="tabular">{passPercent}%</strong></span>
      <span>Domains: <strong className="tabular">{segments.filter(s => s.count > 0).length}</strong></span>
    </div>
    {warning && <Notice error>{warning}</Notice>}
  </div>;
}

type Toast = { id: number; text: string; error?: boolean };
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export function useToast() { return useContext(ToastCtx); }
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = (text: string, error = false) => {
    const id = Date.now() + Math.random();
    setToasts(old => [...old, { id, text, error }]);
    window.setTimeout(() => setToasts(old => old.filter(t => t.id !== id)), 4000);
  };
  return <ToastCtx.Provider value={push}>{children}
    <div className="toast-stack" aria-live="polite">{toasts.map(t => (
      <div key={t.id} className={`toast${t.error ? " error" : ""}`}><span>{t.text}</span>
        <button type="button" className="ghost" style={{ color: "#fff", minHeight: 24, padding: 2 }} onClick={() => setToasts(old => old.filter(x => x.id !== t.id))} aria-label="Dismiss"><Icon name="close" size={14}/></button>
      </div>
    ))}</div>
  </ToastCtx.Provider>;
}

export function Markdown({ body }: { body: string }) {
  function inline(line: string) {
    return line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
      part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> :
      part.startsWith("*") ? <em key={i}>{part.slice(1, -1)}</em> : part);
  }
  return <div className="prose">{body.split("\n").map((line, i) =>
    line.startsWith("### ") ? <h3 key={i}>{inline(line.slice(4))}</h3> :
    line.startsWith("## ") ? <h2 key={i}>{inline(line.slice(3))}</h2> :
    line.startsWith("# ") ? <h2 key={i}>{inline(line.slice(2))}</h2> :
    line.startsWith("- ") ? <p className="bullet" key={i}>• {inline(line.slice(2))}</p> :
    line ? <p key={i}>{inline(line)}</p> : null)}</div>;
}
