import { scryptSync, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSession, sessionCookie } from "@/lib/auth";
import { isRecord } from "@/lib/validation";

export const runtime = "nodejs";

function passwordMatches(password: string, stored: string) {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  try {
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD_HASH || !process.env.ADMIN_SESSION_SECRET) {
      return NextResponse.json({ error: "Admin sign-in is not configured. Set the admin credentials in .env.local." }, { status: 503 });
    }
    const body: unknown = await request.json();
    if (!isRecord(body)) return NextResponse.json({ error: "Enter your admin email and password." }, { status: 400 });
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password || email.toLowerCase() !== (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase() || !passwordMatches(password, process.env.ADMIN_PASSWORD_HASH ?? "")) {
      return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
    }
    const token = await createSession(email);
    return NextResponse.json({ success: true }, { headers: { "Set-Cookie": sessionCookie(token), "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Admin sign-in is not configured. Set the admin credentials in .env.local." }, { status: 503 });
  }
}
