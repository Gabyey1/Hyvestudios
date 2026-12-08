import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await getRequestAdmin(request))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const row = db.prepare("SELECT invitation_token FROM registrants WHERE id=? AND deleted_at IS NULL").get(id) as { invitation_token: string } | undefined;
  if (!row) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/, "");
  const dataUrl = await QRCode.toDataURL(`${appUrl}/ticket/${row.invitation_token}`, { width: 480, margin: 2, errorCorrectionLevel: "H" });
  return NextResponse.json({ dataUrl }, { headers: { "Cache-Control": "private, no-store" } });
}
