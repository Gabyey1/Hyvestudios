"use client";

import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import type { AnswerSnapshot } from "@/types/registrant";

const types = [
  ["short_text", "Short text"], ["long_text", "Paragraph"], ["email", "Email"], ["number", "Number"],
  ["date", "Date"], ["yes_no", "Yes / No"], ["radio", "Radio buttons"], ["checkboxes", "Checkboxes"],
  ["dropdown", "Dropdown"], ["file", "File upload"],
];
type Question = Omit<AnswerSnapshot, "answer">;
const optionTypes = new Set(["radio", "checkboxes", "dropdown"]);
function makeQuestion(): Question { return { questionId: crypto.randomUUID(), question: "", type: "short_text", options: [], required: false }; }

export function QuestionBuilder({ eventId, initialQuestions }: { eventId: string; initialQuestions: Question[] }) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  function update(index: number, values: Partial<Question>) { setQuestions((current) => current.map((question, item) => item === index ? { ...question, ...values } : question)); }
  async function save() {
    setSaving(true); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}/questions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questions }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not save the registration form.");
      setQuestions(data.questions); setNotice("Form saved. Existing registrations keep their original question snapshots.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save the registration form."); }
    finally { setSaving(false); }
  }
  return <section className="profile-card question-builder"><div className="card-heading"><div><span className="eyebrow">REGISTRATION FORM</span><h2>Custom questions</h2><p>Changes affect future registrations. Past submissions retain their saved question text and type.</p></div><button className="button button-dark" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : <><Save size={15}/> Save form</>}</button></div>
    {error && <div className="notice notice-error">{error}</div>}{notice && <div className="notice notice-success">{notice}</div>}
    <div className="builder-list">{questions.map((question, index) => <article className="builder-question" key={question.questionId}><div className="builder-question-top"><span className="builder-number">{String(index + 1).padStart(2,"0")}</span><label className="required-toggle"><input type="checkbox" checked={Boolean(question.required)} onChange={(event) => update(index, { required: event.target.checked })}/> Required</label><button className="delete-question" aria-label="Delete question" onClick={() => setQuestions((current) => current.filter((_, item) => item !== index))}><Trash2 size={15}/></button></div><div className="builder-grid"><label>Question text<input value={question.question} onChange={(event) => update(index, { question: event.target.value })} placeholder="What would you like to ask?" maxLength={500}/></label><label>Answer type<select value={question.type} onChange={(event) => update(index, { type: event.target.value, options: optionTypes.has(event.target.value) ? question.options?.length ? question.options : [""] : [] })}>{types.map(([type,label]) => <option key={type} value={type}>{label}</option>)}</select></label></div>{optionTypes.has(question.type) && <label className="builder-options">Answer options <textarea rows={Math.min(6, Math.max(2, question.options?.length ?? 2))} value={(question.options ?? []).join("\n")} onChange={(event) => update(index, { options: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean).slice(0,30) })} placeholder="Add one option per line"/><small>Enter one option per line.</small></label>}</article>)}</div><button className="button button-outline add-question" onClick={() => setQuestions((current) => [...current, makeQuestion()])}><Plus size={16}/> Add question</button>
  </section>;
}
