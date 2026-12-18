import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { getDashboardSummary } from "@/services/accounting/reports.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const sp = request.nextUrl.searchParams;
    const now = new Date();
    const year = now.getUTCFullYear();
    const startDate = sp.get("startDate") || `${year}-01-01`;
    const endDate = sp.get("endDate") || now.toISOString().slice(0, 10);

    const summary = await getDashboardSummary(startDate, endDate);
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
