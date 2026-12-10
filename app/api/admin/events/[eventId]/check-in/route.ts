import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { findCheckInRegistrant, markCheckIn } from "@/lib/checkin";
import { cleanString, isRecord } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { eventId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Invalid check-in request." }, { status: 400 });
  if (body.action === "lookup") {
    const result = findCheckInRegistrant(cleanString(body.identifier, 300), eventId);
    return NextResponse.json(result.status === 200 ? { registrant: result.registrant } : { error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }
  if (body.action === "check-in") {
    const registrantId = cleanString(body.registrantId, 100);
    if (!registrantId) return NextResponse.json({ error: "Registrant is required." }, { status: 400 });
    const result = markCheckIn(registrantId, eventId, body.bibNumber, Object.hasOwn(body, "bibNumber"), admin.email);
    return NextResponse.json(result.status === 200 ? result : { error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ error: "Choose lookup or check-in." }, { status: 400 });
}
