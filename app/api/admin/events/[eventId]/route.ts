import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db, writeAudit } from "@/lib/db";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function PATCH(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { eventId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Enter valid event settings." }, { status: 400 });

  const changes: { column: string; value: string; field: string }[] = [];
  if ("name" in body) {
    const name = cleanString(body.name, 200);
    if (!name) return NextResponse.json({ error: "Event name is required." }, { status: 400 });
    changes.push({ column: "name", value: name, field: "name" });
  }
  if ("date" in body) {
    const date = cleanString(body.date, 10);
    if (!validDate(date)) return NextResponse.json({ error: "Enter a valid event date." }, { status: 400 });
    changes.push({ column: "date", value: date, field: "date" });
  }
  if ("venue" in body) {
    const venue = cleanString(body.venue, 300);
    if (!venue) return NextResponse.json({ error: "Event venue is required." }, { status: 400 });
    changes.push({ column: "venue", value: venue, field: "venue" });
  }
  if ("waiverVersion" in body) {
    const waiverVersion = cleanString(body.waiverVersion, 40);
    if (!waiverVersion) return NextResponse.json({ error: "Waiver version is required." }, { status: 400 });
    changes.push({ column: "waiver_version", value: waiverVersion, field: "waiverVersion" });
  }
  if ("bibEnabled" in body) {
    if (typeof body.bibEnabled !== "boolean") return NextResponse.json({ error: "Bib number setting must be on or off." }, { status: 400 });
    changes.push({ column: "bib_enabled", value: body.bibEnabled ? "1" : "0", field: "bibEnabled" });
  }
  if (!changes.length) return NextResponse.json({ error: "There are no event settings to update." }, { status: 400 });

  const assignments = changes.map(({ column }) => `${column}=?`).join(",");
  const result = db.prepare(`UPDATE events SET ${assignments} WHERE id=? AND active=1`).run(...changes.map(({ value }) => value), eventId);
  if (!result.changes) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  writeAudit(`event:${eventId}`, eventId, "Event settings updated", changes.map(({ field }) => field), admin.email);
  const event = db.prepare("SELECT id,name,date,venue,waiver_version AS waiverVersion,bib_enabled AS bibEnabled FROM events WHERE id=?").get(eventId);
  return NextResponse.json({ event }, { headers: { "Cache-Control": "no-store" } });
}
