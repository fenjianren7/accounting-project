import { NextRequest, NextResponse } from "next/server";
import { CashBankKind } from "@prisma/client";
import { handleApiError, requireRole } from "@/lib/auth";
import { getCashBankReport } from "@/services/accounting/cash-bank.service";
import type { CashBankPeriodMode } from "@/services/accounting/cash-bank-rules";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
    const sp = request.nextUrl.searchParams;
    const kindParam = sp.get("kind");
    if (kindParam !== "CASH" && kindParam !== "BANK") {
      return NextResponse.json(
        { error: "Parameter kind harus CASH atau BANK." },
        { status: 400 }
      );
    }

    const modeParam = sp.get("mode");
    const mode: CashBankPeriodMode =
      modeParam === "daily" || modeParam === "weekly" || modeParam === "monthly"
        ? modeParam
        : "daily";

    const report = await getCashBankReport({
      bookKind: kindParam as CashBankKind,
      mode,
      cashBankAccountId: sp.get("cashBankAccountId") || undefined,
      date: sp.get("date") || undefined,
      weekStart: sp.get("weekStart") || undefined,
      month: sp.get("month") ? Number(sp.get("month")) : undefined,
      year: sp.get("year") ? Number(sp.get("year")) : undefined,
    });

    return NextResponse.json({ report });
  } catch (error) {
    return handleApiError(error);
  }
}
