import { useEffect, useState, type FormEvent } from "react";
import { NavLink, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorText, upload } from "./api";
import {
  Brand, ConfirmDialog, DataTable, Drawer, Empty, Field, Icon, Markdown, Modal, Notice, Panel, Skeleton, StatusChip, useToast,
  type IconName
} from "./ui";
import { QuestionStudio } from "./studio";
import { InterviewTemplates } from "./templates";

const NAV_ITEMS: { path: string; label: string; icon: IconName }[] = [
  { path: "dashboard", label: "Dashboard", icon: "dashboard" },
  { path: "studio", label: "Question studio", icon: "studio" },
  { path: "templates", label: "Interview templates", icon: "templates" },
  { path: "students", label: "Students", icon: "students" },
  { path: "demo-bookings", label: "Demo bookings", icon: "templates" },
  { path: "results", label: "Results", icon: "results" },
  { path: "settings", label: "Proctoring", icon: "proctoring" },
  { path: "content", label: "Content editor", icon: "content" }
];

function DemoBookingsView() {
  const q = useQuery({ queryKey: ["demo-bookings"], queryFn: () => api<any[]>("/demo-bookings") });
  return <div>
    <div className="page-heading"><div><h1>Demo bookings</h1><p>Confirmed demo sessions submitted by students.</p></div></div>
    <Panel title="Confirmed sessions">
      {q.isLoading ? <Skeleton lines={4} /> : q.error ? <Notice error>{errorText(q.error)}</Notice> :
        <DataTable rows={q.data ?? []} empty="No demo bookings yet." columns={[
          { key: "name", label: "Name", render: r => r.name },
          { key: "city", label: "City", render: r => r.city },
          { key: "institution", label: "College / school", render: r => r.institution },
          { key: "profile", label: "Profile", render: r => r.profile },
          { key: "domain", label: "Domain", render: r => r.domain },
          { key: "date", label: "Date", render: r => r.date },
          { key: "time", label: "Time (IST)", render: r => r.time }
        ]} />}
    </Panel>
  </div>;
}

function Dashboard() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<any>("/dashboard") });
  if (q.isLoading) return <Panel><Skeleton lines={6} /></Panel>;
  if (q.error) return <Notice error>{errorText(q.error)}</Notice>;
  const d = q.data;
  const maxDay = Math.max(1, ...(d.days ?? []).map((x: any) => x.count));

  return (
    <div>
      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Live interview operations, pass rates, violations, and domain performance.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><small>Live interviews</small><strong>{d.live}</strong></div>
        <div className="stat-card"><small>Pass rate</small><strong>{d.passRate}%</strong></div>
        <div className="stat-card"><small>Average score</small><strong>{d.average}%</strong></div>
        <div className="stat-card"><small>Violations logged</small><strong>{d.violations ?? 0}</strong></div>
        <div className="stat-card"><small>Total students</small><strong>{d.students}</strong></div>
      </div>

      <div className="dash-split">
        <Panel title="Interview activity" subtitle="Attempts over the last 7 days">
          <div className="chart">
            {(d.days ?? []).map((day: any) => (
              <div className="chart-col" key={day.date}>
                <span className="tabular">{day.count}</span>
                <div className="bar" style={{ height: `${Math.max(4, (130 * day.count) / maxDay)}px` }} />
                <small>{new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</small>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Domain performance" subtitle="Average percentage across completed interviews">
          {!(d.domainPerformance ?? []).length ? <Empty>No completed domain data yet.</Empty> : (
            <div className="form" style={{ gap: 12 }}>
              {d.domainPerformance.map((dp: any) => (
                <div key={dp.domain} className="form" style={{ gap: 4 }}>
                  <div className="toolbar" style={{ justifyContent: "space-between", fontSize: "0.84rem" }}>
                    <strong>{dp.domain}</strong>
                    <span className="tabular">{dp.percent}%</span>
                  </div>
                  <div className="progress" style={{ marginBottom: 0 }}>
                    <span style={{ width: `${dp.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" subtitle="Latest student interview sessions">
        <DataTable<any>
          rows={d.recentActivity ?? []}
          empty="No interview activity yet."
          columns={[
            { key: "student", label: "Student", sortValue: r => r.student, render: r => <strong>{r.student}</strong> },
            { key: "test", label: "Template", sortValue: r => r.test, render: r => r.test },
            { key: "status", label: "Status", sortValue: r => r.status, render: r => <StatusChip tone={r.status === "COMPLETED" ? "success" : r.status === "TERMINATED" ? "danger" : "primary"}>{r.status}</StatusChip> },
            { key: "score", label: "Score", render: r => <span className="tabular">{r.score ?? "Pending"}{r.maxScore ? ` / ${r.maxScore}` : ""}</span> },
            { key: "time", label: "Started", sortValue: r => r.createdAt, render: r => new Date(r.createdAt).toLocaleString() }
          ]}
        />
      </Panel>
    </div>
  );
}

function StudentsView() {
  const qc = useQueryClient();
  const toast = useToast();
  const studentsQ = useQuery({ queryKey: ["students"], queryFn: () => api<any[]>("/students") });
  const testsQ = useQuery({ queryKey: ["tests"], queryFn: () => api<any[]>("/tests") });
  const [search, setSearch] = useState("");
  const [drawerStudent, setDrawerStudent] = useState<any | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [assignIds, setAssignIds] = useState<string[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [form, setForm] = useState({ name: "", registerNumber: "", phone: "", department: "", college: "", email: "" });
  const [assignTestId, setAssignTestId] = useState("");
  const [busy, setBusy] = useState(false);

  const portalUrl = `${window.location.origin}/student`;
  const rows = (studentsQ.data ?? []).filter(s =>
    `${s.profile?.name ?? ""} ${s.profile?.registerNumber ?? ""} ${s.profile?.department ?? ""}`.toLowerCase().includes(search.toLowerCase())
  );

  async function copyLink() {
    try { await navigator.clipboard.writeText(portalUrl); toast("Student portal link copied."); }
    catch { toast("Select and copy the link manually.", true); }
  }

  async function createStudent(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/students", "POST", { ...form, email: form.email || undefined });
      setAddOpen(false);
      setForm({ name: "", registerNumber: "", phone: "", department: "", college: "", email: "" });
      void qc.invalidateQueries({ queryKey: ["students"] });
      toast("Student created with auto-generated 8-character password.");
    } catch (err) { toast(errorText(err), true); } finally { setBusy(false); }
  }

  async function assignTest(e: FormEvent) {
    e.preventDefault();
    if (!assignIds?.length || !assignTestId) return;
    try {
      await api("/assignments/bulk", "POST", { userIds: assignIds, testId: assignTestId });
      setAssignIds(null); setAssignTestId(""); setSelectedIds([]);
      void qc.invalidateQueries({ queryKey: ["students"] });
      toast(`Assigned test to ${assignIds.length} student${assignIds.length === 1 ? "" : "s"}.`);
    } catch (err) { toast(errorText(err), true); }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Candidates</span>
          <h1>Students</h1>
          <p>Manage candidate profiles, auto-generated credentials, and test assignments.</p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)}><Icon name="plus" size={16} /> Add student</button>
      </div>

      <Panel title="Shared student portal link" subtitle="Share this single URL with all students alongside their individual username and password.">
        <div className="toolbar">
          <input value={portalUrl} readOnly onFocus={e => e.target.select()} style={{ maxWidth: 420 }} />
          <button type="button" className="secondary" onClick={() => void copyLink()}><Icon name="copy" size={15} /> Copy link</button>
        </div>
      </Panel>

      <Panel>
        <div className="list-tools">
          <input placeholder="Search name, register no, or department…" value={search} onChange={e => setSearch(e.target.value)} />
          {rows.length > 0 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setSelectedIds(selectedIds.length === rows.length ? [] : rows.map(r => r.id))}
            >
              {selectedIds.length === rows.length ? "Clear selection" : "Select all"}
            </button>
          )}
          {selectedIds.length > 0 && (
            <button type="button" onClick={() => setAssignIds(selectedIds)}>
              Assign selected ({selectedIds.length})
            </button>
          )}
        </div>

        {studentsQ.isLoading ? <Skeleton lines={5} /> : (
          <DataTable
            rows={rows}
            empty="No students registered yet."
            onRowClick={s => setDrawerStudent(s)}
            columns={[
              {
                key: "select", label: "",
                render: s => (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(s.id)}
                    onClick={e => e.stopPropagation()}
                    onChange={e => setSelectedIds(old => e.target.checked ? [...old, s.id] : old.filter(id => id !== s.id))}
                    aria-label={`Select ${s.profile?.name ?? "student"}`}
                  />
                )
              },
              { key: "name", label: "Student", sortValue: s => s.profile?.name ?? "", render: s => <strong>{s.profile?.name ?? s.email}</strong> },
              { key: "username", label: "Username (Register No)", sortValue: s => s.profile?.registerNumber ?? "", render: s => <code className="tabular">{s.profile?.registerNumber}</code> },
              {
                key: "password", label: "Password",
                render: s => (
                  <div className="toolbar" onClick={e => e.stopPropagation()} style={{ gap: 6 }}>
                    <code className="tabular">{s.profile?.password || "-"}</code>
                    <button
                      type="button"
                      className="secondary"
                      style={{ minHeight: 26, padding: "2px 8px", fontSize: "0.74rem" }}
                      onClick={() => { setPasswordTarget(s); setNewPassword(s.profile?.password || ""); }}
                    >
                      Edit
                    </button>
                  </div>
                )
              },
              { key: "dept", label: "Department", sortValue: s => s.profile?.department ?? "", render: s => s.profile?.department ?? "-" },
              { key: "assignments", label: "Assigned", render: s => s.assignments.map((a: any) => a.test.title).join(", ") || "None" },
              {
                key: "actions", label: "Actions",
                render: s => (
                  <div className="toolbar" onClick={e => e.stopPropagation()}>
                    <button type="button" className="secondary" onClick={() => setAssignIds([s.id])}>Assign</button>
                    <button type="button" className="secondary" onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.profile?.name ?? "student"}`} title="Delete student">
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                )
              }
            ]}
          />
        )}
      </Panel>

      {drawerStudent && (
        <Drawer title={drawerStudent.profile?.name ?? "Student details"} close={() => setDrawerStudent(null)}>
          <div className="inset">
            <div><strong>Username:</strong> <code>{drawerStudent.profile?.registerNumber}</code></div>
            <div><strong>Password:</strong> <code>{drawerStudent.profile?.password || "-"}</code></div>
            <div><strong>Phone:</strong> {drawerStudent.profile?.phone || "-"}</div>
            <div><strong>Department:</strong> {drawerStudent.profile?.department || "-"}</div>
          </div>
          <h3>Assigned templates</h3>
          {drawerStudent.assignments?.length ? drawerStudent.assignments.map((a: any) => (
            <div key={a.id} className="inset"><strong>{a.test.title}</strong></div>
          )) : <Empty>No tests assigned.</Empty>}
          <div className="toolbar">
            <button type="button" onClick={() => { setAssignIds([drawerStudent.id]); setDrawerStudent(null); }}>Assign a test</button>
            <button type="button" className="secondary" onClick={() => { setPasswordTarget(drawerStudent); setNewPassword(drawerStudent.profile?.password || ""); setDrawerStudent(null); }}>Edit password</button>
            <button type="button" className="danger" onClick={() => { setDeleteTarget(drawerStudent); setDrawerStudent(null); }}>Delete student</button>
          </div>
        </Drawer>
      )}

      {passwordTarget && (
        <Modal title={`Edit password: ${passwordTarget.profile?.name ?? passwordTarget.email}`} close={() => setPasswordTarget(null)}>
          <form className="form" onSubmit={async e => {
            e.preventDefault();
            try {
              await api(`/students/${passwordTarget.id}/password`, "PATCH", { password: newPassword.trim() });
              setPasswordTarget(null);
              setNewPassword("");
              void qc.invalidateQueries({ queryKey: ["students"] });
              toast("Password updated.");
            } catch (err) { toast(errorText(err), true); }
          }}>
            <Field label="New password (4-50 characters)">
              <input value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={4} maxLength={50} required autoFocus />
            </Field>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setPasswordTarget(null)}>Cancel</button>
              <button>Save password</button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete student profile"
          message={`Delete ${deleteTarget.profile?.name ?? deleteTarget.email} (${deleteTarget.profile?.registerNumber ?? ""}) and all their attempts? This cannot be undone.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            try {
              await api(`/students/${deleteTarget.id}`, "DELETE");
              setDeleteTarget(null);
              void qc.invalidateQueries({ queryKey: ["students"] });
              void qc.invalidateQueries({ queryKey: ["results"] });
              void qc.invalidateQueries({ queryKey: ["dashboard"] });
              toast("Student profile deleted.");
            } catch (err) { toast(errorText(err), true); }
          }}
        />
      )}

      {addOpen && (
        <Modal title="Add student" close={() => setAddOpen(false)}>
          <form className="form" onSubmit={e => void createStudent(e)}>
            <Field label="Full name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Username (optional, auto-generated as Name001)"><input value={form.registerNumber} onChange={e => setForm({ ...form, registerNumber: e.target.value })} placeholder="Leave blank to auto-generate" /></Field>
            <div className="form-grid">
              <Field label="Phone number"><input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required /></Field>
              <Field label="Department"><input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} required /></Field>
            </div>
            <Field label="Email (optional)"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setAddOpen(false)}>Cancel</button>
              <button disabled={busy}>{busy ? "Saving…" : "Create student"}</button>
            </div>
          </form>
        </Modal>
      )}

      {assignIds && (
        <Modal title={`Assign interview template (${assignIds.length} student${assignIds.length === 1 ? "" : "s"})`} close={() => setAssignIds(null)}>
          <form className="form" onSubmit={e => void assignTest(e)}>
            <Field label="Published template">
              <select value={assignTestId} onChange={e => setAssignTestId(e.target.value)} required>
                <option value="" disabled>Select template</option>
                {(testsQ.data ?? []).filter(t => t.published).map(t => <option key={t.id} value={t.id}>{t.title} (v{t.version ?? 1})</option>)}
              </select>
            </Field>
            <div className="inset" style={{ maxHeight: 160, overflowY: "auto" }}>
              {(studentsQ.data ?? []).filter(s => assignIds.includes(s.id)).map(s => (
                <div key={s.id} style={{ fontSize: "0.86rem" }}><strong>{s.profile?.name ?? s.email}</strong> ({s.profile?.registerNumber})</div>
              ))}
            </div>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setAssignIds(null)}>Cancel</button>
              <button>Assign to {assignIds.length} student{assignIds.length === 1 ? "" : "s"}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function ResultsView() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [drawerId, setDrawerId] = useState("");
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetReason, setResetReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [confirmSnapDelete, setConfirmSnapDelete] = useState(false);

  const resultsQ = useQuery({ queryKey: ["results"], queryFn: () => api<any[]>("/results") });
  const detailQ = useQuery({ queryKey: ["result", drawerId], queryFn: () => api<any>(`/results/${drawerId}`), enabled: !!drawerId });
  const [overrideScore, setOverrideScore] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const rows = (resultsQ.data ?? []).filter(a =>
    `${a.user?.profile?.name ?? ""} ${a.test?.title ?? ""}`.toLowerCase().includes(search.toLowerCase()) && (!status || a.status === status)
  );

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget || resetReason.trim().length < 3) return;
    try {
      await api(`/attempts/${resetTarget}/reset`, "POST", { reason: resetReason.trim() });
      setResetTarget(null); setResetReason("");
      void qc.invalidateQueries({ queryKey: ["results"] });
      toast("Attempt reset.");
    } catch (err) { toast(errorText(err), true); }
  }

  const detail = detailQ.data;

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Evaluation</span>
          <h1>Results</h1>
          <p>Review candidate scores, domain breakdowns, and proctoring logs.</p>
        </div>
      </div>

      <Panel>
        <div className="list-tools">
          <input placeholder="Search student or template…" value={search} onChange={e => setSearch(e.target.value)} />
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {["ACTIVE", "COMPLETED", "TERMINATED", "RESET"].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>

        {resultsQ.isLoading ? <Skeleton lines={5} /> : (
          <DataTable
            rows={rows}
            empty="No interview results yet."
            onRowClick={a => setDrawerId(a.id)}
            columns={[
              { key: "student", label: "Student", sortValue: a => a.user?.profile?.name ?? "", render: a => <strong>{a.user?.profile?.name ?? a.user?.email}</strong> },
              { key: "test", label: "Template", sortValue: a => a.test?.title ?? "", render: a => a.test?.title },
              {
                key: "status", label: "Status", sortValue: a => a.status,
                render: a => <StatusChip tone={a.status === "COMPLETED" ? "success" : a.status === "TERMINATED" ? "danger" : "primary"}>{a.status}</StatusChip>
              },
              { key: "score", label: "Score", sortValue: a => a.overrideScore ?? a.score ?? -1, render: a => <span className="tabular">{a.overrideScore ?? a.score ?? "Pending"} / {a.maxScore ?? "-"}</span> },
              {
                key: "actions", label: "Actions",
                render: a => (
                  <div className="toolbar" onClick={e => e.stopPropagation()}>
                    <button type="button" className="secondary" onClick={() => setDrawerId(a.id)}>Review</button>
                    <button type="button" className="secondary" onClick={() => { setResetTarget(a.id); setResetReason(""); }}>Reset</button>
                    <button type="button" className="secondary" aria-label="Delete result" title="Delete result" onClick={() => setDeleteTarget(a)}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                )
              }
            ]}
          />
        )}
      </Panel>

      {drawerId && (
        <Drawer title="Result details" close={() => setDrawerId("")}>
          {detailQ.isLoading ? <Skeleton lines={6} /> : detail ? (
            <div className="form">
              <div className="toolbar" style={{ justifyContent: "space-between" }}>
                <div>
                  <h3>{detail.user?.profile?.name ?? detail.user?.email}</h3>
                  <p>{detail.test?.title}</p>
                </div>
                <StatusChip tone={detail.status === "COMPLETED" ? "success" : "danger"}>{detail.status}</StatusChip>
              </div>
              <div className="inset">
                <strong>Score: {detail.overrideScore ?? detail.score ?? "Pending"} / {detail.maxScore ?? "-"}</strong>
                <div className="toolbar">
                  <a className="button secondary" href={`/api/results/${drawerId}/export?format=pdf`}>Download PDF</a>
                  <a className="button secondary" href={`/api/results/${drawerId}/export?format=xlsx`}>Download Excel</a>
                  <button type="button" className="danger" onClick={() => setDeleteTarget(detail)}>Delete result</button>
                </div>
              </div>

              <h3>Questions & Answers</h3>
              {detail.questions.map((item: any) => (
                <div className="inset" key={item.id}>
                  <strong>{item.position + 1}. {item.snapshot.prompt}</strong>
                  <p>{item.answer?.feedback ?? "Pending"} · <span className="tabular">{item.answer?.score ?? "-"} / {item.snapshot.marks}</span></p>
                </div>
              ))}

              <h3>Violations ({detail.violations.length})</h3>
              {detail.violations.length ? detail.violations.map((v: any) => (
                <div className="inset" key={v.id}>
                  <div>{v.type} · {new Date(v.createdAt).toLocaleString()}</div>
                  {v.snapshot && <img className="snapshot" src={v.snapshot} alt="Violation snapshot" />}
                </div>
              )) : <Empty>No violations recorded.</Empty>}

              {detail.violations.length > 0 && (
                <button type="button" className="secondary" onClick={() => setConfirmSnapDelete(true)}>Delete snapshots</button>
              )}

              <h3>Override score</h3>
              <Field label="Marks"><input type="number" value={overrideScore} onChange={e => setOverrideScore(e.target.value)} /></Field>
              <Field label="Reason"><input value={overrideReason} onChange={e => setOverrideReason(e.target.value)} /></Field>
              <button type="button" onClick={async () => {
                try {
                  await api(`/results/${drawerId}`, "PATCH", { score: Number(overrideScore), reason: overrideReason });
                  void detailQ.refetch(); void qc.invalidateQueries({ queryKey: ["results"] });
                  toast("Score updated.");
                } catch (err) { toast(errorText(err), true); }
              }}>Save override</button>
            </div>
          ) : null}
        </Drawer>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete result"
          message={`Delete this interview result for ${deleteTarget.user?.profile?.name ?? deleteTarget.user?.email ?? "this student"}? This cannot be undone.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            try {
              await api(`/results/${deleteTarget.id}`, "DELETE");
              if (drawerId === deleteTarget.id) setDrawerId("");
              setDeleteTarget(null);
              void qc.invalidateQueries({ queryKey: ["results"] });
              void qc.invalidateQueries({ queryKey: ["dashboard"] });
              toast("Result deleted.");
            } catch (err) { toast(errorText(err), true); }
          }}
        />
      )}

      {resetTarget && (
        <Modal title="Reset attempt" close={() => setResetTarget(null)}>
          <form className="form" onSubmit={e => void submitReset(e)}>
            <Field label="Reason for resetting"><input value={resetReason} onChange={e => setResetReason(e.target.value)} minLength={3} required autoFocus /></Field>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setResetTarget(null)}>Cancel</button>
              <button className="danger">Confirm reset</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmSnapDelete && (
        <ConfirmDialog
          title="Delete violation snapshots"
          message="Delete all stored camera snapshots for this attempt?"
          confirmLabel="Delete snapshots"
          danger
          onCancel={() => setConfirmSnapDelete(false)}
          onConfirm={async () => {
            await api(`/results/${drawerId}/snapshots`, "DELETE");
            setConfirmSnapDelete(false);
            void detailQ.refetch();
            toast("Snapshots deleted.");
          }}
        />
      )}
    </div>
  );
}

function SettingsEditor() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api<any>("/settings") });
  const [draft, setDraft] = useState<any>(null);
  if (q.isLoading) return <Panel><Skeleton lines={5} /></Panel>;
  if (q.error) return <Notice error>{errorText(q.error)}</Notice>;
  const v = draft ?? q.data;

  async function save() {
    try {
      await api("/settings", "PATCH", v);
      await qc.invalidateQueries({ queryKey: ["settings"] });
      setDraft(null);
      toast("Proctoring settings saved.");
    } catch (e) { toast(errorText(e), true); }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Integrity</span>
          <h1>Proctoring</h1>
          <p>Configure camera rules, thresholds, and snapshot retention.</p>
        </div>
      </div>
      <Panel title="Proctoring rules" subtitle="Changes apply to all new attempts.">
        <div className="form">
          <div className="form-grid">
            {[
              ["Warning limit", "warningLimit"], ["Yaw limit (degrees)", "yaw"], ["Pitch limit (degrees)", "pitch"],
              ["Violation duration (seconds)", "violationSeconds"], ["Reconnect window (seconds)", "reconnectSeconds"], ["Snapshot retention (days)", "retentionDays"]
            ].map(([label, key]) => (
              <Field key={key} label={label}><input type="number" step="any" value={v[key]} onChange={e => setDraft({ ...v, [key]: Number(e.target.value) })} /></Field>
            ))}
          </div>
          {Object.keys(v.rules).map(key => (
            <label key={key} className="check">
              <input type="checkbox" checked={!!v.rules[key]} onChange={e => setDraft({ ...v, rules: { ...v.rules, [key]: e.target.checked } })} />
              Enable {key} rule
            </label>
          ))}
          <div><button type="button" onClick={() => void save()}>Save settings</button></div>
        </div>
      </Panel>
    </div>
  );
}

function ContentEditor() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["content"], queryFn: () => api<any[]>("/content") });
  const kbQ = useQuery({ queryKey: ["counsellor-kb"], queryFn: () => api<{ prompt: string }>("/counsellor-kb") });
  const [kind, setKind] = useState("ABOUT");
  const [draft, setDraft] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [kbDraft, setKbDraft] = useState<string | null>(null);
  const [kbBusy, setKbBusy] = useState(false);

  if (q.isLoading) return <Panel><Skeleton lines={5} /></Panel>;
  if (q.error) return <Notice error>{errorText(q.error)}</Notice>;
  const page = (q.data ?? []).find(p => p.kind === kind);
  const body = draft ?? page?.body ?? "";
  const kbText = kbDraft ?? kbQ.data?.prompt ?? "";

  async function publish() {
    try {
      await api("/content", "POST", { kind, body });
      setDraft(null);
      await qc.invalidateQueries({ queryKey: ["content"] });
      toast("Content version published.");
    } catch (e) { toast(errorText(e), true); }
  }

  async function saveKb() {
    setKbBusy(true);
    try {
      await api("/counsellor-kb", "PATCH", { prompt: kbText });
      setKbDraft(null);
      await qc.invalidateQueries({ queryKey: ["counsellor-kb"] });
      toast("Chatbot company knowledge updated.");
    } catch (e) { toast(errorText(e), true); } finally { setKbBusy(false); }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Candidate Onboarding & AI</span>
          <h1>Content editor</h1>
          <p>Edit company introduction, instructions, consent text, and the AI Career Counsellor knowledge base.</p>
        </div>
      </div>
      <Panel title="Page content" subtitle={`Published version ${page?.version ?? 0}`}>
        <div className="form">
          <div className="toolbar" style={{ justifyContent: "space-between" }}>
            <select value={kind} onChange={e => { setKind(e.target.value); setDraft(null); }}>
              <option value="ABOUT">ABOUT</option>
              <option value="INSTRUCTIONS">INSTRUCTIONS</option>
              <option value="CONSENT">CONSENT</option>
            </select>
            <button type="button" className="secondary" onClick={() => setPreview(!preview)}>{preview ? "Edit" : "Preview"}</button>
          </div>
          {preview ? <div className="inset"><Markdown body={body} /></div> : <textarea rows={10} value={body} onChange={e => setDraft(e.target.value)} />}
          <div><button type="button" disabled={!body.trim()} onClick={() => void publish()}>Publish version</button></div>
        </div>
      </Panel>
      <Panel title="AI Career Counsellor knowledge base" subtitle="Company profile, courses, fees, rules, and instructions used by the student chatbot.">
        {kbQ.isLoading ? <Skeleton lines={5} /> : (
          <div className="form">
            <textarea rows={14} value={kbText} onChange={e => setKbDraft(e.target.value)} placeholder="Enter company profile, courses, and instructions for the AI chatbot..." />
            <div className="toolbar">
              <button type="button" disabled={kbBusy || kbText.trim().length < 20} onClick={() => void saveKb()}>
                {kbBusy ? "Saving..." : "Save chatbot knowledge"}
              </button>
              {kbDraft !== null && (
                <button type="button" className="secondary" onClick={() => setKbDraft(null)}>Discard changes</button>
              )}
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}

export function Admin(_props: { dark: boolean; toggleDark: () => void }) {
  const section = useParams().section ?? "dashboard";
  const [collapsed, setCollapsed] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    const warm = [
      ["dashboard", "/dashboard"],
      ["domains", "/domains"],
      ["tests", "/tests"],
      ["students", "/students"],
      ["results", "/results"],
      ["settings", "/settings"],
      ["content", "/content"],
      ["counsellor-kb", "/counsellor-kb"]
    ] as const;
    for (const [key, url] of warm) {
      void qc.prefetchQuery({ queryKey: [key], queryFn: () => api<any>(url), staleTime: 5 * 60000 });
    }
  }, [qc]);

  const currentNav = NAV_ITEMS.find(n => n.path === section) ?? NAV_ITEMS[0];

  return (
    <div className={`admin-shell admin-light${collapsed ? " collapsed" : ""}`}>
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

        <nav aria-label="Admin navigation">
          {NAV_ITEMS.map(item => (
            <NavLink key={item.path} to={`/admin/${item.path}`} title={item.label}>
              <Icon name={item.icon} size={18} />
              <span className="cmd-nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="cmd-main">
        <header className="cmd-header">
          <div className="breadcrumbs">
            <span>Admin</span>
            <span>/</span>
            <strong>{currentNav.label}</strong>
          </div>
        </header>

        <main className="cmd-content">
          {section === "dashboard" && <Dashboard />}
          {section === "studio" && <QuestionStudio />}
          {section === "templates" && <InterviewTemplates />}
          {section === "students" && <StudentsView />}
          {section === "demo-bookings" && <DemoBookingsView />}
          {section === "results" && <ResultsView />}
          {section === "settings" && <SettingsEditor />}
          {section === "content" && <ContentEditor />}
        </main>
      </div>
    </div>
  );
}
