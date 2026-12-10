"use client";

import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";

type Waiver = { id: string; title: string; version: string; text: string };

export function WaiverManager({ eventId, initialWaivers }: { eventId: string; initialWaivers: Waiver[] }) {
  const [waivers, setWaivers] = useState(initialWaivers);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function update(index: number, fields: Partial<Waiver>) {
    setWaivers((current) => current.map((waiver, item) => item === index ? { ...waiver, ...fields } : waiver));
  }

  async function save() {
    setSaving(true); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}/waivers`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ waivers }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save waivers.");
      setWaivers(data.waivers);
      setNotice("Waivers saved. New registrations will record each acceptance; existing registrations keep their submitted waiver snapshots.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save waivers.");
    } finally { setSaving(false); }
  }

  return <section className="profile-card question-builder"><div className="card-heading"><div><span className="eyebrow">EVENT WAIVERS</span><h2>Participant agreements</h2><p>Each waiver appears with its own required checkbox during event registration.</p></div><button className="button button-dark" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : <><Save size={15}/> Save waivers</>}</button></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    {waivers.length ? <div className="builder-list">{waivers.map((waiver, index) => <article className="builder-question" key={waiver.id}><div className="builder-question-top"><span className="builder-number">WAIVER {String(index + 1).padStart(2, "0")}</span><button className="delete-question" aria-label={`Remove ${waiver.title || "waiver"}`} onClick={() => setWaivers((current) => current.filter((_, item) => item !== index))}><Trash2 size={15}/></button></div><div className="builder-grid"><label>Waiver title<input maxLength={200} value={waiver.title} onChange={(event) => update(index, { title: event.target.value })} placeholder="Participation agreement"/></label><label>Version<input maxLength={40} value={waiver.version} onChange={(event) => update(index, { version: event.target.value })} placeholder="v1"/></label></div><label className="builder-options">Waiver text<textarea rows={5} maxLength={12000} value={waiver.text} onChange={(event) => update(index, { text: event.target.value })} placeholder="Enter the terms participants must review…"/></label></article>)}</div> : <div className="empty-note">No waivers yet. Add the agreements participants should accept during registration.</div>}
    <button className="button button-outline add-question" onClick={() => setWaivers((current) => [...current, { id: crypto.randomUUID(), title: "", version: "v1", text: "" }])}><Plus size={16}/> Add waiver</button>
  </section>;
}
