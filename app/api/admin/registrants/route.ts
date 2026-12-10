import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, getEvents, toRegistrant, writeAudit } from "@/lib/db";
import { cleanString, isRecord, normalizeAnswer, validEmail } from "@/lib/validation";
import type { AnswerSnapshot } from "@/types/registrant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const search = cleanString(params.get("search"), 120);
  const eventId = cleanString(params.get("eventId"), 100);
  const status = cleanString(params.get("status"), 30);
  const attendance = cleanString(params.get("attendance"), 30);
  const sort = params.get("sort") === "oldest" ? "ASC" : "DESC";
  const page = Math.max(1, Math.min(100000, Number(params.get("page")) || 1));
  const limit = Math.max(10, Math.min(100, Number(params.get("limit")) || 20));
  const clauses = ["deleted_at IS NULL"];
  const values: (string | number)[] = [];
  if (eventId) { clauses.push("event_id = ?"); values.push(eventId); }
  if (["Confirmed", "Pending", "Cancelled"].includes(status)) { clauses.push("status = ?"); values.push(status); }
  if (["Attended", "Not attended"].includes(attendance)) { clauses.push("attendance = ?"); values.push(attendance); }
  if (search) {
    clauses.push("(full_name LIKE ? OR email LIKE ? OR reference LIKE ? OR bib_number LIKE ?)");
    const like = `%${search}%`;
    values.push(like, like, like, like);
  }
  const where = clauses.join(" AND ");
  const count = db.prepare(`SELECT COUNT(*) AS count FROM registrants WHERE ${where}`).get(...values) as { count: number };
  const rows = db.prepare(`SELECT * FROM registrants WHERE ${where} ORDER BY registered_at ${sort}, reference ASC LIMIT ? OFFSET ?`).all(...values, limit, (page - 1) * limit) as Record<string, unknown>[];
  return NextResponse.json({ registrants: rows.map(toRegistrant), events: getEvents(), page, limit, total: count.count, totalPages: Math.max(1, Math.ceil(count.count / limit)) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const body: unknown = await request.json();
    if (!isRecord(body)) return NextResponse.json({ error: "Invalid registrant details." }, { status: 400 });
    const eventId = cleanString(body.eventId, 100);
    const fullName = cleanString(body.fullName, 200);
    const email = cleanString(body.email, 254).toLowerCase();
    const phone = cleanString(body.phone, 60);
    const bibNumber = cleanString(body.bibNumber, 40);
    if (!eventId || !fullName || !validEmail(email) || !phone) return NextResponse.json({ error: "Choose an event and enter a name, valid email, and contact number." }, { status: 400 });
    const event = db.prepare("SELECT id,questions,waiver_version,bib_enabled FROM events WHERE id=? AND active=1").get(eventId) as { id: string; questions: string; waiver_version: string; bib_enabled: number } | undefined;
    if (!event) return NextResponse.json({ error: "Select an active event." }, { status: 400 });
    if (bibNumber && event.bib_enabled !== 1) return NextResponse.json({ error: "Enable bib numbers in this event’s settings before assigning one." }, { status: 400 });
    const duplicate = db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(email)=lower(?) AND deleted_at IS NULL").get(eventId, email);
    if (duplicate) return NextResponse.json({ error: "This email already has a registration for the selected event." }, { status: 409 });
    if (bibNumber && db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(bib_number)=lower(?) AND deleted_at IS NULL").get(eventId, bibNumber)) return NextResponse.json({ error: "This bib number is already assigned for the selected event." }, { status: 409 });
    const questions = JSON.parse(event.questions) as Omit<AnswerSnapshot, "answer">[];
    const inputAnswers = Array.isArray(body.answers) ? body.answers : [];
    const answers: AnswerSnapshot[] = questions.map((question) => {
      const submitted = inputAnswers.find((item) => isRecord(item) && item.questionId === question.questionId);
      const answer = submitted && isRecord(submitted) ? normalizeAnswer(submitted.answer) : "";
      return { ...question, answer: answer ?? "" };
    });
    const id = randomUUID();
    const year = new Date().getFullYear().toString().slice(-2);
    let reference = "";
    do { reference = `HYV-${year}-${Math.floor(100000 + Math.random() * 900000)}`; } while (db.prepare("SELECT 1 FROM registrants WHERE reference=?").get(reference));
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO registrants(id,reference,event_id,full_name,email,phone,date_of_birth,gender,address,registered_at,status,attendance,bib_number,invitation_token,answers,waiver_accepted,waiver_version,waiver_accepted_at,signature)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, reference, eventId, fullName, email, phone, cleanString(body.dateOfBirth, 20), cleanString(body.gender, 80), cleanString(body.address, 500), now, "Pending", "Not attended", bibNumber, randomUUID(), JSON.stringify(answers), 0, event.waiver_version, null, "");
    writeAudit(id, eventId, "Registrant manually added", ["fullName", "email", "phone", ...(bibNumber ? ["bibNumber"] : [])], admin.email);
    const row = db.prepare("SELECT * FROM registrants WHERE id=?").get(id) as Record<string, unknown>;
    return NextResponse.json({ registrant: toRegistrant(row) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not add this registrant." }, { status: 500 });
  }
}
