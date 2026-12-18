import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser();
  await clearSessionCookie();
  if (user) {
    await writeAuditLog({
      userId: user.id,
      action: "AUTH_LOGOUT",
      entityType: "User",
      entityId: user.id,
    });
  }
  return NextResponse.json({ ok: true });
}
