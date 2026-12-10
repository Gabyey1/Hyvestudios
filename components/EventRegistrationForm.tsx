"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import type { AnswerSnapshot } from "@/types/registrant";

type Question = Omit<AnswerSnapshot, "answer">;
type Waiver = { id: string; title: string; version: string; text: string };
type Answers = Record<string, string | string[]>;

export function EventRegistrationForm({ eventId, questions, waivers }: { eventId: string; questions: Question[]; waivers: Waiver[] }) {
  const [answers, setAnswers] = useState<Answers>(() => Object.fromEntries(questions.map((question) => [question.questionId, question.type === "checkboxes" ? [] : ""])));
  const [files, setFiles] = useState<Record<string, File>>({});
  const [acceptedWaivers, setAcceptedWaivers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function answer(id: string, value: string | string[]) { setAnswers((current) => ({ ...current, [id]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setError("");
    const form = new FormData(event.currentTarget);
    const body = new FormData();
    body.append("registration", JSON.stringify({
      fullName: form.get("fullName"), email: form.get("email"), phone: form.get("phone"),
      dateOfBirth: form.get("dateOfBirth"), gender: form.get("gender"), address: form.get("address"), signature: form.get("signature"),
      answers: questions.map((question) => ({ questionId: question.questionId, answer: answers[question.questionId] ?? "" })),
      acceptedWaiverIds: acceptedWaivers,
    }));
    for (const question of questions) if (files[question.questionId]) body.append(`file:${question.questionId}`, files[question.questionId]);
    try {
      const response = await fetch(`/api/public/events/${encodeURIComponent(eventId)}/register`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not complete registration.");
      window.location.assign(`/ticket/${encodeURIComponent(data.token)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete registration.");
      setSubmitting(false);
    }
  }

  function renderQuestion(question: Question) {
    const value = answers[question.questionId] ?? "";
    const options = question.type === "yes_no" ? ["Yes", "No"] : question.options ?? [];
    if (question.type === "checkboxes") {
      const selected = Array.isArray(value) ? value : [];
      return <div className="registration-options">{options.map((option) => <label key={option}><input type="checkbox" checked={selected.includes(option)} onChange={(event) => answer(question.questionId, event.target.checked ? [...selected, option] : selected.filter((item) => item !== option))}/>{option}</label>)}</div>;
    }
    if (["radio", "multiple_choice", "yes_no"].includes(question.type)) {
      return <div className="registration-options">{options.map((option) => <label key={option}><input type="radio" name={`question:${question.questionId}`} checked={value === option} onChange={() => answer(question.questionId, option)}/>{option}</label>)}</div>;
    }
    if (question.type === "dropdown") return <select required={Boolean(question.required)} value={typeof value === "string" ? value : ""} onChange={(event) => answer(question.questionId, event.target.value)}><option value="">Choose an option</option>{options.map((option) => <option key={option}>{option}</option>)}</select>;
    if (question.type === "file") return <><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain" required={Boolean(question.required)} onChange={(event) => { const file = event.target.files?.[0]; if (file) setFiles((current) => ({ ...current, [question.questionId]: file })); else setFiles((current) => { const next = { ...current }; delete next[question.questionId]; return next; }); }}/><small>PDF, JPEG, PNG, WebP, or text file; maximum 10 MB.</small></>;
    const inputType = question.type === "date" ? "date" : question.type === "email" ? "email" : question.type === "number" ? "number" : "text";
    if (["long_text", "paragraph"].includes(question.type)) return <textarea rows={4} required={Boolean(question.required)} value={typeof value === "string" ? value : ""} onChange={(event) => answer(question.questionId, event.target.value)} maxLength={10000}/>;
    return <input type={inputType} required={Boolean(question.required)} value={typeof value === "string" ? value : ""} onChange={(event) => answer(question.questionId, event.target.value)} maxLength={10000}/>;
  }

  return <form className="registration-form" onSubmit={submit}>
    <section className="registration-card"><span className="eyebrow">PARTICIPANT DETAILS</span><h2>Personal information</h2><div className="registration-grid">
      <label>Full name<input name="fullName" required maxLength={200} autoComplete="name"/></label>
      <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email"/></label>
      <label>Contact number<input name="phone" type="tel" required maxLength={60} autoComplete="tel"/></label>
      <label>Date of birth<input name="dateOfBirth" type="date"/></label>
      <label>Gender<input name="gender" maxLength={80}/></label>
      <label className="registration-span-two">Address<textarea name="address" rows={2} maxLength={500}/></label>
    </div></section>

    {questions.length > 0 && <section className="registration-card"><span className="eyebrow">EVENT QUESTIONS</span><h2>Registration form</h2><div className="registration-questions">{questions.map((question, index) => <label className="registration-question" key={question.questionId}><span>{String(index + 1).padStart(2, "0")} · {question.question}{question.required ? <b> Required</b> : null}</span>{renderQuestion(question)}</label>)}</div></section>}

    {waivers.length > 0 && <section className="registration-card"><span className="eyebrow">REQUIRED AGREEMENTS</span><h2>Event waivers</h2><div className="registration-waivers">{waivers.map((waiver) => <article className="registration-waiver" key={waiver.id}><span className="waiver-version">{waiver.version}</span><h3>{waiver.title}</h3><p>{waiver.text}</p><label><input type="checkbox" required checked={acceptedWaivers.includes(waiver.id)} onChange={(event) => setAcceptedWaivers((current) => event.target.checked ? [...current, waiver.id] : current.filter((id) => id !== waiver.id))}/> I have read and agree to this waiver.</label></article>)}</div><label className="registration-signature">Electronic signature (optional)<input name="signature" maxLength={200} placeholder="Type your full name"/></label></section>}

    {error && <p className="notice notice-error" role="alert">{error}</p>}
    <button className="button button-dark registration-submit" disabled={submitting}>{submitting ? <LoaderCircle size={17} className="spin"/> : null}{submitting ? "Submitting registration…" : <>Complete registration <ArrowRight size={16}/></>}</button>
    <p className="registration-privacy">Your details are used to manage this event registration and check-in.</p>
  </form>;
}
