import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateAccountSchema } from "@/lib/validators/schemas";
import { updateAccount } from "@/services/accounting/coa.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan akun tidak valid." },
        { status: 400 }
      );
    }
    const account = await updateAccount(id, parsed.data, actor.id);
    return NextResponse.json({ account });
  } catch (error) {
    return handleApiError(error);
  }
}
