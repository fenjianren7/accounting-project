import { NextRequest, NextResponse } from "next/server";
import { CashBankKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getCashBankReport } from "@/services/accounting/cash-bank.service";
import type { CashBankPeriodMode } from "@/services/accounting/cash-bank-rules";
import { buildCashBankReportExcel } from "@/services/export/excel.service";
import { buildCashBankReportPdf } from "@/services/export/pdf.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
    const sp = request.nextUrl.searchParams;
    const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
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

    const company = await prisma.companyProfile.findUnique({ where: { id: "default" } });
    const meta = {
      companyName: company?.name || "UMKM Indonesia",
      companyAddress: company?.address,
      printedBy: `${user.name} (${user.role})`,
    };

    const buffer =
      format === "xlsx"
        ? await buildCashBankReportExcel(report, meta)
        : buildCashBankReportPdf(report, meta);

    const kindSlug = kindParam === "CASH" ? "buku-kas" : "buku-bank";
    const filename = `laporan-${kindSlug}-${report.startDate}-sd-${report.endDate}.${format}`;

    await writeAuditLog({
      userId: user.id,
      action: "EXPORT_CASH_BANK_REPORT",
      entityType: "Report",
      metadata: { kind: kindParam, mode, format, startDate: report.startDate, endDate: report.endDate },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
