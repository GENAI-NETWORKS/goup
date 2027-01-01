import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorText } from "./api";
import { ConfirmDialog, DataTable, Drawer, Empty, Field, Icon, InterviewBlueprint, Modal, Notice, Panel, Skeleton, StatusChip, Stepper, useToast } from "./ui";

type RuleDraft = { domainId: string; easy: number; medium: number; hard: number };
type TemplateDraft = {
  id?: string;
  version?: number;
  published?: boolean;
  title: string;
  description: string;
  durationMinutes: number;
  questionSeconds: number;
  passPercent: number;
  negativeMarks: number;
  randomize: boolean;
  attemptLimit: number;
  rules: RuleDraft[];
};

function blankTemplate(): TemplateDraft {
  return {
    title: "",
    description: "",
    durationMinutes: 30,
    questionSeconds: 0,
    passPercent: 60,
    negativeMarks: 0,
    randomize: true,
    attemptLimit: 1,
    rules: []
  };
}

function toTemplateDraft(t: any): TemplateDraft {
  return {
    id: t.id,
    version: t.version ?? 1,
    published: !!t.published,
    title: t.title,
    description: t.description ?? "",
    durationMinutes: t.durationMinutes,
    questionSeconds: t.questionSeconds,
    passPercent: t.passPercent,
    negativeMarks: t.negativeMarks,
    randomize: t.randomize,
    attemptLimit: t.attemptLimit,
    rules: (t.rules ?? []).map((r: any) => ({ domainId: r.domainId, easy: r.easy, medium: r.medium, hard: r.hard }))
  };
}

function distributeCount(total: number, avail: { easy: number; medium: number; hard: number }) {
  let rem = Math.max(0, total);
  const easy = Math.min(avail.easy, rem); rem -= easy;
  const medium = Math.min(avail.medium, rem); rem -= medium;
  const hard = Math.min(avail.hard, rem);
  return { easy, medium, hard };
}

export function InterviewTemplates() {
  const qc = useQueryClient();
  const toast = useToast();
  const testsQ = useQuery({ queryKey: ["tests"], queryFn: () => api<any[]>("/tests") });
  const domainsQ = useQuery({ queryKey: ["domains"], queryFn: () => api<any[]>("/domains") });
  const studentsQ = useQuery({ queryKey: ["students"], queryFn: () => api<any[]>("/students") });

  const [editing, setEditing] = useState<TemplateDraft | null>(null);
  const [viewingTest, setViewingTest] = useState<any | null>(null);
  const [editingDomain, setEditingDomain] = useState<any | null>(null);
  const [domainNameDraft, setDomainNameDraft] = useState("");
  const [deletingDomain, setDeletingDomain] = useState<any | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<any | null>(null);
  const [deletingTest, setDeletingTest] = useState<any | null>(null);
  const [assignStudentIds, setAssignStudentIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const viewQuestionsQ = useQuery({
    queryKey: ["questions", "all-for-template"],
    queryFn: () => api<any[]>("/questions?status=APPROVED"),
    enabled: !!viewingTest
  });

  const domains = (domainsQ.data ?? []).filter(d => d.enabled);

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["tests"] });
    void qc.invalidateQueries({ queryKey: ["domains"] });
    void qc.invalidateQueries({ queryKey: ["questions"] });
  }

  function startNew() {
    const t = blankTemplate();
    setEditing(t);
    setAssignStudentIds([]);
    setError("");
  }

  function startEdit(t: any) {
    setEditing(toTemplateDraft(t));
    setAssignStudentIds([]);
    setError("");
  }

  async function duplicateTemplate(id: string) {
    try {
      await api(`/tests/${id}/duplicate`, "POST");
      refresh();
      toast("Template duplicated.");
    } catch (e) { toast(errorText(e), true); }
  }

  function blueprintSegments(t: TemplateDraft) {
    return t.rules.map(r => {
      const d = domains.find(x => x.id === r.domainId);
      return {
        id: r.domainId,
        name: d?.name ?? "Domain",
        count: r.easy + r.medium + r.hard,
        available: d?.counts?.approved ?? 0
      };
    });
  }

  function deficitMessage(t: TemplateDraft) {
    if (!t.rules.some(r => r.easy + r.medium + r.hard > 0)) {
      return "Select at least one domain with questions from Question Studio.";
    }
    for (const r of t.rules) {
      const d = domains.find(x => x.id === r.domainId);
      if (!d) continue;
      const c = d.counts ?? { easy: 0, medium: 0, hard: 0, approved: 0 };
      const needed = r.easy + r.medium + r.hard;
      if (needed > c.approved) {
        return `${d.name}: needs ${needed} questions, has ${c.approved}.`;
      }
    }
    return "";
  }

  async function saveTemplate(publishAfter = false) {
    if (!editing) return;
    if (!editing.title.trim()) { setError("Enter a template name."); return; }
    setBusy(true); setError("");
    try {
      const payload = {
        title: editing.title.trim(),
        description: editing.description.trim(),
        durationMinutes: editing.durationMinutes,
        questionSeconds: editing.questionSeconds,
        passPercent: editing.passPercent,
        negativeMarks: editing.negativeMarks,
        randomize: editing.randomize,
        attemptLimit: editing.attemptLimit,
        selectionMode: "RANDOM",
        rules: editing.rules.filter(r => r.easy + r.medium + r.hard > 0),
        pickedQuestionIds: [],
        opensAt: null,
        closesAt: null
      };
      const saved = await api<any>(editing.id ? `/tests/${editing.id}` : "/tests", editing.id ? "PATCH" : "POST", payload);
      if (publishAfter) {
        await api(`/tests/${saved.id}/publish`, "POST");
      }
      for (const userId of assignStudentIds) {
        await api("/assignments", "POST", { userId, testId: saved.id });
      }
      refresh();
      toast(publishAfter ? "Template published!" : editing.published ? `Saved as v${saved.version} draft.` : "Template saved.");
      setEditing(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    const segments = blueprintSegments(editing);
    const deficit = deficitMessage(editing);
    const selectedDomainIds = editing.rules.map(r => r.domainId);

    return (
      <div>
        <div className="page-heading">
          <div>
            <span className="eyebrow">Interview Templates</span>
            <h1>{editing.id ? (editing.published ? `New version of ${editing.title}` : `Edit ${editing.title}`) : "Create interview template"}</h1>
            <p>Select domains already prepared in Question Studio and set your interview timing.</p>
          </div>
          <button type="button" className="secondary" onClick={() => setEditing(null)}>Back to templates</button>
        </div>

        <InterviewBlueprint
          title={editing.title}
          version={editing.version}
          durationMinutes={editing.durationMinutes}
          passPercent={editing.passPercent}
          segments={segments}
          ready={!deficit && !!editing.title.trim()}
          warning={deficit || undefined}
        />

        <Panel title="Template details" subtitle="Configure name, timing, and pass criteria.">
          <div className="form">
            <Field label="Template name">
              <input value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} placeholder="e.g. Round 1 Assessment" required />
            </Field>
            <div className="form-grid">
              <Field label="Duration (minutes)"><input type="number" min={1} value={editing.durationMinutes} onChange={e => setEditing({ ...editing, durationMinutes: Number(e.target.value) || 30 })} /></Field>
              <Field label="Pass mark (%)"><input type="number" min={0} max={100} value={editing.passPercent} onChange={e => setEditing({ ...editing, passPercent: Number(e.target.value) || 0 })} /></Field>
              <Field label="Negative marking per wrong answer"><input type="number" min={0} step={0.25} value={editing.negativeMarks} onChange={e => setEditing({ ...editing, negativeMarks: Number(e.target.value) || 0 })} /></Field>
              <Field label="Seconds per question (0 = unlimited)"><input type="number" min={0} value={editing.questionSeconds} onChange={e => setEditing({ ...editing, questionSeconds: Number(e.target.value) || 0 })} /></Field>
            </div>
            <label className="check">
              <input type="checkbox" checked={editing.randomize} onChange={e => setEditing({ ...editing, randomize: e.target.checked })} />
              Randomize question order for each student
            </label>
          </div>
        </Panel>

        <Panel title="Select domains from Question Studio" subtitle="Checked domains automatically use their prepared questions.">
          {!domains.length ? (
            <Empty action={<Link className="button" to="/admin/studio">Open Question Studio</Link>}>
              No domains found. Add domains and questions in Question Studio first.
            </Empty>
          ) : (
            <div className="form" style={{ gap: 10 }}>
              {domains.map(d => {
                const counts = d.counts ?? { easy: 0, medium: 0, hard: 0, approved: 0 };
                const checked = selectedDomainIds.includes(d.id);
                const rule = editing.rules.find(r => r.domainId === d.id);
                const currentCount = rule ? rule.easy + rule.medium + rule.hard : 0;

                return (
                  <div key={d.id} className="inset" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                    <label className="check" style={{ gap: 10 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={counts.approved === 0}
                        onChange={e => {
                          if (e.target.checked) {
                            const filled = distributeCount(counts.approved, counts);
                            setEditing({ ...editing, rules: [...editing.rules, { domainId: d.id, ...filled }] });
                          } else {
                            setEditing({ ...editing, rules: editing.rules.filter(r => r.domainId !== d.id) });
                          }
                        }}
                      />
                      <div>
                        <strong>{d.name}</strong>
                        <p style={{ fontSize: "0.8rem" }}>{counts.approved} question{counts.approved === 1 ? "" : "s"} available</p>
                      </div>
                    </label>
                    <div className="toolbar">
                      {checked && (
                        <>
                          <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Questions:</span>
                          <Stepper
                            value={currentCount}
                            min={1}
                            max={Math.max(1, counts.approved)}
                            onChange={val => {
                              const next = distributeCount(val, counts);
                              setEditing({ ...editing, rules: editing.rules.map(r => r.domainId === d.id ? { domainId: d.id, ...next } : r) });
                            }}
                          />
                        </>
                      )}
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => { setEditingDomain(d); setDomainNameDraft(d.name); }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Delete ${d.name}`}
                        title="Delete domain"
                        onClick={() => setDeletingDomain(d)}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="Assign students (optional)" subtitle="Assign this template right away when publishing.">
          {(studentsQ.data ?? []).length ? (
            <div className="form" style={{ gap: 8, maxHeight: 200, overflowY: "auto" }}>
              {(studentsQ.data ?? []).map((s: any) => (
                <label key={s.id} className="check">
                  <input
                    type="checkbox"
                    checked={assignStudentIds.includes(s.id)}
                    onChange={e => setAssignStudentIds(old => e.target.checked ? [...old, s.id] : old.filter(x => x !== s.id))}
                  />
                  <span>{s.profile?.name ?? s.email} ({s.profile?.registerNumber})</span>
                </label>
              ))}
            </div>
          ) : <Empty>No students registered yet.</Empty>}
        </Panel>

        {error && <div style={{ marginBottom: 16 }}><Notice error>{error}</Notice></div>}

        <div className="form-actions">
          <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
          <button type="button" className="secondary" disabled={busy || !editing.title.trim()} onClick={() => void saveTemplate(false)}>Save draft</button>
          <button type="button" disabled={busy || !!deficit || !editing.title.trim()} onClick={() => void saveTemplate(true)}>
            {busy ? "Publishing…" : "Publish template"}
          </button>
        </div>

        {editingDomain && (
          <Modal title={`Edit domain: ${editingDomain.name}`} close={() => setEditingDomain(null)}>
            <form className="form" onSubmit={async e => {
              e.preventDefault();
              try {
                await api(`/domains/${editingDomain.id}`, "PATCH", { name: domainNameDraft.trim(), enabled: editingDomain.enabled });
                setEditingDomain(null);
                refresh();
                toast("Domain updated.");
              } catch (err) { toast(errorText(err), true); }
            }}>
              <Field label="Domain name">
                <input value={domainNameDraft} onChange={e => setDomainNameDraft(e.target.value)} required autoFocus />
              </Field>
              <div className="form-actions">
                <button type="button" className="secondary" onClick={() => setEditingDomain(null)}>Cancel</button>
                <button>Save domain</button>
              </div>
            </form>
          </Modal>
        )}

        {deletingDomain && (
          <ConfirmDialog
            title="Delete domain"
            message={`Delete "${deletingDomain.name}" and all its questions? Related templates will return to draft.`}
            confirmLabel="Delete"
            danger
            onCancel={() => setDeletingDomain(null)}
            onConfirm={async () => {
              try {
                await api(`/domains/${deletingDomain.id}`, "DELETE");
                setEditing(old => old ? { ...old, rules: old.rules.filter(r => r.domainId !== deletingDomain.id) } : old);
                setDeletingDomain(null);
                refresh();
                toast("Domain deleted.");
              } catch (err) { toast(errorText(err), true); }
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Interview Templates</span>
          <h1>Interview Templates</h1>
          <p>Create interviews using the domains and questions already set up in Question Studio.</p>
        </div>
        <button type="button" onClick={startNew}><Icon name="plus" size={16} /> New template</button>
      </div>

      <Panel>
        {testsQ.isLoading ? <Skeleton lines={4} /> : (
          <DataTable
            rows={testsQ.data ?? []}
            empty="No interview templates yet. Create your first template."
            columns={[
              {
                key: "title", label: "Template", sortValue: t => t.title,
                render: t => <div><strong>{t.title}</strong> <StatusChip>v{t.version ?? 1}</StatusChip></div>
              },
              {
                key: "questions", label: "Questions",
                sortValue: t => t.selectionMode === "PICKED"
                  ? (t.pickedQuestions?.length ?? 0)
                  : t.rules.reduce((n: number, r: any) => n + r.easy + r.medium + r.hard, 0),
                render: t => (
                  <span className="tabular">
                    {t.selectionMode === "PICKED"
                      ? (t.pickedQuestions?.length ?? 0)
                      : t.rules.reduce((n: number, r: any) => n + r.easy + r.medium + r.hard, 0)}
                  </span>
                )
              },
              { key: "duration", label: "Duration", sortValue: t => t.durationMinutes, render: t => <span className="tabular">{t.durationMinutes} min</span> },
              { key: "status", label: "Status", sortValue: t => (t.published ? 1 : 0), render: t => <StatusChip tone={t.published ? "success" : "warning"}>{t.published ? "Published" : "Draft"}</StatusChip> },
              {
                key: "actions", label: "Actions",
                render: t => (
                  <div className="toolbar">
                    <button type="button" className="secondary" onClick={() => setViewingTest(t)}>View questions</button>
                    <button type="button" className="secondary" onClick={() => startEdit(t)}>Edit</button>
                    <button type="button" className="secondary" onClick={() => void duplicateTemplate(t.id)} title="Duplicate"><Icon name="copy" size={14} /></button>
                    <button type="button" className="secondary" style={{ color: "var(--danger)" }} onClick={() => setDeletingTest(t)} title="Delete template" aria-label="Delete template"><Icon name="trash" size={14} /></button>
                  </div>
                )
              }
            ]}
          />
        )}
      </Panel>

      {viewingTest && (() => {
        const domainIds = new Set((viewingTest.rules ?? []).map((r: any) => r.domainId));
        const matched = (viewQuestionsQ.data ?? []).filter(q => domainIds.has(q.domainId));
        const LETTERS = ["A", "B", "C", "D"];
        return (
          <Drawer title={`${viewingTest.title} (v${viewingTest.version ?? 1})`} close={() => setViewingTest(null)}>
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <StatusChip tone={viewingTest.published ? "success" : "warning"}>{viewingTest.published ? "Published" : "Draft"}</StatusChip>
              <button type="button" onClick={() => { const t = viewingTest; setViewingTest(null); startEdit(t); }}>Edit template</button>
            </div>
            {viewQuestionsQ.isLoading ? <Skeleton lines={5} /> : !matched.length ? (
              <Empty>No approved questions found in this template's domains.</Empty>
            ) : (
              <div className="form" style={{ gap: 12 }}>
                {matched.map((q, idx) => (
                  <div key={q.id} className="inset" style={{ gap: 8 }}>
                    <div className="toolbar" style={{ justifyContent: "space-between" }}>
                      <strong>Question {idx + 1}</strong>
                      <div className="toolbar" style={{ gap: 6 }}>
                        <StatusChip tone="primary">{q.domain?.name ?? "Domain"}</StatusChip>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 26, padding: "2px 8px", fontSize: "0.74rem" }}
                          onClick={() => setEditingQuestion({
                            ...q,
                            options: (q.options ?? []).map((o: any) => ({ text: o.text, correct: !!o.correct }))
                          })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 26, padding: "2px 6px" }}
                          aria-label={`Delete question ${idx + 1}`}
                          title="Delete question"
                          onClick={() => setDeletingQuestion(q)}
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                    </div>
                    <div style={{ fontWeight: 500, whiteSpace: "pre-wrap" }}>{q.prompt}</div>
                    <div className="form" style={{ gap: 4 }}>
                      {(q.options ?? []).map((o: any, oIdx: number) => (
                        <div key={o.id ?? oIdx} className={`option-row${o.correct ? " correct" : ""}`} style={{ gridTemplateColumns: "28px minmax(0, 1fr)" }}>
                          <span className="option-letter">{LETTERS[oIdx] ?? oIdx + 1}</span>
                          <span style={{ fontWeight: o.correct ? 600 : 400 }}>{o.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Drawer>
        );
      })()}

      {editingQuestion && (
        <Modal title="Edit question" close={() => setEditingQuestion(null)}>
          <form className="form" onSubmit={async e => {
            e.preventDefault();
            try {
              await api(`/questions/${editingQuestion.id}`, "PATCH", {
                domainId: editingQuestion.domainId,
                type: editingQuestion.type || "SINGLE",
                status: editingQuestion.status || "APPROVED",
                topic: editingQuestion.topic || editingQuestion.domain?.name || "General",
                difficulty: editingQuestion.difficulty || "MEDIUM",
                marks: Number(editingQuestion.marks) || 1,
                prompt: editingQuestion.prompt.trim(),
                options: editingQuestion.options.map((o: any) => ({ text: o.text.trim(), correct: !!o.correct }))
              });
              setEditingQuestion(null);
              refresh();
              toast("Question updated.");
            } catch (err) { toast(errorText(err), true); }
          }}>
            <Field label="Question">
              <textarea
                rows={3}
                value={editingQuestion.prompt}
                onChange={e => setEditingQuestion({ ...editingQuestion, prompt: e.target.value })}
                required
              />
            </Field>
            <div className="form" style={{ gap: 8 }}>
              {(editingQuestion.options ?? []).map((opt: any, idx: number) => (
                <div key={idx} className={`option-row${opt.correct ? " correct" : ""}`}>
                  <span className="option-letter">{["A", "B", "C", "D"][idx] ?? idx + 1}</span>
                  <input
                    type="radio"
                    name="edit-q-correct"
                    checked={!!opt.correct}
                    onChange={() => setEditingQuestion({
                      ...editingQuestion,
                      options: editingQuestion.options.map((o: any, i: number) => ({ ...o, correct: i === idx }))
                    })}
                    aria-label={`Mark option ${idx + 1} as correct`}
                  />
                  <input
                    value={opt.text}
                    onChange={e => setEditingQuestion({
                      ...editingQuestion,
                      options: editingQuestion.options.map((o: any, i: number) => i === idx ? { ...o, text: e.target.value } : o)
                    })}
                    required
                  />
                </div>
              ))}
            </div>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setEditingQuestion(null)}>Cancel</button>
              <button>Save question</button>
            </div>
          </form>
        </Modal>
      )}

      {deletingQuestion && (
        <ConfirmDialog
          title="Delete question"
          message="Delete this question from the domain? This cannot be undone."
          confirmLabel="Delete"
          danger
          onCancel={() => setDeletingQuestion(null)}
          onConfirm={async () => {
            try {
              await api(`/questions/${deletingQuestion.id}`, "DELETE");
              setDeletingQuestion(null);
              refresh();
              toast("Question deleted.");
            } catch (err) { toast(errorText(err), true); }
          }}
        />
      )}
      {deletingTest && (
        <ConfirmDialog
          title="Delete template"
          message={`Delete "${deletingTest.title}" (v${deletingTest.version ?? 1}) and all its assignments/attempts? This cannot be undone.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeletingTest(null)}
          onConfirm={async () => {
            try {
              await api(`/tests/${deletingTest.id}`, "DELETE");
              setDeletingTest(null);
              refresh();
              toast("Template deleted.");
            } catch (err) { toast(errorText(err), true); }
          }}
        />
      )}
    </div>
  );
}
