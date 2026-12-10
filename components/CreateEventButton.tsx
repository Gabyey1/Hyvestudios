"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

export function CreateEventButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.get("name"), date: form.get("date"), venue: form.get("venue"), bibEnabled: form.get("bibEnabled") === "on" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create the event.");
      setOpen(false);
      router.push(`/admin/events/${data.event.id}`);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the event.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <button className="button button-dark" onClick={() => { setError(""); setOpen(true); }}><Plus size={16}/> Create event</button>
    {open && <div className="modal-backdrop" onClick={() => setOpen(false)}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-event-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading"><div><span className="eyebrow">EVENT WORKSPACE</span><h2 id="create-event-title">Create event</h2></div><button type="button" className="close-button" aria-label="Close" onClick={() => setOpen(false)}>×</button></div>
        <p className="modal-intro">Set the event details. You can add registration questions and update the waiver from its workspace.</p>
        <form className="modal-form" onSubmit={createEvent}>
          <label>Event name<input name="name" required maxLength={200} autoFocus placeholder="e.g. Community Fun Run"/></label>
          <label>Date<input name="date" type="date" required/></label>
          <label>Venue<input name="venue" required maxLength={300} placeholder="Event location"/></label>
          <label className="event-bib-toggle"><input type="checkbox" name="bibEnabled"/><span><strong>Enable bib numbers</strong><small>Admins can assign one unique bib number to each participant in this event.</small></span></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setOpen(false)}>Cancel</button><button className="button button-dark" disabled={saving}>{saving ? "Creating…" : "Create event"}</button></div>
        </form>
      </section>
    </div>}
  </>;
}
