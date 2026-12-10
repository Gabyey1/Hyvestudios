import { NextResponse } from "next/server";
import { getRequestAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string; fileId: string }> }) {
  if (!(await getRequestAdmin(request))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { id, fileId } = await context.params;
  const file = db.prepare("SELECT file_name,content_type,contents FROM registration_files WHERE id=? AND registration_id=?").get(fileId, id) as { file_name: string; content_type: string; contents: Uint8Array } | undefined;
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const name = encodeURIComponent(file.file_name).replace(/'/g, "%27");
  return new NextResponse(Buffer.from(file.contents), { headers: { "Content-Type": file.content_type, "Content-Disposition": `inline; filename*=UTF-8''${name}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
