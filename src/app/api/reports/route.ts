import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import {
  getBalanceSheetReport,
  getCashFlowReport,
  getIncomeStatementReport,
} from "@/services/accounting/reports.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const sp = request.nextUrl.searchParams;
    const type = sp.get("type") || "income-statement";
    const now = new Date();
    const year = now.getUTCFullYear();
    const startDate = sp.get("startDate") || `${year}-01-01`;
    const endDate = sp.get("endDate") || now.toISOString().slice(0, 10);
    const asOfDate = sp.get("asOfDate") || endDate;

    if (type === "income-statement") {
      const report = await getIncomeStatementReport(startDate, endDate);
      return NextResponse.json({ type, report });
    }
    if (type === "balance-sheet") {
      const report = await getBalanceSheetReport(asOfDate);
      return NextResponse.json({ type, report });
    }
    if (type === "cash-flow") {
      const report = await getCashFlowReport(startDate, endDate);
      return NextResponse.json({ type, report });
    }

    return NextResponse.json({ error: "Jenis laporan tidak dikenal." }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
