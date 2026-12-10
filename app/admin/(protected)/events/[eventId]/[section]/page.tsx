import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventTabs } from "@/components/EventTabs";
import { QuestionBuilder } from "@/components/QuestionBuilder";
import { EventSettingsForm } from "@/components/EventSettingsForm";
import { WaiverManager } from "@/components/WaiverManager";
import { db } from "@/lib/db";

const labels: Record<string, string> = { "form-builder": "Form Builder", analytics: "Analytics", waiver: "Waiver", settings: "Settings" };
export default async function EventSectionPage({ params }: { params: Promise<{ eventId: string; section: string }> }) {
  const { eventId, section } = await params;
  const event = db.prepare("SELECT * FROM events WHERE id=? AND active=1").get(eventId) as { id: string; name: string; date: string; venue: string; questions: string; waiver_version: string; bib_enabled: number } | undefined;
  if (!event || !labels[section]) notFound();
  const questions = JSON.parse(event.questions) as { questionId: string; question: string; type: string; options?: string[]; required?: boolean }[];
  const waivers = db.prepare("SELECT id,title,text,version FROM event_waivers WHERE event_id=? ORDER BY position,id").all(eventId) as { id: string; title: string; text: string; version: string }[];
  const analytics = db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN status='Confirmed' THEN 1 ELSE 0 END) AS confirmed,
      SUM(CASE WHEN status='Pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END) AS cancelled,
      SUM(CASE WHEN attendance='Attended' THEN 1 ELSE 0 END) AS attended,
      SUM(CASE WHEN attendance='Not attended' THEN 1 ELSE 0 END) AS notAttended
    FROM registrants WHERE event_id=? AND deleted_at IS NULL`).get(eventId) as { total: number; confirmed: number; pending: number; cancelled: number; attended: number; notAttended: number };
  return <><Link href={`/admin/events/${eventId}`} className="back-link"><ArrowLeft size={15}/> {event.name}</Link><div className="section-page-heading"><span className="eyebrow">EVENT WORKSPACE · {event.name.toUpperCase()}</span><h1>{labels[section]}</h1></div><EventTabs eventId={eventId}/>{section === "form-builder" ? <QuestionBuilder eventId={eventId} initialQuestions={questions}/> : section === "waiver" ? <WaiverManager eventId={eventId} initialWaivers={waivers}/> : section === "analytics" ? <section className="profile-card"><div className="card-heading"><div><span className="eyebrow">REGISTRATION SUMMARY</span><h2>Event registrations</h2><p>Counts exclude registrations removed from active lists.</p></div></div><div className="event-stat-row"><div><span>Total registrations</span><strong>{analytics.total}</strong></div><div><span>Confirmed</span><strong>{analytics.confirmed}</strong></div><div><span>Pending</span><strong>{analytics.pending}</strong></div><div><span>Cancelled</span><strong>{analytics.cancelled}</strong></div><div><span>Attended</span><strong>{analytics.attended}</strong></div><div><span>Not attended</span><strong>{analytics.notAttended}</strong></div></div>{analytics.total === 0 && <p className="empty-note">No registrations for this event yet.</p>}</section> : <EventSettingsForm eventId={eventId} initial={{ name: event.name, date: event.date, venue: event.venue, bibEnabled: event.bib_enabled === 1 }}/>}</>;
}
