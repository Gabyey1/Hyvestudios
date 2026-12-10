import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { CalendarDays, MapPin, QrCode } from "lucide-react";
import { db } from "@/lib/db";
import type { AnswerSnapshot, WaiverResponseSnapshot } from "@/types/registrant";

export const dynamic = "force-dynamic";

function shown(value: string | null | undefined) { return value?.trim() || "Not provided"; }
function dateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-SG", { dateStyle: "long", timeStyle: "short" }).format(date);
}
function dateOnly(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-SG", { dateStyle: "long", timeZone: "UTC" }).format(date);
}
function answerDisplay(answer: AnswerSnapshot["answer"]) {
  if (Array.isArray(answer)) return answer.length ? answer.join(", ") : "Not provided";
  if (typeof answer === "object" && answer) return answer.name;
  return answer || "Not provided";
}

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = db.prepare(`SELECT r.*,e.name AS event_name,e.date AS event_date,e.venue AS event_venue,e.bib_enabled AS bib_enabled
    FROM registrants r JOIN events e ON e.id=r.event_id WHERE r.invitation_token=? AND r.deleted_at IS NULL`).get(token) as {
      id: string; reference: string; full_name: string; email: string; phone: string; date_of_birth: string; gender: string; address: string;
      registered_at: string; status: string; attendance: string; bib_number: string; bib_enabled: number; event_name: string; event_date: string; event_venue: string;
      answers: string; waiver_accepted: number; waiver_version: string; waiver_accepted_at: string | null; signature: string; waiver_responses: string;
    } | undefined;
  if (!row) notFound();

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? `${protocol}://${host}`).replace(/\/$/, "");
  const qr = await QRCode.toDataURL(`${appUrl}/ticket/${encodeURIComponent(token)}`, { width: 400, margin: 2, errorCorrectionLevel: "H" });
  const answers = JSON.parse(row.answers || "[]") as AnswerSnapshot[];
  const waivers = JSON.parse(row.waiver_responses || "[]") as WaiverResponseSnapshot[];

  return <main className="ticket-page"><div className="ticket-brand">HYVESTUDIOS <span>EVENT REGISTRATION CONFIRMATION</span></div>
    <section className="ticket-qr-card"><div className="ticket-top"><span className="eyebrow">REGISTRATION CONFIRMED</span><h1>{row.event_name}</h1><p><CalendarDays size={14}/>{dateOnly(row.event_date)}<span>·</span><MapPin size={14}/>{row.event_venue}</p></div>
      <div className="ticket-qr-wrap"><img className="ticket-qr-image" src={qr} alt={`Check-in QR code for ${row.reference}`}/><div className="ticket-instruction"><QrCode size={20}/><p><strong>Save your QR code</strong><span>Screenshot this QR and present it at the registration booth on event day to check in.</span></p></div></div>
      <section className="ticket-details"><span className="eyebrow">PARTICIPANT INFORMATION</span><h2>Your details</h2><div className="ticket-info-grid">
        <Info label="Full name" value={row.full_name}/><Info label="Email address" value={row.email}/><Info label="Contact number" value={row.phone}/>
        <Info label="Date of birth" value={row.date_of_birth ? dateOnly(row.date_of_birth) : "Not provided"}/><Info label="Gender" value={shown(row.gender)}/><Info label="Address" value={shown(row.address)}/>
      </div></section>
      <section className="ticket-details"><span className="eyebrow">EVENT REGISTRATION</span><h2>Registration details</h2><div className="ticket-info-grid">
        <Info label="Reference number" value={row.reference} mono/>{row.bib_enabled === 1 && <Info label="Bib number" value={row.bib_number || "Not assigned yet"}/>}<Info label="Registered at" value={dateTime(row.registered_at)}/>
        <Info label="Registration status" value={row.status}/><Info label="Attendance status" value={row.attendance}/><Info label="Invitation link" value={`${appUrl}/ticket/${token}`}/>
      </div></section>
      {answers.length > 0 && <section className="ticket-details"><span className="eyebrow">FORM RESPONSES</span><h2>Your submitted answers</h2><div className="ticket-answers">{answers.map((item, index) => <article key={item.questionId}><span>QUESTION {String(index + 1).padStart(2, "0")}</span><strong>{item.question}</strong>{typeof item.answer === "object" && item.answer && !Array.isArray(item.answer) ? <a href={`/api/tickets/${encodeURIComponent(token)}/files/${encodeURIComponent(item.answer.url)}`} target="_blank" rel="noreferrer" download>{item.answer.name} · View or download</a> : <p>{answerDisplay(item.answer)}</p>}</article>)}</div></section>}
      <section className="ticket-details"><span className="eyebrow">WAIVER RECORD</span><h2>Agreements</h2>{waivers.length ? <div className="ticket-answers">{waivers.map((waiver) => <article key={waiver.waiverId}><span>{waiver.version} · {waiver.accepted ? "Accepted" : "Not accepted"}</span><strong>{waiver.title}</strong><p className="ticket-waiver-text">{waiver.text}</p><small>{waiver.acceptedAt ? `Accepted ${dateTime(waiver.acceptedAt)}` : "Not accepted"}</small></article>)}</div> : <div className="ticket-info-grid"><Info label="Waiver status" value={row.waiver_accepted ? "Accepted" : "Not required"}/><Info label="Accepted version" value={row.waiver_version || "Not recorded"}/><Info label="Accepted at" value={row.waiver_accepted_at ? dateTime(row.waiver_accepted_at) : "Not recorded"}/></div>}{row.signature && <div className="ticket-signature"><span>Electronic signature</span><strong>{row.signature}</strong></div>}</section>
    </section><p className="ticket-foot">Issued by Hyvestudios · Keep your QR available for event day check-in.</p>
  </main>;
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return <div className="ticket-info"><span>{label}</span><strong className={mono ? "mono" : ""}>{value || "Not provided"}</strong></div>;
}
