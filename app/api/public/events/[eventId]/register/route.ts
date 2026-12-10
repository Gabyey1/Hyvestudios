import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cleanString, isRecord, normalizeAnswer, validEmail } from "@/lib/validation";
import type { AnswerSnapshot, WaiverResponseSnapshot } from "@/types/registrant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxUploadBytes = 10 * 1024 * 1024;
const allowedMimeTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain"]);
type Question = Omit<AnswerSnapshot, "answer">;
type UploadRow = { id: string; questionId: string; name: string; type: string; contents: Buffer };

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isEmpty(value: string | string[] | { name: string; url: string }) {
  return typeof value === "string" ? !value.trim() : Array.isArray(value) ? value.length === 0 : false;
}

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params;
  const event = db.prepare("SELECT id,name,date,venue,questions,waiver_version FROM events WHERE id=? AND active=1").get(eventId) as { id: string; name: string; date: string; venue: string; questions: string; waiver_version: string } | undefined;
  if (!event) return NextResponse.json({ error: "This event is not open for registration." }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const raw = form?.get("registration");
  let body: unknown = null;
  try { body = typeof raw === "string" ? JSON.parse(raw) : null; } catch { body = null; }
  if (!isRecord(body)) return NextResponse.json({ error: "Invalid registration details." }, { status: 400 });

  const fullName = cleanString(body.fullName, 200);
  const email = cleanString(body.email, 254).toLowerCase();
  const phone = cleanString(body.phone, 60);
  const dateOfBirth = cleanString(body.dateOfBirth, 10);
  const gender = cleanString(body.gender, 80);
  const address = cleanString(body.address, 500);
  const signature = cleanString(body.signature, 200);
  if (!fullName || !validEmail(email) || !phone) return NextResponse.json({ error: "Enter your name, a valid email address, and contact number." }, { status: 400 });
  if (dateOfBirth && !validDate(dateOfBirth)) return NextResponse.json({ error: "Enter a valid date of birth." }, { status: 400 });
  if (!Array.isArray(body.answers) || body.answers.length > 100) return NextResponse.json({ error: "Invalid form responses." }, { status: 400 });

  const questions = JSON.parse(event.questions) as Question[];
  const submittedById = new Map<string, unknown>();
  for (const item of body.answers) {
    if (!isRecord(item) || typeof item.questionId !== "string" || submittedById.has(item.questionId)) return NextResponse.json({ error: "Invalid or duplicate form response." }, { status: 400 });
    submittedById.set(item.questionId, item.answer);
  }
  if ([...submittedById.keys()].some((id) => !questions.some((question) => question.questionId === id))) return NextResponse.json({ error: "The form changed. Reload the page and try again." }, { status: 400 });

  const uploads: UploadRow[] = [];
  const answers: AnswerSnapshot[] = [];
  for (const question of questions) {
    const submitted = submittedById.get(question.questionId);
    let answer: AnswerSnapshot["answer"];
    if (question.type === "file") {
      const file = form?.get(`file:${question.questionId}`);
      if (file instanceof File && file.size > 0) {
        if (file.size > maxUploadBytes) return NextResponse.json({ error: `“${question.question}” must be 10 MB or smaller.` }, { status: 400 });
        if (!allowedMimeTypes.has(file.type)) return NextResponse.json({ error: `“${question.question}” must be a PDF, JPEG, PNG, WebP, or text file.` }, { status: 400 });
        const id = randomUUID();
        const name = (file.name.split(/[\\/]/).pop() || "upload").replace(/[\r\n\0]/g, "").slice(0, 255);
        uploads.push({ id, questionId: question.questionId, name, type: file.type, contents: Buffer.from(await file.arrayBuffer()) });
        answer = { name, url: id };
      } else {
        answer = "";
      }
    } else {
      const normalized = normalizeAnswer(submitted);
      if (normalized === null || (typeof normalized !== "string" && !Array.isArray(normalized))) return NextResponse.json({ error: `Invalid answer for “${question.question}”.` }, { status: 400 });
      answer = normalized;
    }

    if (question.required && isEmpty(answer)) return NextResponse.json({ error: `“${question.question}” is required.` }, { status: 400 });
    if (question.type === "email" && typeof answer === "string" && answer && !validEmail(answer)) return NextResponse.json({ error: `Enter a valid email for “${question.question}”.` }, { status: 400 });
    if (question.type === "number" && typeof answer === "string" && answer && !Number.isFinite(Number(answer))) return NextResponse.json({ error: `Enter a valid number for “${question.question}”.` }, { status: 400 });
    if (question.type === "date" && typeof answer === "string" && answer && !validDate(answer)) return NextResponse.json({ error: `Enter a valid date for “${question.question}”.` }, { status: 400 });
    const choices = question.type === "yes_no" ? ["Yes", "No"] : question.options ?? [];
    if (["radio", "multiple_choice", "dropdown", "yes_no"].includes(question.type) && typeof answer === "string" && answer && !choices.includes(answer)) return NextResponse.json({ error: `Choose a valid answer for “${question.question}”.` }, { status: 400 });
    if (question.type === "checkboxes" && (Array.isArray(answer) ? answer : typeof answer === "string" && answer ? [answer] : []).some((value) => !choices.includes(value))) return NextResponse.json({ error: `Choose valid answers for “${question.question}”.` }, { status: 400 });
    answers.push({ ...question, answer });
  }

  const waivers = db.prepare("SELECT id,title,text,version FROM event_waivers WHERE event_id=? ORDER BY position,id").all(eventId) as { id: string; title: string; text: string; version: string }[];
  const acceptedIds = new Set(Array.isArray(body.acceptedWaiverIds) ? body.acceptedWaiverIds.filter((value): value is string => typeof value === "string") : []);
  if (waivers.some((waiver) => !acceptedIds.has(waiver.id))) return NextResponse.json({ error: "Please accept each event waiver before registering." }, { status: 400 });

  const duplicate = db.prepare("SELECT 1 FROM registrants WHERE event_id=? AND lower(email)=lower(?) AND deleted_at IS NULL").get(eventId, email);
  if (duplicate) return NextResponse.json({ error: "This email already has a registration for the event." }, { status: 409 });

  const id = randomUUID();
  const invitationToken = randomUUID();
  const year = String(new Date().getFullYear()).slice(-2);
  let reference = "";
  do { reference = `HYV-${year}-${Math.floor(100000 + Math.random() * 900000)}`; } while (db.prepare("SELECT 1 FROM registrants WHERE reference=?").get(reference));
  const now = new Date().toISOString();
  const waiverResponses: WaiverResponseSnapshot[] = waivers.map((waiver) => ({ waiverId: waiver.id, title: waiver.title, version: waiver.version, text: waiver.text, accepted: true, acceptedAt: now }));
  const waiverVersion = waivers.length ? waivers.map((waiver) => `${waiver.title} ${waiver.version}`).join(", ").slice(0, 200) : event.waiver_version;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(`INSERT INTO registrants(id,reference,event_id,full_name,email,phone,date_of_birth,gender,address,registered_at,status,attendance,bib_number,invitation_token,answers,waiver_accepted,waiver_version,waiver_accepted_at,signature,waiver_responses)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, reference, eventId, fullName, email, phone, dateOfBirth, gender, address, now, "Confirmed", "Not attended", "", invitationToken, JSON.stringify(answers), waivers.length ? 1 : 0, waiverVersion, waivers.length ? now : null, signature, JSON.stringify(waiverResponses));
    const insertFile = db.prepare("INSERT INTO registration_files(id,registration_id,question_id,file_name,content_type,contents,created_at) VALUES(?,?,?,?,?,?,?)");
    for (const file of uploads) insertFile.run(file.id, id, file.questionId, file.name, file.type, file.contents, now);
    db.exec("COMMIT");
  } catch {
    db.exec("ROLLBACK");
    return NextResponse.json({ error: "Could not save this registration. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ success: true, token: invitationToken, reference }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
