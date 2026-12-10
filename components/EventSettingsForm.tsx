"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Save } from "lucide-react";

export function EventSettingsForm({ eventId, initial }: { eventId: string; initial: { name: string; date: string; venue: string; bibEnabled: boolean } }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save event settings.");
      setForm({ name: data.event.name, date: data.event.date, venue: data.event.venue, bibEnabled: Boolean(data.event.bibEnabled) });
      setMessage("Event settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save event settings.");
    } finally { setSaving(false); }
  }

  return <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">EVENT SETTINGS</span><h2>Event details</h2><p>Changes apply to this event and its future registrations.</p></div></div>
    <form className="profile-form-grid event-settings-form" onSubmit={save}>
      <label>Event name<input required maxLength={200} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></label>
      <label>Date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })}/></label>
      <label className="span-two">Venue<input required maxLength={300} value={form.venue} onChange={(event) => setForm({ ...form, venue: event.target.value })}/></label>
      <label className="span-two bib-toggle"><input type="checkbox" checked={form.bibEnabled} onChange={(event) => setForm({ ...form, bibEnabled: event.target.checked })}/><span><strong>Enable bib numbers</strong><small>Show a bib field for this event. Bib numbers must be unique within the event.</small></span></label>
      {error && <p className="form-error span-two" role="alert">{error}</p>}{message && <p className="notice notice-success span-two" role="status">{message}</p>}
      <div className="span-two"><button className="button button-dark" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin"/> : <Save size={16}/>} Save event details</button></div>
    </form>
  </section>;
}
