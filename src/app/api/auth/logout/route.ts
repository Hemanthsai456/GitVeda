import { NextResponse } from "next/server";
import { buildClearSessionSetCookie } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.headers.append("Set-Cookie", buildClearSessionSetCookie());
  return res;
}
