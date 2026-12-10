import { QrCheckIn } from "@/components/QrCheckIn";
import { getEvents } from "@/lib/db";

export default function CheckInPage() {
  const events = getEvents();
  return <><div className="page-heading"><div><span className="eyebrow">EVENT DAY</span><h1>Check-in</h1><p>Scan a participant QR, review their details, assign a bib if enabled, and mark attendance.</p></div><QrCheckIn events={events} buttonLabel="Scan QR / find registrant"/></div><section className="profile-card checkin-help-card"><span className="eyebrow">QUICK GUIDE</span><h2>Review before marking attended</h2><p>QR codes and registration references find a participant across events. If you search by bib number, choose its event first because bib numbers can repeat between events.</p></section></>;
}
