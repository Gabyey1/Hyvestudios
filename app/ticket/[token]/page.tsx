import { notFound } from "next/navigation";
import { db } from "@/lib/db";

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = db.prepare("SELECT r.reference,r.full_name,r.status,r.registered_at,e.name AS event_name,e.date,e.venue FROM registrants r JOIN events e ON e.id=r.event_id WHERE r.invitation_token=? AND r.deleted_at IS NULL").get(token) as { reference: string; full_name: string; status: string; registered_at: string; event_name: string; date: string; venue: string } | undefined;
  if (!row) notFound();
  return <main className="ticket-page"><div className="ticket-brand">HYVESTUDIOS <span>EVENT TICKET</span></div><article className="ticket-card"><div className="ticket-top"><span className="eyebrow">REGISTRATION CONFIRMATION</span><h1>{row.event_name}</h1><p>{new Intl.DateTimeFormat("en-SG", { dateStyle: "long" }).format(new Date(row.date))} · {row.venue}</p></div><div className="ticket-person"><span>PARTICIPANT</span><strong>{row.full_name}</strong><small>Registration reference</small><b>{row.reference}</b></div><div className="ticket-status"><span className={`status-pill status-${row.status.toLowerCase()}`}><i/>{row.status}</span><p>Keep this page available for event check-in.</p></div></article><p className="ticket-foot">Issued by Hyvestudios · Keep your reference number private.</p></main>;
}
