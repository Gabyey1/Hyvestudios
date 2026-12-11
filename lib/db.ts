import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { AnswerSnapshot, Registrant } from "@/types/registrant";

declare global {
  // eslint-disable-next-line no-var
  var hyveDb: DatabaseSync | undefined;
}

function initDb() {
  // Vercel Functions have a read-only application filesystem. Use /tmp so a
  // preview can be exercised without failing at startup; this is intentionally
  // ephemeral and must be replaced with managed storage for real registrations.
  const dbDirectory = process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "var");
  if (dbDirectory !== "/tmp") mkdirSync(dbDirectory, { recursive: true });
  const db = new DatabaseSync(path.join(dbDirectory, "hyvestudio.sqlite"));
  db.exec("PRAGMA busy_timeout = 10000; PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL, venue TEXT NOT NULL,
      questions TEXT NOT NULL DEFAULT '[]', waiver_version TEXT NOT NULL DEFAULT 'v1', bib_enabled INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS registrants (
      id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, event_id TEXT NOT NULL REFERENCES events(id),
      full_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, date_of_birth TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', registered_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Confirmed', attendance TEXT NOT NULL DEFAULT 'Not attended',
      bib_number TEXT NOT NULL DEFAULT '',
      invitation_token TEXT NOT NULL UNIQUE, answers TEXT NOT NULL DEFAULT '[]', waiver_accepted INTEGER NOT NULL DEFAULT 0,
      waiver_version TEXT NOT NULL DEFAULT '', waiver_accepted_at TEXT, signature TEXT NOT NULL DEFAULT '', waiver_responses TEXT NOT NULL DEFAULT '[]',
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS event_waivers (
      id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      title TEXT NOT NULL, text TEXT NOT NULL, version TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS registration_files (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrants(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL, file_name TEXT NOT NULL, content_type TEXT NOT NULL, contents BLOB NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS registrants_event_date ON registrants(event_id, registered_at DESC);
    CREATE INDEX IF NOT EXISTS registrants_status ON registrants(status);
    CREATE TABLE IF NOT EXISTS admin_notes (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrants(id) ON DELETE CASCADE,
      note TEXT NOT NULL, admin_email TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_audit (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL, event_id TEXT NOT NULL,
      action TEXT NOT NULL, fields TEXT NOT NULL DEFAULT '[]', admin_email TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_audit_registration ON admin_audit(registration_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS check_in_history (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL, event_id TEXT NOT NULL, previous_status TEXT NOT NULL,
      next_status TEXT NOT NULL, admin_email TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return db;
}

export const db = global.hyveDb ?? initDb();
if (process.env.NODE_ENV !== "production") global.hyveDb = db;

const registrantColumns = db.prepare("PRAGMA table_info(registrants)").all() as { name: string }[];
if (!registrantColumns.some((column) => column.name === "bib_number")) {
  db.exec("ALTER TABLE registrants ADD COLUMN bib_number TEXT NOT NULL DEFAULT ''");
}
if (!registrantColumns.some((column) => column.name === "waiver_responses")) {
  db.exec("ALTER TABLE registrants ADD COLUMN waiver_responses TEXT NOT NULL DEFAULT '[]'");
}
const eventColumns = db.prepare("PRAGMA table_info(events)").all() as { name: string }[];
if (!eventColumns.some((column) => column.name === "bib_enabled")) {
  db.exec("ALTER TABLE events ADD COLUMN bib_enabled INTEGER NOT NULL DEFAULT 0");
}
db.exec(`CREATE TABLE IF NOT EXISTS event_waivers (
  id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL, text TEXT NOT NULL, version TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0
)`);
db.exec(`CREATE TABLE IF NOT EXISTS registration_files (
  id TEXT PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrants(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL, file_name TEXT NOT NULL, content_type TEXT NOT NULL, contents BLOB NOT NULL, created_at TEXT NOT NULL
)`);
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS registrants_event_bib_unique ON registrants(event_id, bib_number COLLATE NOCASE) WHERE bib_number <> '' AND deleted_at IS NULL");

export function getEvents() {
  const rows = db.prepare("SELECT id, name, date, venue, bib_enabled AS bibEnabled FROM events WHERE active = 1 ORDER BY date ASC").all() as { id: string; name: string; date: string; venue: string; bibEnabled: number }[];
  return rows.map((event) => ({ ...event, bibEnabled: event.bibEnabled === 1 }));
}

export function toRegistrant(row: Record<string, unknown>): Registrant {
  const event = db.prepare("SELECT name,date,venue,bib_enabled FROM events WHERE id = ?").get(String(row.event_id)) as { name: string; date: string; venue: string; bib_enabled: number } | undefined;
  const notes = db.prepare("SELECT id,note,admin_email AS adminEmail,created_at AS createdAt FROM admin_notes WHERE registration_id = ? ORDER BY created_at DESC").all(String(row.id)) as Registrant["notes"];
  const history = db.prepare("SELECT id,action,fields,admin_email AS adminEmail,created_at AS createdAt FROM admin_audit WHERE registration_id = ? ORDER BY created_at DESC LIMIT 50").all(String(row.id)) as (Omit<Registrant["history"][number], "fields"> & { fields: string })[];
  return {
    id: String(row.id), reference: String(row.reference), eventId: String(row.event_id), eventName: event?.name ?? String(row.event_id), eventDate: event?.date ?? "", venue: event?.venue ?? "", bibEnabled: event?.bib_enabled === 1,
    fullName: String(row.full_name), email: String(row.email), phone: String(row.phone), dateOfBirth: String(row.date_of_birth ?? ""),
    bibNumber: String(row.bib_number ?? ""),
    gender: String(row.gender ?? ""), address: String(row.address ?? ""), registeredAt: String(row.registered_at), status: row.status as Registrant["status"],
    attendance: row.attendance as Registrant["attendance"], invitationToken: String(row.invitation_token),
    answers: JSON.parse(String(row.answers ?? "[]")) as AnswerSnapshot[], waiverAccepted: Number(row.waiver_accepted) === 1,
    waiverVersion: String(row.waiver_version ?? ""), waiverAcceptedAt: row.waiver_accepted_at ? String(row.waiver_accepted_at) : null,
    signature: String(row.signature ?? ""), notes, history: history.map((item) => ({ ...item, fields: JSON.parse(item.fields) as string[] })),
    waiverResponses: JSON.parse(String(row.waiver_responses ?? "[]")) as Registrant["waiverResponses"],
  };
}

export function writeAudit(registrationId: string, eventId: string, action: string, fields: string[], adminEmail: string) {
  db.prepare("INSERT INTO admin_audit(id,registration_id,event_id,action,fields,admin_email,created_at) VALUES(?,?,?,?,?,?,?)")
    .run(randomUUID(), registrationId, eventId, action, JSON.stringify(fields), adminEmail, new Date().toISOString());
}
