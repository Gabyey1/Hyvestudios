import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getRequestAdmin } from "@/lib/auth";
import { db, getEvents } from "@/lib/db";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await getRequestAdmin(request))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  return NextResponse.json({ events: getEvents() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Enter the event details." }, { status: 400 });
  const name = cleanString(body.name, 200);
  const date = cleanString(body.date, 10);
  const venue = cleanString(body.venue, 300);
  const bibEnabled = body.bibEnabled === true;
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
  if (!name || !venue || !parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return NextResponse.json({ error: "Enter an event name, valid date, and venue." }, { status: 400 });
  }
  const id = randomUUID();
  db.prepare("INSERT INTO events(id,name,date,venue,questions,waiver_version,bib_enabled,active) VALUES(?,?,?,?,?,?,?,1)")
    .run(id, name, date, venue, "[]", "v1", bibEnabled ? 1 : 0);
  return NextResponse.json({ event: { id, name, date, venue, bibEnabled } }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
