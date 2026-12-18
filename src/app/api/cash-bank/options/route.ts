import { NextRequest, NextResponse } from "next/server";
import { CashBankKind } from "@prisma/client";
import { handleApiError, requireRole } from "@/lib/auth";
import { getCashBankOptions } from "@/services/accounting/cash-bank.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
    const kindParam = request.nextUrl.searchParams.get("kind");
    const kind: CashBankKind | undefined =
      kindParam === "CASH" || kindParam === "BANK" ? kindParam : undefined;
    const options = await getCashBankOptions(kind);
    return NextResponse.json(options);
  } catch (error) {
    return handleApiError(error);
  }
}
