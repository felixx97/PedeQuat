/**
 * =============================================================================
 * POST /api/auth/logout — Encerra a sessão removendo o cookie HttpOnly
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
