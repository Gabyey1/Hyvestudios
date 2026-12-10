"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Plus, Search, UserRound } from "lucide-react";
import type { Registrant } from "@/types/registrant";
import { QrCheckIn } from "@/components/QrCheckIn";

type EventRow = { id: string; name: string; date: string; venue: string; bibEnabled: boolean };
type Props = { eventId?: string; eventName?: string; eventBibEnabled?: boolean };
const pageLimit = 12;
function dateLabel(value: string) { return new Intl.DateTimeFormat("en-SG", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value)); }
function initials(value: string) { return value.split(/\s+/).slice(0,2).map((part) => part[0] ?? "").join("").toUpperCase(); }

export function RegistrantsTable({ eventId, eventName, eventBibEnabled }: Props) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [attendance, setAttendance] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(eventId ?? "");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Registrant[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [addEventChoice, setAddEventChoice] = useState(eventId ?? "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => { const timeout = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 250); return () => window.clearTimeout(timeout); }, [searchInput]);
  useEffect(() => { setSelectedEvent(eventId ?? ""); }, [eventId]);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: String(pageLimit), sort });
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    if (attendance) params.set("attendance", attendance);
    if (selectedEvent) params.set("eventId", selectedEvent);
    setLoading(true); setError("");
    fetch(`/api/admin/registrants?${params}`, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load registrants.");
      setRows(data.registrants); setEvents(data.events); setTotal(data.total);
    }).catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load registrants."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, status, attendance, selectedEvent, sort, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageLimit));
  const title = eventName ? `${eventName} registrants` : "Registrants";
  async function addRegistrant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = { eventId: eventId || addEventChoice || String(form.get("eventId") ?? ""), fullName: form.get("fullName"), email: form.get("email"), phone: form.get("phone"), bibNumber: form.get("bibNumber"), dateOfBirth: form.get("dateOfBirth"), gender: form.get("gender"), address: form.get("address") };
    try {
      const response = await fetch("/api/admin/registrants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not add registrant.");
      setShowAdd(false); router.push(`/admin/registrants/${data.registrant.id}`); router.refresh();
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : "Could not add registrant."); }
    finally { setSaving(false); }
  }

  const statusClass = useMemo(() => (value: string) => value.toLowerCase(), []);
  return <>
    <div className="page-heading"><div><span className="eyebrow">PARTICIPANT RECORDS</span><h1>{title}</h1><p>Search, filter, and open a participant’s complete registration record.</p></div><div className="page-heading-actions">{eventId && <QrCheckIn eventId={eventId}/>}<button className="button button-dark" onClick={() => { setNotice(""); setAddEventChoice(eventId ?? selectedEvent); setShowAdd(true); }}><Plus size={17}/> Add registrant</button></div></div>
    {eventName && <div className="event-context"><span className="event-context-dot"/><span>Showing people registered for <strong>{eventName}</strong></span><button onClick={() => router.push("/admin/events")}>View all events</button></div>}
    <section className="table-card">
      <div className="table-tools"><label className="search-box"><Search size={17}/><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search name, email, or reference" aria-label="Search registrants"/><kbd>⌘ K</kbd></label>
        {!eventId && <label className="filter-select"><span>Event</span><select value={selectedEvent} onChange={(event) => { setSelectedEvent(event.target.value); setPage(1); }}><option value="">All events</option>{events.map((event) => <option value={event.id} key={event.id}>{event.name}</option>)}</select><ChevronDown size={14}/></label>}
        <label className="filter-select"><span>Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option><option>Confirmed</option><option>Pending</option><option>Cancelled</option></select><ChevronDown size={14}/></label>
        <label className="filter-select"><span>Attendance</span><select value={attendance} onChange={(event) => { setAttendance(event.target.value); setPage(1); }}><option value="">All attendance</option><option value="Attended">Attended</option><option value="Not attended">Not attended</option></select><ChevronDown size={14}/></label>
        <button className="sort-button" onClick={() => { setSort(sort === "newest" ? "oldest" : "newest"); setPage(1); }}>{sort === "newest" ? <ArrowDown size={15}/> : <ArrowUp size={15}/>} Date</button>
      </div>
      <div className="table-summary"><div><strong>{total.toLocaleString()}</strong><span>registrations</span></div><span>Registration history across your events</span></div>
      {error ? <div className="table-message error-message">{error}</div> : <div className="table-scroll"><table className="registrant-table"><thead><tr><th>Participant</th><th>Contact</th><th>Event</th><th>Registered</th><th>Status</th><th>Attendance</th><th className="actions-heading">Action</th></tr></thead><tbody>
        {loading && rows.length === 0 ? <tr><td colSpan={7} className="table-message">Loading registrations…</td></tr> : rows.length === 0 ? <tr><td colSpan={7} className="table-message">No registrants match these filters.</td></tr> : rows.map((row) => <tr key={row.id} onClick={() => router.push(`/admin/registrants/${row.id}`)} className="clickable-row"><td><div className="participant-cell"><span className="person-avatar">{initials(row.fullName) || <UserRound size={16}/>}</span><span><strong>{row.fullName}</strong><small className="reference">{row.reference}{row.bibEnabled && row.bibNumber ? ` · Bib ${row.bibNumber}` : ""}</small></span></div></td><td className="contact-cell">{row.email}<small>{row.phone}</small></td><td><span className="event-name">{row.eventName}</span><small className="event-date">{events.find((event) => event.id === row.eventId)?.date ? dateLabel(events.find((event) => event.id === row.eventId)!.date) : "Event"}</small></td><td className="date-cell">{dateLabel(row.registeredAt)}<small>{new Date(row.registeredAt).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}</small></td><td><span className={`status-pill status-${statusClass(row.status)}`}><i/>{row.status}</span></td><td><span className={`attendance-pill ${row.attendance === "Attended" ? "is-attended" : ""}`}><i/>{row.attendance}</span></td><td><button className="row-action" onClick={(event) => { event.stopPropagation(); router.push(`/admin/registrants/${row.id}`); }}>View record <ArrowRight size={14}/></button></td></tr>)}
      </tbody></table></div>}
      <div className="table-footer"><span>Showing {total ? (page - 1) * pageLimit + 1 : 0}–{Math.min(page * pageLimit, total)} of {total}</span><div><button className="page-button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ArrowLeft size={15}/> Previous</button><span className="page-number">{page} / {totalPages}</span><button className="page-button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next <ArrowRight size={15}/></button></div></div>
    </section>
    {showAdd && <div className="modal-backdrop" onClick={() => setShowAdd(false)}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="add-title" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">NEW PARTICIPANT</span><h2 id="add-title">Add registrant</h2></div><button className="close-button" onClick={() => setShowAdd(false)}>×</button></div><p className="modal-intro">Create a registration record. The participant’s waiver will remain unaccepted until recorded.</p><form className="modal-form" onSubmit={addRegistrant}>{!eventId && <label>Event<select name="eventId" required value={addEventChoice} onChange={(event) => setAddEventChoice(event.target.value)}><option value="" disabled>Select an event</option>{events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}</select></label>}<label>Full name<input name="fullName" required maxLength={200}/></label><label>Email address<input name="email" type="email" required maxLength={254}/></label><label>Contact number<input name="phone" type="tel" required maxLength={60}/></label>{(eventBibEnabled || events.find((event) => event.id === (eventId ?? addEventChoice))?.bibEnabled) && <label>Bib number<input name="bibNumber" maxLength={40} placeholder="Optional"/></label>}<div className="form-two"><label>Date of birth<input name="dateOfBirth" type="date"/></label><label>Gender<input name="gender" maxLength={80} placeholder="Optional"/></label></div><label>Address<textarea name="address" rows={2} maxLength={500} placeholder="Optional"/></label>{notice && <p className="form-error" role="alert">{notice}</p>}<div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setShowAdd(false)}>Cancel</button><button className="button button-dark" disabled={saving}>{saving ? "Saving…" : "Create registration"}</button></div></form></section></div>}
  </>;
}
