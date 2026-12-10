import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ token: string; fileId: string }> }) {
  const { token, fileId } = await context.params;
  const file = db.prepare(`SELECT f.file_name,f.content_type,f.contents FROM registration_files f
    JOIN registrants r ON r.id=f.registration_id WHERE f.id=? AND r.invitation_token=? AND r.deleted_at IS NULL`)
    .get(fileId, token) as { file_name: string; content_type: string; contents: Uint8Array } | undefined;
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const name = encodeURIComponent(file.file_name).replace(/'/g, "%27");
  return new NextResponse(Buffer.from(file.contents), { headers: { "Content-Type": file.content_type, "Content-Disposition": `inline; filename*=UTF-8''${name}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
