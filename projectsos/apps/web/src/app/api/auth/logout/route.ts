import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getClientIp, getSessionFromRequest, writeAuditLog } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (session) {
    await writeAuditLog({
      actor: session,
      action: "USER_LOGOUT",
      resource: "User",
      resourceId: session.sub,
      ipAddress: getClientIp(req),
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
