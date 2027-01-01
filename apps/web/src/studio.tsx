import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorText } from "./api";
import { Field, Icon, Notice, Panel, StatusChip, Stepper, useToast } from "./ui";

const LETTERS = ["A", "B", "C", "D"] as const;

type OptionDraft = { text: string; correct: boolean };
type TestCaseDraft = { input: string; expected: string };
type QuestionCardDraft = {
  id?: string;
  type: "SINGLE" | "TEXT" | "CODING";
  prompt: string;
  modelAnswer?: string;
  keywords?: string;
  starterCode?: string;
  testCases?: TestCaseDraft[];
  options: [OptionDraft, OptionDraft, OptionDraft, OptionDraft];
  saved?: boolean;
};

type DomainSlotDraft = {
  domainId?: string;
  name: string;
  questionCount: number;
  questions: QuestionCardDraft[];
};

function blankQuestion(): QuestionCardDraft {
  return {
    type: "SINGLE",
    prompt: "",
    modelAnswer: "",
    keywords: "",
    starterCode: "# Read input using input() and print the result\n",
    testCases: [
      { input: "", expected: "" },
      { input: "", expected: "" }
    ],
    options: [
      { text: "", correct: true },
      { text: "", correct: false },
      { text: "", correct: false },
      { text: "", correct: false }
    ]
  };
}

function resizeQuestions(current: QuestionCardDraft[], count: number): QuestionCardDraft[] {
  const next = [...current];
  while (next.length < count) next.push(blankQuestion());
  return next.slice(0, count);
}

export function QuestionStudio() {
  const qc = useQueryClient();
  const toast = useToast();
  const domainsQ = useQuery({ queryKey: ["domains"], queryFn: () => api<any[]>("/domains") });
  const existingDomains = domainsQ.data ?? [];

  const [domainCount, setDomainCount] = useState(1);
  const [slots, setSlots] = useState<DomainSlotDraft[]>([
    { name: "", questionCount: 5, questions: resizeQuestions([], 5) }
  ]);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateDomainCount(nextCount: number) {
    const count = Math.max(1, Math.min(10, nextCount));
    setDomainCount(count);
    setSlots(old => {
      const copy = [...old];
      while (copy.length < count) {
        copy.push({ name: "", questionCount: 5, questions: resizeQuestions([], 5) });
      }
      return copy.slice(0, count);
    });
    if (activeSlotIdx >= count) setActiveSlotIdx(count - 1);
  }

  function updateSlot(idx: number, patch: Partial<DomainSlotDraft>) {
    setSlots(old => old.map((slot, i) => {
      if (i !== idx) return slot;
      const merged = { ...slot, ...patch };
      if (patch.questionCount !== undefined) {
        merged.questions = resizeQuestions(slot.questions, Math.max(1, Math.min(50, patch.questionCount)));
      }
      return merged;
    }));
  }

  function updateQuestion(slotIdx: number, qIdx: number, updater: (q: QuestionCardDraft) => QuestionCardDraft) {
    setSlots(old => old.map((slot, i) => {
      if (i !== slotIdx) return slot;
      return {
        ...slot,
        questions: slot.questions.map((q, j) => (j === qIdx ? { ...updater(q), saved: false } : q))
      };
    }));
  }

  async function saveAllQuestions() {
    setError("");
    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const slot = slots[sIdx];
      if (!slot.name.trim()) {
        setError(`Enter a domain name for Domain ${sIdx + 1}.`);
        setActiveSlotIdx(sIdx);
        return;
      }
      for (let qIdx = 0; qIdx < slot.questions.length; qIdx++) {
        const q = slot.questions[qIdx];
        if (!q.prompt.trim()) {
          setError(`Enter the prompt for Question ${qIdx + 1} in "${slot.name}".`);
          setActiveSlotIdx(sIdx);
          return;
        }
        if (q.type === "SINGLE" && q.options.some(o => !o.text.trim())) {
          setError(`Complete all 4 options for Question ${qIdx + 1} in "${slot.name}".`);
          setActiveSlotIdx(sIdx);
          return;
        }
        if (q.type === "CODING") {
          const validCases = (q.testCases ?? []).filter(tc => tc.expected.trim().length > 0);
          if (validCases.length === 0) {
            setError(`Add at least one test case with expected output for Question ${qIdx + 1} in "${slot.name}".`);
            setActiveSlotIdx(sIdx);
            return;
          }
        }
      }
    }

    setSaving(true);
    try {
      const updatedSlots = [...slots];
      let savedCount = 0;

      for (let sIdx = 0; sIdx < updatedSlots.length; sIdx++) {
        const slot = updatedSlots[sIdx];
        const trimmedName = slot.name.trim();
        let domainId = slot.domainId || existingDomains.find(d => d.name.toLowerCase() === trimmedName.toLowerCase())?.id;

        if (!domainId) {
          const createdDomain = await api<any>("/domains", "POST", { name: trimmedName, enabled: true });
          domainId = createdDomain.id;
        }

        const updatedQuestions = [...slot.questions];
        for (let qIdx = 0; qIdx < updatedQuestions.length; qIdx++) {
          const q = updatedQuestions[qIdx];
          if (q.saved && q.id) continue;
          const payload = q.type === "CODING"
            ? {
              domainId,
              type: "TEXT",
              status: "APPROVED",
              topic: trimmedName,
              difficulty: "HARD",
              marks: 10,
              prompt: q.prompt.trim(),
              modelAnswer: `__PYTHON_CODING__:${JSON.stringify({
                kind: "python",
                starterCode: q.starterCode ?? "",
                testCases: (q.testCases ?? []).filter(tc => tc.expected.trim().length > 0)
              })}`,
              keywords: ["python"],
              options: []
            }
            : q.type === "TEXT"
            ? {
              domainId,
              type: "TEXT",
              status: "APPROVED",
              topic: trimmedName,
              difficulty: "MEDIUM",
              marks: 5,
              prompt: q.prompt.trim(),
              modelAnswer: (q.modelAnswer || "").trim(),
              keywords: (q.keywords || "").split(",").map(k => k.trim()).filter(Boolean),
              options: []
            }
            : {
              domainId,
              type: "SINGLE",
              status: "APPROVED",
              topic: trimmedName,
              difficulty: "MEDIUM",
              marks: 1,
              prompt: q.prompt.trim(),
              options: q.options.map(o => ({ text: o.text.trim(), correct: o.correct }))
            };
          const savedQ = await api<any>(q.id ? `/questions/${q.id}` : "/questions", q.id ? "PATCH" : "POST", payload);
          updatedQuestions[qIdx] = { ...q, id: savedQ.id, saved: true };
          savedCount++;
        }
        updatedSlots[sIdx] = { ...slot, domainId, questions: updatedQuestions };
      }

      setSlots(updatedSlots);
      void qc.invalidateQueries({ queryKey: ["domains"] });
      void qc.invalidateQueries({ queryKey: ["questions"] });
      toast(`Saved ${savedCount} question${savedCount === 1 ? "" : "s"} successfully.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  const activeSlot = slots[activeSlotIdx] ?? slots[0];
  const totalQuestions = slots.reduce((sum, s) => sum + s.questions.length, 0);

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Question Studio</span>
          <h1>Question Studio</h1>
          <p>Set domains, question count per domain, and enter 4-option questions.</p>
        </div>
        <div className="toolbar">
          <StatusChip tone="primary">{totalQuestions} total questions</StatusChip>
          <button type="button" disabled={saving} onClick={() => void saveAllQuestions()}>
            <Icon name="check" size={16} /> {saving ? "Saving…" : "Save all questions"}
          </button>
        </div>
      </div>

      {/* Step 1, 2, 3: Simple Slot Setup */}
      <Panel title="Interview slot setup" subtitle="1. Number of domains · 2. Domain name · 3. Questions per domain">
        <div className="form">
          <Field label="1. How many domains?">
            <Stepper value={domainCount} min={1} max={10} onChange={updateDomainCount} />
          </Field>

          <div className="form" style={{ gap: 10 }}>
            {slots.map((slot, idx) => (
              <div
                key={idx}
                className="inset"
                style={{
                  gridTemplateColumns: "minmax(0, 1fr) auto auto",
                  alignItems: "end",
                  borderColor: idx === activeSlotIdx ? "var(--primary)" : undefined,
                  background: idx === activeSlotIdx ? "var(--primary-soft)" : undefined
                }}
              >
                <Field label={`2. Domain ${idx + 1} name`}>
                  <input
                    list="existing-domains"
                    value={slot.name}
                    placeholder="e.g. AI Developer, Python, SQL"
                    onChange={e => {
                      const val = e.target.value;
                      const match = existingDomains.find(d => d.name.toLowerCase() === val.trim().toLowerCase());
                      updateSlot(idx, { name: val, domainId: match?.id });
                    }}
                  />
                </Field>
                <Field label="3. Questions">
                  <Stepper
                    value={slot.questionCount}
                    min={1}
                    max={50}
                    onChange={val => updateSlot(idx, { questionCount: val })}
                  />
                </Field>
                <button
                  type="button"
                  className={idx === activeSlotIdx ? "" : "secondary"}
                  onClick={() => setActiveSlotIdx(idx)}
                >
                  Edit questions
                </button>
              </div>
            ))}
          </div>
          <datalist id="existing-domains">
            {existingDomains.map(d => <option key={d.id} value={d.name} />)}
          </datalist>
        </div>
      </Panel>

      {error && <div style={{ marginBottom: 16 }}><Notice error>{error}</Notice></div>}

      {/* Step 4: Questions - 4 options each */}
      {activeSlot && (
        <Panel
          title={`${activeSlot.name.trim() || `Domain ${activeSlotIdx + 1}`}: Questions (${activeSlot.questions.length})`}
          subtitle="Enter each question and its 4 options (A–D). Select the radio button for the correct answer."
        >
          <div className="form" style={{ gap: 16 }}>
            {activeSlot.questions.map((q, qIdx) => (
              <div key={qIdx} className="inset" style={{ gap: 12 }}>
                <div className="toolbar" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div className="toolbar" style={{ gap: 10 }}>
                    <strong>Question {qIdx + 1}</strong>
                    <select
                      aria-label={`Question ${qIdx + 1} type`}
                      value={q.type}
                      onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({
                        ...old,
                        type: e.target.value as "SINGLE" | "TEXT" | "CODING"
                      }))}
                      style={{ minHeight: 34, padding: "4px 10px" }}
                    >
                      <option value="SINGLE">Multiple choice (A-D)</option>
                      <option value="TEXT">English Communication (Audio + Written)</option>
                      <option value="CODING">Python Coding (Test Cases)</option>
                    </select>
                  </div>
                  {q.saved && <StatusChip tone="success">Saved</StatusChip>}
                </div>
                <textarea
                  rows={2}
                  value={q.prompt}
                  placeholder={
                    q.type === "CODING"
                      ? `Enter Python coding problem for Question ${qIdx + 1} (mention expected input & output format)...`
                      : q.type === "TEXT"
                        ? `Enter workplace communication scenario for Question ${qIdx + 1}...`
                        : `Enter question ${qIdx + 1}…`
                  }
                  onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({ ...old, prompt: e.target.value }))}
                />
                {q.type === "CODING" ? (
                  <div className="form" style={{ gap: 12 }}>
                    <Field label="Starter code (Python 3)">
                      <textarea
                        rows={4}
                        value={q.starterCode ?? ""}
                        onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({ ...old, starterCode: e.target.value }))}
                        style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.88rem" }}
                      />
                    </Field>
                    <div className="form" style={{ gap: 8 }}>
                      <div className="toolbar" style={{ justifyContent: "space-between" }}>
                        <strong style={{ fontSize: "0.9rem" }}>Test cases (Python stdin / stdout)</strong>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => updateQuestion(activeSlotIdx, qIdx, old => ({
                            ...old,
                            testCases: [...(old.testCases ?? []), { input: "", expected: "" }]
                          }))}
                        >
                          <Icon name="plus" size={14} /> Add test case
                        </button>
                      </div>
                      {(q.testCases ?? []).map((tc, tcIdx) => (
                        <div key={tcIdx} className="form-grid" style={{ gridTemplateColumns: "1fr 1fr auto", alignItems: "end", gap: 8 }}>
                          <Field label={`Test ${tcIdx + 1} input`}>
                            <textarea
                              rows={2}
                              value={tc.input}
                              placeholder="e.g. 5"
                              onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({
                                ...old,
                                testCases: (old.testCases ?? []).map((item, i) => (i === tcIdx ? { ...item, input: e.target.value } : item))
                              }))}
                              style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.84rem" }}
                            />
                          </Field>
                          <Field label={`Test ${tcIdx + 1} expected output`}>
                            <textarea
                              rows={2}
                              value={tc.expected}
                              placeholder="e.g. 120"
                              onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({
                                ...old,
                                testCases: (old.testCases ?? []).map((item, i) => (i === tcIdx ? { ...item, expected: e.target.value } : item))
                              }))}
                              style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.84rem" }}
                            />
                          </Field>
                          <button
                            type="button"
                            className="secondary"
                            aria-label={`Remove test case ${tcIdx + 1}`}
                            disabled={(q.testCases?.length ?? 0) <= 1}
                            onClick={() => updateQuestion(activeSlotIdx, qIdx, old => ({
                              ...old,
                              testCases: (old.testCases ?? []).filter((_, i) => i !== tcIdx)
                            }))}
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : q.type === "TEXT" ? (
                  <div className="form" style={{ gap: 10 }}>
                    <Field label="Evaluation guide / model response (optional)">
                      <textarea
                        rows={2}
                        value={q.modelAnswer ?? ""}
                        placeholder="Describe what a strong, professional English response should include..."
                        onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({ ...old, modelAnswer: e.target.value }))}
                      />
                    </Field>
                    <Field label="Key communication points (comma-separated, optional)">
                      <input
                        value={q.keywords ?? ""}
                        placeholder="e.g. empathy, clear plan, timeline, ownership, follow-up"
                        onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({ ...old, keywords: e.target.value }))}
                      />
                    </Field>
                  </div>
                ) : (
                  <div className="form-grid">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className={`option-row${opt.correct ? " correct" : ""}`}>
                        <span className="option-letter">{LETTERS[oIdx]}</span>
                        <input
                          type="radio"
                          name={`q-${activeSlotIdx}-${qIdx}-correct`}
                          checked={opt.correct}
                          aria-label={`Mark option ${LETTERS[oIdx]} as correct`}
                          onChange={() => updateQuestion(activeSlotIdx, qIdx, old => ({
                            ...old,
                            options: old.options.map((o, i) => ({ ...o, correct: i === oIdx })) as QuestionCardDraft["options"]
                          }))}
                        />
                        <input
                          value={opt.text}
                          placeholder={`Option ${LETTERS[oIdx]}`}
                          onChange={e => updateQuestion(activeSlotIdx, qIdx, old => ({
                            ...old,
                            options: old.options.map((o, i) => (i === oIdx ? { ...o, text: e.target.value } : o)) as QuestionCardDraft["options"]
                          }))}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="form-actions" style={{ marginTop: 16 }}>
            <button type="button" disabled={saving} onClick={() => void saveAllQuestions()}>
              <Icon name="check" size={16} /> {saving ? "Saving…" : "Save all questions"}
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
