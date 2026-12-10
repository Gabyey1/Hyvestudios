import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import { EventRegistrationForm } from "@/components/EventRegistrationForm";
import { db } from "@/lib/db";
import type { AnswerSnapshot } from "@/types/registrant";

export const dynamic = "force-dynamic";

export default async function EventRegistrationPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = db.prepare("SELECT id,name,date,venue,questions FROM events WHERE id=? AND active=1").get(eventId) as { id: string; name: string; date: string; venue: string; questions: string } | undefined;
  if (!event) notFound();
  const questions = JSON.parse(event.questions) as Omit<AnswerSnapshot, "answer">[];
  const waivers = db.prepare("SELECT id,title,version,text FROM event_waivers WHERE event_id=? ORDER BY position,id").all(eventId) as { id: string; title: string; version: string; text: string }[];
  const date = new Intl.DateTimeFormat("en-SG", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${event.date}T00:00:00.000Z`));
  return <main className="registration-page"><header className="registration-header"><a className="registration-brand" href="/">H <span>HYVESTUDIOS</span></a><span>EVENT REGISTRATION</span></header><section className="registration-hero"><span className="eyebrow">REGISTER FOR EVENT</span><h1>{event.name}</h1><div className="registration-event-meta"><span><CalendarDays size={16}/>{date}</span><span><MapPin size={16}/>{event.venue}</span></div><p>Complete your details below. After registration, you’ll receive a ticket page with your QR code and event information.</p></section><EventRegistrationForm eventId={event.id} questions={questions} waivers={waivers}/><footer className="registration-footer">HYVESTUDIOS · EVENT OPERATIONS</footer></main>;
}
