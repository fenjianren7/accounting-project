import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { getGeneralLedger } from "@/services/accounting/ledger.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const sp = request.nextUrl.searchParams;
    const accountId = sp.get("accountId");
    const now = new Date();
    const year = now.getUTCFullYear();
    const startDate = sp.get("startDate") || `${year}-01-01`;
    const endDate = sp.get("endDate") || now.toISOString().slice(0, 10);

    if (!accountId) {
      return NextResponse.json(
        { error: "Parameter accountId wajib diisi." },
        { status: 400 }
      );
    }

    const ledger = await getGeneralLedger({ accountId, startDate, endDate });
    return NextResponse.json({ ledger });
  } catch (error) {
    return handleApiError(error);
  }
}
