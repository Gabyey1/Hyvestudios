import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getRequestAdmin } from "@/lib/auth";
import { db, writeAudit } from "@/lib/db";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getRequestAdmin(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id } = await context.params;
  const row = db.prepare("SELECT r.*,e.name AS event_name FROM registrants r JOIN events e ON e.id=r.event_id WHERE r.id=? AND r.deleted_at IS NULL").get(id) as Record<string, unknown> | undefined;
  if (!row) return NextResponse.json({ error: "Registrant not found." }, { status: 404 });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return NextResponse.json({ error: "Email sending is not configured. Add RESEND_API_KEY and EMAIL_FROM to .env.local." }, { status: 503 });
  try {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/, "");
    const ticketUrl = `${appUrl}/ticket/${row.invitation_token}`;
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: String(row.email),
      subject: `Your ${row.event_name} registration · ${row.reference}`,
      html: `<p>Hello ${escapeHtml(String(row.full_name))},</p><p>Here is your registration information for <strong>${escapeHtml(String(row.event_name))}</strong>.</p><p>Reference: <strong>${escapeHtml(String(row.reference))}</strong><br>Status: ${escapeHtml(String(row.status))}</p><p><a href="${ticketUrl}">Open your registration ticket</a></p>`,
    });
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 502 });
    writeAudit(id, String(row.event_id), "Confirmation email resent", ["email"], admin.email);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Email could not be sent." }, { status: 502 });
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}
