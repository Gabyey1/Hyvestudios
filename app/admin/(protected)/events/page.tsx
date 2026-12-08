import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import { getEvents } from "@/lib/db";
import { CreateEventButton } from "@/components/CreateEventButton";

function eventDate(value: string) { return new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value)); }
export default function EventsPage() {
  const events = getEvents();
  return <><div className="page-heading"><div><span className="eyebrow">YOUR PROGRAMME</span><h1>Events</h1><p>Choose an event to review its registrants and event workspace.</p></div><CreateEventButton/></div>{events.length ? <div className="events-grid">{events.map((event, index) => <article className="event-card" key={event.id}><div className={`event-accent accent-${index % 3}`}><CalendarDays size={20}/><span>{String(index + 1).padStart(2, "0")}</span></div><div className="event-card-body"><span className="eyebrow">EVENT WORKSPACE</span><h2>{event.name}</h2><div className="event-meta"><span><CalendarDays size={15}/>{eventDate(event.date)}</span><span><MapPin size={15}/>{event.venue}</span></div><Link className="event-open" href={`/admin/events/${event.id}`}>Open event <ArrowRight size={15}/></Link></div></article>)}</div> : <section className="profile-card"><span className="eyebrow">NO EVENTS YET</span><h2>Create your first event</h2><p className="small-muted">Add an event to set up its registration form, waiver, and participant list.</p></section>}</>;
}
