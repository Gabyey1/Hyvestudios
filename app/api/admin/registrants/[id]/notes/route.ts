import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, writeAudit } from "@/lib/db";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const note = isRecord(body) ? cleanString(body.note, 2000) : "";
  if (!note) return NextResponse.json({ error: "Write a note before saving." }, { status: 400 });
  const registrant = db.prepare("SELECT event_id FROM registrants WHERE id=? AND deleted_at IS NULL").get(id) as { event_id: string } | undefined;
  if (!registrant) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  const now = new Date().toISOString();
  db.prepare("INSERT INTO admin_notes(id,registration_id,note,admin_email,created_at) VALUES(?,?,?,?,?)").run(randomUUID(), id, note, admin.email, now);
  writeAudit(id, registrant.event_id, "Internal note added", ["admin note"], admin.email);
  return NextResponse.json({ success: true });
}
