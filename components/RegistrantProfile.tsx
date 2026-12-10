"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Copy, Download, ExternalLink, FileText, LoaderCircle, Mail, QrCode, Save, ShieldCheck, Trash2, UserRound } from "lucide-react";
import type { AnswerSnapshot, Registrant } from "@/types/registrant";

const emptyForm = { fullName: "", email: "", phone: "", bibNumber: "", dateOfBirth: "", gender: "", address: "", status: "Pending", attendance: "Not attended" };
function formatted(value?: string | null) { if (!value) return "Not recorded"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-SG", { dateStyle: "medium", timeStyle: "short" }).format(date); }
function answerText(value: AnswerSnapshot["answer"]) { if (Array.isArray(value)) return value.join(", "); if (typeof value === "object" && value) return value.name; return value; }

export function RegistrantProfile({ id }: { id: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<Registrant | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [answers, setAnswers] = useState<AnswerSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [note, setNote] = useState("");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not load registrant.");
      const item = data.registrant as Registrant; setRecord(item); setAnswers(item.answers);
      setForm({ fullName: item.fullName, email: item.email, phone: item.phone, bibNumber: item.bibNumber, dateOfBirth: item.dateOfBirth, gender: item.gender, address: item.address, status: item.status, attendance: item.attendance });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load registrant."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); /* load once for this record */ }, [id]);

  async function save() {
    setSaving(true); setSuccess(""); setError("");
    try {
      const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, bibNumber: record?.bibEnabled ? form.bibNumber : undefined, answers }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not save changes.");
      setRecord(data.registrant); setSuccess("Registrant details saved. An audit entry was recorded.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save changes."); }
    finally { setSaving(false); }
  }
  async function addNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAction("note"); setError("");
    try { const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not add note."); setNote(""); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add note."); }
    finally { setAction(""); }
  }
  async function resendEmail() {
    setAction("email"); setError(""); setSuccess("");
    try { const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}/email`, { method: "POST" }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not resend email."); setSuccess("Confirmation email sent."); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not resend email."); }
    finally { setAction(""); }
  }
  async function showQr() {
    setAction("qr"); setError("");
    try { const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}/qr`, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not create QR code."); setQr(data.dataUrl); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create QR code."); }
    finally { setAction(""); }
  }
  async function copyLink() {
    if (!record) return;
    await navigator.clipboard.writeText(`${window.location.origin}/ticket/${record.invitationToken}`);
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  }
  async function deleteRecord() {
    if (!window.confirm(`Permanently delete ${record?.fullName ?? "this registration"} and their submitted answers? The audit entry will remain.`)) return;
    setAction("delete");
    try { const response = await fetch(`/api/admin/registrants/${encodeURIComponent(id)}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not delete registrant."); router.replace("/admin/registrants"); router.refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete registrant."); setAction(""); }
  }
  function updateAnswer(index: number, value: AnswerSnapshot["answer"]) { setAnswers((current) => current.map((answer, itemIndex) => itemIndex === index ? { ...answer, answer: value } : answer)); }

  const invitationUrl = useMemo(() => record && typeof window !== "undefined" ? `${window.location.origin}/ticket/${record.invitationToken}` : "", [record]);
  if (loading) return <div className="loading-state"><LoaderCircle className="spin" size={20}/> Loading registrant profile…</div>;
  if (!record) return <div className="profile-error"><p>{error || "Registrant not found."}</p><Link className="button button-quiet" href="/admin/registrants"><ArrowLeft size={16}/> Back to registrants</Link></div>;
  return <>
    <div className="profile-top"><div><Link className="back-link" href={record.eventId ? `/admin/events/${record.eventId}/registrants` : "/admin/registrants"}><ArrowLeft size={15}/> Back to {record.eventName}</Link><div className="profile-title"><div className="profile-avatar"><UserRound size={23}/></div><div><span className="eyebrow">REGISTRATION PROFILE</span><h1>{record.fullName}</h1><div className="profile-ref"><span>{record.reference}</span><span>·</span><span>{record.eventName}</span></div></div></div></div><div className="profile-actions"><button className="button button-outline" onClick={copyLink}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Copied" : "Copy ticket link"}</button><button className="button button-outline" onClick={() => void resendEmail()} disabled={action === "email"}>{action === "email" ? <LoaderCircle size={16} className="spin"/> : <Mail size={16}/>} Resend email</button><button className="button button-dark" onClick={() => void save()} disabled={saving}>{saving ? <LoaderCircle size={16} className="spin"/> : <Save size={16}/>} Save changes</button></div></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{success && <div className="notice notice-success" role="status">{success}</div>}
    <div className="profile-layout"><div className="profile-main">
      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">PARTICIPANT</span><h2>Personal information</h2></div><span className="subtle-id">{record.reference}</span></div><div className="profile-form-grid">
        <label>Full name<input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })}/></label><label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })}/></label><label>Contact number<input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })}/></label><label>Date of birth<input type="date" value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}/></label><label>Gender<input value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })} placeholder="Not collected"/></label><label className="span-two">Address<input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="Not collected"/></label>
      </div></section>

      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">EVENT</span><h2>Registration details</h2></div><Link className="small-link" href={`/admin/events/${record.eventId}`}>Open event <ArrowUpRight size={14}/></Link></div><div className="info-grid"><Info label="Event name" value={record.eventName}/><Info label="Event date" value={record.eventDate || "Not set"}/><Info label="Venue" value={record.venue || "Not set"}/><Info label="Reference number" value={record.reference} mono/><Info label="Registration date" value={formatted(record.registeredAt)}/><Info label="Invitation link" value={invitationUrl} link={invitationUrl}/></div><div className="profile-form-grid status-controls">{record.bibEnabled && <label>Bib number<input maxLength={40} value={form.bibNumber} onChange={(event) => setForm({ ...form, bibNumber: event.target.value })} placeholder="Optional"/></label>}<label>Registration status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Confirmed</option><option>Pending</option><option>Cancelled</option></select></label><label>Attendance status<select value={form.attendance} onChange={(event) => setForm({ ...form, attendance: event.target.value })}><option>Not attended</option><option>Attended</option></select></label><div className="status-caption"><span className={`status-pill status-${form.status.toLowerCase()}`}><i/>{form.status}</span><span className={`attendance-pill ${form.attendance === "Attended" ? "is-attended" : ""}`}><i/>{form.attendance}</span></div></div></section>

      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">FORM RESPONSES</span><h2>Submitted answers</h2><p>Question text and type are saved with each registration.</p></div><span className="response-count">{answers.length} {answers.length === 1 ? "answer" : "answers"}</span></div>{answers.length ? <div className="answer-list">{answers.map((answer, index) => <div className="answer-item" key={answer.questionId}><div className="answer-question"><span>QUESTION {String(index + 1).padStart(2,"0")}</span><strong>{answer.question}</strong><small>{answer.type.replaceAll("_", " ")}</small></div><div className="answer-field"><AnswerEditor answer={answer} registrantId={record.id} onChange={(value) => updateAnswer(index, value)}/></div></div>)}</div> : <p className="empty-note">No custom questions were submitted for this event.</p>}</section>

      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">WAIVER</span><h2>Agreements and signature</h2></div><ShieldCheck size={20} className="card-icon"/></div>{record.waiverResponses.length ? <div className="ticket-answers">{record.waiverResponses.map((waiver) => <article key={waiver.waiverId}><span>{waiver.version} · {waiver.accepted ? "Accepted" : "Not accepted"}</span><strong>{waiver.title}</strong><p className="ticket-waiver-text">{waiver.text}</p><small>{waiver.acceptedAt ? formatted(waiver.acceptedAt) : "Not accepted"}</small></article>)}</div> : <div className="info-grid"><Info label="Waiver agreement" value={record.waiverAccepted ? "Accepted" : "Not recorded"}/><Info label="Accepted version" value={record.waiverVersion || "Not recorded"}/><Info label="Accepted at" value={formatted(record.waiverAcceptedAt)}/></div>}<div className="info-grid"><Info label="Electronic signature" value={record.signature || "Not collected"}/></div></section>

      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">ADMIN ONLY</span><h2>Internal notes</h2><p>Notes are private to this workspace.</p></div><FileText size={19} className="card-icon"/></div><form className="note-form" onSubmit={addNote}><textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} placeholder="Add a note about this registration…" required/><button className="button button-dark" disabled={action === "note"}>{action === "note" ? "Adding…" : "Add note"}</button></form><div className="note-list">{record.notes.length ? record.notes.map((item) => <article className="note-item" key={item.id}><p>{item.note}</p><small>{item.adminEmail} · {formatted(item.createdAt)}</small></article>) : <p className="empty-note">No internal notes yet.</p>}</div></section>

      <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">AUDIT TRAIL</span><h2>Admin activity</h2></div></div>{record.history.length ? <div className="activity-list">{record.history.map((item) => <article key={item.id}><span className="activity-dot"/><div><strong>{item.action}</strong><p>{item.fields.length ? item.fields.join(", ") : "Registration record"}</p><small>{item.adminEmail} · {formatted(item.createdAt)}</small></div></article>)}</div> : <p className="empty-note">No admin changes recorded yet.</p>}</section>
    </div><aside className="profile-aside"><section className="qr-card"><span className="eyebrow">ENTRY PASS</span><h2>Registration QR</h2><p>Scan this code to open the participant ticket.</p>{qr ? <img className="qr-image" src={qr} alt={`QR code for ${record.reference}`}/> : <div className="qr-placeholder"><QrCode size={42}/><span>QR code not loaded</span></div>}<button className="button button-outline full-button" onClick={() => void showQr()} disabled={action === "qr"}>{action === "qr" ? <LoaderCircle size={16} className="spin"/> : <QrCode size={16}/>} {qr ? "Refresh QR" : "View QR"}</button>{qr && <a className="button button-dark full-button" href={qr} download={`${record.reference}-qr.png`}><Download size={16}/> Download QR</a>}<a href={invitationUrl} target="_blank" rel="noreferrer" className="ticket-link">Open participant ticket <ExternalLink size={14}/></a></section><section className="side-info-card"><h3>Record information</h3><Info label="Created" value={formatted(record.registeredAt)}/><Info label="Waiver" value={record.waiverAccepted ? "Accepted" : "Pending"}/><Info label="Attendance" value={record.attendance}/></section><section className="delete-card"><h3>Delete registration</h3><p>Remove it from active registrant lists. The audit entry will remain.</p><button className="button button-danger full-button" onClick={() => void deleteRecord()} disabled={action === "delete"}>{action === "delete" ? <LoaderCircle size={16} className="spin"/> : <Trash2 size={16}/>} Delete registrant</button></section></aside></div>
  </>;
}

function Info({ label, value, mono, link }: { label: string; value: string; mono?: boolean; link?: string }) { return <div className="info-item"><span>{label}</span>{link ? <a href={link} target="_blank" rel="noreferrer" className="info-link">{value} <ExternalLink size={12}/></a> : <strong className={mono ? "mono" : ""}>{value || "—"}</strong>}</div>; }

function AnswerEditor({ answer, registrantId, onChange }: { answer: AnswerSnapshot; registrantId: string; onChange: (value: AnswerSnapshot["answer"]) => void }) {
  const options = answer.options ?? [];
  if (answer.type === "checkboxes") {
    const selected = Array.isArray(answer.answer) ? answer.answer : typeof answer.answer === "string" && answer.answer ? [answer.answer] : [];
    return <div className="answer-options">{options.map((option) => <label key={option}><input type="checkbox" checked={selected.includes(option)} onChange={(event) => onChange(event.target.checked ? [...selected, option] : selected.filter((item) => item !== option))}/>{option}</label>)}</div>;
  }
  if (answer.type === "multiple_choice" || answer.type === "radio" || answer.type === "yes_no") {
    const choices = answer.type === "yes_no" ? ["Yes", "No"] : options;
    return <div className="answer-options">{choices.map((option) => <label key={option}><input type="radio" name={answer.questionId} checked={answer.answer === option} onChange={() => onChange(option)}/>{option}</label>)}</div>;
  }
  if (answer.type === "dropdown") return <select value={typeof answer.answer === "string" ? answer.answer : ""} onChange={(event) => onChange(event.target.value)}><option value="">Select an answer</option>{options.map((option) => <option key={option}>{option}</option>)}</select>;
  if (answer.type === "file") {
    if (typeof answer.answer === "object" && !Array.isArray(answer.answer) && answer.answer) return <a className="file-answer" href={`/api/admin/registrants/${encodeURIComponent(registrantId)}/files/${encodeURIComponent(answer.answer.url)}`} target="_blank" rel="noreferrer" download><FileText size={16}/>{answer.answer.name}<Download size={14}/></a>;
    return <input value={typeof answer.answer === "string" ? answer.answer : ""} onChange={(event) => onChange(event.target.value)} placeholder="File URL or uploaded file reference"/>;
  }
  const value = typeof answer.answer === "string" ? answer.answer : Array.isArray(answer.answer) ? answer.answer.join(", ") : answer.answer.name;
  if (answer.type === "long_text" || answer.type === "paragraph") return <textarea rows={3} value={value} onChange={(event) => onChange(event.target.value)}/>;
  return <input type={answer.type === "date" ? "date" : answer.type === "email" ? "email" : answer.type === "number" ? "number" : "text"} value={value} onChange={(event) => onChange(event.target.value)}/>;
}
