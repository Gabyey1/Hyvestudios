import { randomUUID } from "node:crypto";
import { db, writeAudit } from "@/lib/db";

export type CheckInRegistrant = {
  id: string; eventId: string; eventName: string; fullName: string; email: string; phone: string;
  reference: string; bibNumber: string; bibEnabled: boolean; status: string; attendance: string;
};

type Row = { id: string; eventId: string; eventName: string; fullName: string; email: string; phone: string; reference: string; bibNumber: string; bibEnabled: number; status: string; attendance: string };
function toCheckInRegistrant(row: Row): CheckInRegistrant { return { ...row, bibEnabled: row.bibEnabled === 1 }; }
const selectRegistrant = `SELECT r.id,r.event_id AS eventId,e.name AS eventName,r.full_name AS fullName,r.email,r.phone,
  r.reference,r.bib_number AS bibNumber,e.bib_enabled AS bibEnabled,r.status,r.attendance
  FROM registrants r JOIN events e ON e.id=r.event_id`;

export function findCheckInRegistrant(identifier: string, eventId?: string) {
  if (eventId && !db.prepare("SELECT 1 FROM events WHERE id=? AND active=1").get(eventId)) return { status: 404, error: "Event not found." } as const;
  let row: Row | undefined;
  if (eventId) {
    row = db.prepare(`${selectRegistrant} WHERE r.event_id=? AND r.deleted_at IS NULL AND (r.invitation_token=? OR r.reference=? OR (r.bib_number<>'' AND lower(r.bib_number)=lower(?))) LIMIT 1`).get(eventId, identifier, identifier, identifier) as Row | undefined;
  } else {
    row = db.prepare(`${selectRegistrant} WHERE r.deleted_at IS NULL AND (r.invitation_token=? OR r.reference=?) LIMIT 1`).get(identifier, identifier) as Row | undefined;
    if (!row) {
      const bibMatches = db.prepare(`${selectRegistrant} WHERE r.deleted_at IS NULL AND r.bib_number<>'' AND lower(r.bib_number)=lower(?) LIMIT 2`).all(identifier) as Row[];
      if (bibMatches.length > 1) return { status: 400, error: "Bib numbers can repeat across events. Select the event before looking up this bib." } as const;
      row = bibMatches[0];
    }
  }
  if (!row) return { status: 404, error: "No registration matches that QR, reference, or bib number." } as const;
  return { status: 200, registrant: toCheckInRegistrant(row) } as const;
}

export function markCheckIn(registrantId: string, eventId: string | undefined, bibNumberInput: unknown, updateBib: boolean, adminEmail: string) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db.prepare(`${selectRegistrant} WHERE r.id=? AND r.deleted_at IS NULL`).get(registrantId) as Row | undefined;
    if (!row || (eventId && row.eventId !== eventId)) { db.exec("ROLLBACK"); return { status: 404, error: "Registrant not found for this event." } as const; }
    if (row.status === "Cancelled") { db.exec("ROLLBACK"); return { status: 409, error: "This registration is cancelled and cannot be checked in." } as const; }

    let bibNumber = row.bibNumber;
    if (updateBib) {
      if (!row.bibEnabled && typeof bibNumberInput === "string" && bibNumberInput.trim()) { db.exec("ROLLBACK"); return { status: 400, error: "Enable bib numbers in this event’s settings before assigning one." } as const; }
      bibNumber = typeof bibNumberInput === "string" ? bibNumberInput.trim().slice(0, 40) : "";
      if (bibNumber && !row.bibEnabled) { db.exec("ROLLBACK"); return { status: 400, error: "Enable bib numbers in this event’s settings before assigning one." } as const; }
      if (bibNumber && db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(bib_number)=lower(?) AND id<>? AND deleted_at IS NULL").get(row.eventId, bibNumber, registrantId)) {
        db.exec("ROLLBACK"); return { status: 409, error: "That bib number is already assigned to another participant in this event." } as const;
      }
    }

    const bibChanged = bibNumber !== row.bibNumber;
    const attendanceChanged = row.attendance !== "Attended";
    if (bibChanged) db.prepare("UPDATE registrants SET bib_number=? WHERE id=?").run(bibNumber, registrantId);
    if (attendanceChanged) {
      const now = new Date().toISOString();
      db.prepare("UPDATE registrants SET attendance='Attended' WHERE id=?").run(registrantId);
      db.prepare("INSERT INTO check_in_history(id,registration_id,event_id,previous_status,next_status,admin_email,created_at) VALUES(?,?,?,?,?,?,?)")
        .run(randomUUID(), registrantId, row.eventId, row.attendance, "Attended", adminEmail, now);
      writeAudit(registrantId, row.eventId, "QR check-in", ["attendance", ...(bibChanged ? ["bibNumber"] : [])], adminEmail);
    } else if (bibChanged) {
      writeAudit(registrantId, row.eventId, "Bib number updated from check-in", ["bibNumber"], adminEmail);
    }
    const updated = db.prepare(`${selectRegistrant} WHERE r.id=?`).get(registrantId) as Row;
    db.exec("COMMIT");
    return { status: 200, alreadyAttended: !attendanceChanged, registrant: toCheckInRegistrant(updated) } as const;
  } catch (error) {
    db.exec("ROLLBACK");
    if (error instanceof Error && error.message.includes("registrants_event_bib_unique")) return { status: 409, error: "That bib number is already assigned to another participant in this event." } as const;
    throw error;
  }
}
