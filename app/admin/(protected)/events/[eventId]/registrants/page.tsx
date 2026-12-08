import { notFound } from "next/navigation";
import { EventTabs } from "@/components/EventTabs";
import { RegistrantsTable } from "@/components/RegistrantsTable";
import { db } from "@/lib/db";
export default async function EventRegistrantsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = db.prepare("SELECT name FROM events WHERE id=? AND active=1").get(eventId) as { name: string } | undefined;
  if (!event) notFound();
  return <><EventTabs eventId={eventId}/><RegistrantsTable eventId={eventId} eventName={event.name}/></>;
}
