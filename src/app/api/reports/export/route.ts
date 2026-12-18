import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  getBalanceSheetReport,
  getCashFlowReport,
  getIncomeStatementReport,
} from "@/services/accounting/reports.service";
import { getGeneralLedger } from "@/services/accounting/ledger.service";
import { listJournals } from "@/services/accounting/journal.service";
import {
  buildBalanceSheetExcel,
  buildCashFlowExcel,
  buildIncomeStatementExcel,
  buildJournalsExcel,
  buildLedgerExcel,
} from "@/services/export/excel.service";
import {
  buildBalanceSheetPdf,
  buildCashFlowPdf,
  buildIncomeStatementPdf,
  buildJournalsPdf,
  buildLedgerPdf,
} from "@/services/export/pdf.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const sp = request.nextUrl.searchParams;
    const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
    const type = sp.get("type") || "income-statement";
    const now = new Date();
    const year = now.getUTCFullYear();
    const startDate = sp.get("startDate") || `${year}-01-01`;
    const endDate = sp.get("endDate") || now.toISOString().slice(0, 10);
    const asOfDate = sp.get("asOfDate") || endDate;

    const company = await prisma.companyProfile.findUnique({ where: { id: "default" } });
    const meta = {
      companyName: company?.name || "UMKM Indonesia",
      companyAddress: company?.address,
      printedBy: `${user.name} (${user.role})`,
    };

    let buffer: Buffer;
    let filename: string;

    if (type === "income-statement") {
      const report = await getIncomeStatementReport(startDate, endDate);
      buffer =
        format === "xlsx"
          ? await buildIncomeStatementExcel(report, meta)
          : buildIncomeStatementPdf(report, meta);
      filename = `laporan-laba-rugi-${startDate}-sd-${endDate}.${format}`;
    } else if (type === "balance-sheet") {
      const report = await getBalanceSheetReport(asOfDate);
      buffer =
        format === "xlsx"
          ? await buildBalanceSheetExcel(report, meta)
          : buildBalanceSheetPdf(report, meta);
      filename = `neraca-per-${asOfDate}.${format}`;
    } else if (type === "cash-flow") {
      const report = await getCashFlowReport(startDate, endDate);
      buffer =
        format === "xlsx"
          ? await buildCashFlowExcel(report, meta)
          : buildCashFlowPdf(report, meta);
      filename = `laporan-arus-kas-${startDate}-sd-${endDate}.${format}`;
    } else if (type === "ledger") {
      const accountId = sp.get("accountId");
      if (!accountId) {
        return NextResponse.json({ error: "accountId wajib diisi untuk export buku besar." }, { status: 400 });
      }
      const ledger = await getGeneralLedger({ accountId, startDate, endDate });
      buffer =
        format === "xlsx"
          ? await buildLedgerExcel(ledger, meta)
          : buildLedgerPdf(ledger, meta);
      filename = `buku-besar-${ledger.account.code}-${startDate}-sd-${endDate}.${format}`;
    } else if (type === "journals") {
      const journals = await listJournals({ startDate, endDate });
      buffer =
        format === "xlsx"
          ? await buildJournalsExcel(journals, meta)
          : buildJournalsPdf(journals, meta);
      filename = `jurnal-umum-${startDate}-sd-${endDate}.${format}`;
    } else {
      return NextResponse.json({ error: "Tipe export tidak dikenal." }, { status: 400 });
    }

    await writeAuditLog({
      userId: user.id,
      action: "EXPORT_REPORT",
      entityType: "Report",
      metadata: { type, format, startDate, endDate, asOfDate },
    });

    const contentType =
      format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/pdf";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
