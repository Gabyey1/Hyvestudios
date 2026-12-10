import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, toRegistrant, writeAudit } from "@/lib/db";
import { cleanString, isRecord, normalizeAnswer, validEmail } from "@/lib/validation";
import type { AnswerSnapshot } from "@/types/registrant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  if (!(await getRequestAdmin(request))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const row = db.prepare("SELECT * FROM registrants WHERE id=? AND deleted_at IS NULL").get(id) as Record<string, unknown> | undefined;
  if (!row) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  return NextResponse.json({ registrant: toRegistrant(row) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  const current = db.prepare("SELECT * FROM registrants WHERE id=? AND deleted_at IS NULL").get(id) as Record<string, unknown> | undefined;
  if (!current) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  const fields: [string, string][] = [];
  const textFields: Record<string, number> = { fullName: 200, email: 254, phone: 60, dateOfBirth: 20, gender: 80, address: 500, bibNumber: 40 };
  const dbFields: Record<string, string> = { fullName: "full_name", email: "email", phone: "phone", dateOfBirth: "date_of_birth", gender: "gender", address: "address", bibNumber: "bib_number" };
  for (const [key, max] of Object.entries(textFields)) {
    if (Object.hasOwn(body, key)) {
      const value = cleanString(body[key], max);
      if (key === "email" && !validEmail(value)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
      if (["fullName", "email", "phone"].includes(key) && !value) return NextResponse.json({ error: `${key} is required.` }, { status: 400 });
      fields.push([dbFields[key], value]);
    }
  }
  if (Object.hasOwn(body, "status")) {
    if (!["Confirmed", "Pending", "Cancelled"].includes(String(body.status))) return NextResponse.json({ error: "Invalid registration status." }, { status: 400 });
    fields.push(["status", String(body.status)]);
  }
  if (Object.hasOwn(body, "attendance")) {
    if (!["Attended", "Not attended"].includes(String(body.attendance))) return NextResponse.json({ error: "Invalid attendance status." }, { status: 400 });
    fields.push(["attendance", String(body.attendance)]);
  }
  if (Object.hasOwn(body, "answers")) {
    if (!Array.isArray(body.answers) || body.answers.length > 100) return NextResponse.json({ error: "Invalid form answers." }, { status: 400 });
    const original = JSON.parse(String(current.answers)) as AnswerSnapshot[];
    if (body.answers.length !== original.length) return NextResponse.json({ error: "Question snapshots cannot be added or removed from a submitted registration." }, { status: 400 });
    const answers: AnswerSnapshot[] = [];
    for (let index = 0; index < original.length; index += 1) {
      const submitted = body.answers[index];
      const snapshot = original[index];
      if (!isRecord(submitted) || submitted.questionId !== snapshot.questionId || submitted.question !== snapshot.question || submitted.type !== snapshot.type) return NextResponse.json({ error: "Question text and type are historical snapshots and cannot be changed." }, { status: 400 });
      const answer = normalizeAnswer(submitted.answer);
      if (answer === null) return NextResponse.json({ error: `Invalid answer for “${snapshot.question}”.` }, { status: 400 });
      const choices = snapshot.type === "yes_no" ? ["Yes", "No"] : snapshot.options ?? [];
      if (["radio", "multiple_choice", "dropdown", "yes_no"].includes(snapshot.type) && typeof answer === "string" && answer && !choices.includes(answer)) {
        return NextResponse.json({ error: `Select a valid option for “${snapshot.question}”.` }, { status: 400 });
      }
      if (snapshot.type === "checkboxes" && (typeof answer === "string" ? answer ? [answer] : [] : Array.isArray(answer) ? answer : []).some((item) => !choices.includes(item))) {
        return NextResponse.json({ error: `Select valid options for “${snapshot.question}”.` }, { status: 400 });
      }
      answers.push({ ...snapshot, answer });
    }
    fields.push(["answers", JSON.stringify(answers)]);
  }
  if (!fields.length) return NextResponse.json({ error: "No supported changes were provided." }, { status: 400 });
  if (fields.some(([key]) => key === "email")) {
    const email = String(fields.find(([key]) => key === "email")?.[1]);
    const dupe = db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(email)=lower(?) AND id<>? AND deleted_at IS NULL").get(String(current.event_id), email, id);
    if (dupe) return NextResponse.json({ error: "This email already has a registration for the event." }, { status: 409 });
  }
  if (fields.some(([key, value]) => key === "bib_number" && value)) {
    const event = db.prepare("SELECT bib_enabled FROM events WHERE id=? AND active=1").get(String(current.event_id)) as { bib_enabled: number } | undefined;
    if (event?.bib_enabled !== 1) return NextResponse.json({ error: "Enable bib numbers in this event’s settings before assigning one." }, { status: 400 });
    const bib = String(fields.find(([key]) => key === "bib_number")?.[1]);
    const duplicate = db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(bib_number)=lower(?) AND id<>? AND deleted_at IS NULL").get(String(current.event_id), bib, id);
    if (duplicate) return NextResponse.json({ error: "This bib number is already assigned for the event." }, { status: 409 });
  }
  const attendance = fields.find(([key]) => key === "attendance")?.[1];
  const status = fields.find(([key]) => key === "status")?.[1];
  const assignments = fields.map(([key]) => `${key}=?`).join(",");
  db.prepare(`UPDATE registrants SET ${assignments} WHERE id=?`).run(...fields.map(([, value]) => value as string), id);
  if (attendance && attendance !== current.attendance) {
    db.prepare("INSERT INTO check_in_history(id,registration_id,event_id,previous_status,next_status,admin_email,created_at) VALUES(?,?,?,?,?,?,?)")
      .run(crypto.randomUUID(), id, String(current.event_id), String(current.attendance), String(attendance), admin.email, new Date().toISOString());
  }
  const names = fields.map(([key]) => key === "answers" ? "custom answers" : key.replaceAll("_", " "));
  const action = attendance && attendance !== current.attendance ? attendance === "Attended" ? "Attendance marked" : "Attendance corrected" : status && status !== current.status ? `Registration status changed to ${status}` : "Registrant details updated";
  writeAudit(id, String(current.event_id), action, names, admin.email);
  const updated = db.prepare("SELECT * FROM registrants WHERE id=?").get(id) as Record<string, unknown>;
  return NextResponse.json({ registrant: toRegistrant(updated) });
}

export async function DELETE(request: Request, context: Context) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const row = db.prepare("SELECT event_id FROM registrants WHERE id=? AND deleted_at IS NULL").get(id) as { event_id: string } | undefined;
  if (!row) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  writeAudit(id, row.event_id, "Registration deleted", [], admin.email);
  db.prepare("DELETE FROM registrants WHERE id=?").run(id);
  return NextResponse.json({ success: true });
}
