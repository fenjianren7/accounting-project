import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { createAccountSchema } from "@/lib/validators/schemas";
import { createAccount, listAccountsWithBalances } from "@/services/accounting/coa.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const includeInactive = request.nextUrl.searchParams.get("includeInactive") !== "false";
    const accounts = await listAccountsWithBalances(includeInactive);
    return NextResponse.json({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const body = await request.json();
    const parsed = createAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data akun tidak valid." },
        { status: 400 }
      );
    }
    const account = await createAccount(parsed.data, actor.id);
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
