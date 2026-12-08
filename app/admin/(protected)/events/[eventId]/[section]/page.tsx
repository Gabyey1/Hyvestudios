import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventTabs } from "@/components/EventTabs";
import { QuestionBuilder } from "@/components/QuestionBuilder";
import { db } from "@/lib/db";

const labels: Record<string, string> = { "form-builder": "Form Builder", analytics: "Analytics", waiver: "Waiver", settings: "Settings" };
export default async function EventSectionPage({ params }: { params: Promise<{ eventId: string; section: string }> }) {
  const { eventId, section } = await params;
  const event = db.prepare("SELECT * FROM events WHERE id=? AND active=1").get(eventId) as { id: string; name: string; date: string; venue: string; questions: string; waiver_version: string } | undefined;
  if (!event || !labels[section]) notFound();
  const questions = JSON.parse(event.questions) as { questionId: string; question: string; type: string; options?: string[]; required?: boolean }[];
  return <><Link href={`/admin/events/${eventId}`} className="back-link"><ArrowLeft size={15}/> {event.name}</Link><div className="section-page-heading"><span className="eyebrow">EVENT WORKSPACE · {event.name.toUpperCase()}</span><h1>{labels[section]}</h1></div><EventTabs eventId={eventId}/>{section === "form-builder" ? <QuestionBuilder eventId={eventId} initialQuestions={questions}/> : section === "waiver" ? <section className="profile-card"><span className="eyebrow">WAIVER VERSION</span><h2>{event.waiver_version}</h2><p>Version attached to new manual registrations and displayed on each registrant’s profile. Historical acceptance timestamps remain on the registration.</p></section> : section === "analytics" ? <section className="profile-card"><span className="eyebrow">REGISTRATION SUMMARY</span><h2>Event registrations</h2><p>{(db.prepare("SELECT COUNT(*) AS total FROM registrants WHERE event_id=? AND deleted_at IS NULL").get(eventId) as { total: number }).total} active participant records.</p></section> : <section className="profile-card"><span className="eyebrow">EVENT SETTINGS</span><h2>{event.name}</h2><p>{new Intl.DateTimeFormat("en-SG", { dateStyle: "long" }).format(new Date(event.date))} · {event.venue}</p></section>}</>;
}
