import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, writeAudit } from "@/lib/db";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";
const allowedTypes = new Set(["short_text", "long_text", "email", "number", "date", "yes_no", "radio", "multiple_choice", "checkboxes", "dropdown", "file"]);

export async function PATCH(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { eventId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || !Array.isArray(body.questions) || body.questions.length > 100) return NextResponse.json({ error: "Provide a valid registration form." }, { status: 400 });
  const questions = [];
  const ids = new Set<string>();
  for (const item of body.questions) {
    if (!isRecord(item)) return NextResponse.json({ error: "Invalid question." }, { status: 400 });
    const questionId = cleanString(item.questionId, 100);
    const question = cleanString(item.question, 500);
    const type = cleanString(item.type, 40);
    const options = Array.isArray(item.options) ? item.options.filter((option): option is string => typeof option === "string").map((option) => option.trim().slice(0, 200)).filter(Boolean).slice(0, 30) : [];
    if (!questionId || ids.has(questionId) || !question || !allowedTypes.has(type)) return NextResponse.json({ error: "Each question needs unique identity, text, and a supported answer type." }, { status: 400 });
    if (["radio", "multiple_choice", "checkboxes", "dropdown"].includes(type) && options.length === 0) return NextResponse.json({ error: `Add at least one option for “${question}”.` }, { status: 400 });
    ids.add(questionId);
    questions.push({ questionId, question, type, options: ["radio", "multiple_choice", "checkboxes", "dropdown"].includes(type) ? options : [], required: item.required === true });
  }
  const result = db.prepare("UPDATE events SET questions=? WHERE id=? AND active=1").run(JSON.stringify(questions), eventId);
  if (!result.changes) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  writeAudit(`event:${eventId}`, eventId, "Event registration form updated", ["questions"], admin.email);
  return NextResponse.json({ success: true, questions });
}
