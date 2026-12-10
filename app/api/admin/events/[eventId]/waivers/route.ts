import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, writeAudit } from "@/lib/db";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type WaiverRow = { id: string; title: string; text: string; version: string; position: number };

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  if (!(await getRequestAdmin(request))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { eventId } = await context.params;
  if (!db.prepare("SELECT 1 FROM events WHERE id=? AND active=1").get(eventId)) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const waivers = db.prepare("SELECT id,title,text,version,position FROM event_waivers WHERE event_id=? ORDER BY position,id").all(eventId) as WaiverRow[];
  return NextResponse.json({ waivers }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { eventId } = await context.params;
  if (!db.prepare("SELECT 1 FROM events WHERE id=? AND active=1").get(eventId)) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || !Array.isArray(body.waivers) || body.waivers.length > 30) return NextResponse.json({ error: "Provide up to 30 event waivers." }, { status: 400 });

  const existingIds = new Set((db.prepare("SELECT id FROM event_waivers WHERE event_id=?").all(eventId) as { id: string }[]).map((row) => row.id));
  const inputIds = new Set<string>();
  const waivers: WaiverRow[] = [];
  for (const item of body.waivers) {
    if (!isRecord(item)) return NextResponse.json({ error: "Invalid waiver details." }, { status: 400 });
    const submittedId = cleanString(item.id, 100);
    const title = cleanString(item.title, 200);
    const text = typeof item.text === "string" ? item.text.trim().slice(0, 12000) : "";
    const version = cleanString(item.version, 40);
    if (!submittedId || inputIds.has(submittedId) || !title || !text || !version) return NextResponse.json({ error: "Each waiver needs a unique ID, title, version, and text." }, { status: 400 });
    inputIds.add(submittedId);
    waivers.push({ id: existingIds.has(submittedId) ? submittedId : randomUUID(), title, text, version, position: waivers.length });
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM event_waivers WHERE event_id=?").run(eventId);
    const insert = db.prepare("INSERT INTO event_waivers(id,event_id,title,text,version,position) VALUES(?,?,?,?,?,?)");
    for (const waiver of waivers) insert.run(waiver.id, eventId, waiver.title, waiver.text, waiver.version, waiver.position);
    writeAudit(`event:${eventId}`, eventId, "Event waivers updated", ["waivers"], admin.email);
    db.exec("COMMIT");
  } catch {
    db.exec("ROLLBACK");
    return NextResponse.json({ error: "Could not save event waivers." }, { status: 500 });
  }
  return NextResponse.json({ waivers }, { headers: { "Cache-Control": "no-store" } });
}
