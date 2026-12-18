import ExcelJS from "exceljs";
import { formatDateID } from "@/lib/format";
import type {
  BalanceSheetReport,
  CashFlowReport,
  IncomeStatementReport,
} from "../accounting/report-calculator";
import type { GeneralLedgerResult } from "../accounting/ledger.service";
import type { JournalSummaryDTO } from "../accounting/journal.service";
import type { CashBankReportResult } from "../accounting/cash-bank-rules";

const IDR_NUM_FMT = '"Rp "#,##0;("Rp "#,##0);"-"';

export interface ExportMeta {
  companyName: string;
  companyAddress?: string | null;
  printedBy: string;
}

function addCompanyHeader(
  sheet: ExcelJS.Worksheet,
  meta: ExportMeta,
  title: string,
  subtitle: string,
  colCount: number
) {
  sheet.mergeCells(1, 1, 1, colCount);
  const r1 = sheet.getCell(1, 1);
  r1.value = meta.companyName;
  r1.font = { bold: true, size: 14, color: { argb: "FF0F172A" } };

  sheet.mergeCells(2, 1, 2, colCount);
  const r2 = sheet.getCell(2, 1);
  r2.value = title;
  r2.font = { bold: true, size: 12, color: { argb: "FF1E3A8A" } };

  sheet.mergeCells(3, 1, 3, colCount);
  const r3 = sheet.getCell(3, 1);
  r3.value = `${subtitle}  |  Dicetak oleh: ${meta.printedBy}`;
  r3.font = { size: 9, italic: true, color: { argb: "FF475569" } };

  sheet.addRow([]);
}

function styleTableHeader(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.alignment = { vertical: "middle" };
  });
  row.height = 22;
}

function styleTotalRow(row: ExcelJS.Row, isGrand = false) {
  row.eachCell((cell) => {
    cell.font = { bold: true, size: isGrand ? 11 : 10, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: isGrand ? "FFDBEAFE" : "FFF1F5F9" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: isGrand ? "double" : "thin", color: { argb: "FF475569" } },
    };
  });
  row.height = 20;
}

export async function buildIncomeStatementExcel(
  report: IncomeStatementReport,
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Laba Rugi");
  addCompanyHeader(
    sheet,
    meta,
    "LAPORAN LABA RUGI (PSAK)",
    `Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`,
    3
  );

  const header = sheet.addRow(["Kode Akun", "Keterangan", "Jumlah (IDR)"]);
  styleTableHeader(header);
  header.getCell(3).alignment = { horizontal: "right", vertical: "middle" };

  const addSection = (title: string, items: Array<{ code: string; name: string; amount: number }>, totalLabel: string, totalVal: number) => {
    const secRow = sheet.addRow(["", title, null]);
    secRow.getCell(2).font = { bold: true, color: { argb: "FF1E293B" } };
    for (const item of items) {
      const r = sheet.addRow([item.code, item.name, item.amount]);
      r.getCell(3).numFmt = IDR_NUM_FMT;
    }
    const tot = sheet.addRow(["", totalLabel, totalVal]);
    tot.getCell(3).numFmt = IDR_NUM_FMT;
    styleTotalRow(tot);
  };

  addSection("PENDAPATAN USAHA", report.operatingRevenue, "Total Pendapatan Usaha", report.totalOperatingRevenue);
  addSection("BEBAN POKOK PENJUALAN (HPP)", report.costOfGoodsSold, "Total Beban Pokok Penjualan", report.totalCostOfGoodsSold);

  const gp = sheet.addRow(["", "LABA KOTOR", report.grossProfit]);
  gp.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(gp);

  addSection("BEBAN OPERASIONAL", report.operatingExpenses, "Total Beban Operasional", report.totalOperatingExpenses);

  const op = sheet.addRow(["", "LABA USAHA (OPERASIONAL)", report.operatingProfit]);
  op.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(op);

  addSection("PENDAPATAN LAIN-LAIN", report.otherRevenue, "Total Pendapatan Lain-lain", report.totalOtherRevenue);
  addSection("BEBAN LAIN-LAIN", report.otherExpenses, "Total Beban Lain-lain", report.totalOtherExpenses);

  const pbt = sheet.addRow(["", "LABA SEBELUM PAJAK", report.profitBeforeTax]);
  pbt.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(pbt);

  addSection("BEBAN PAJAK PENGHASILAN", report.incomeTaxExpenses, "Total Beban Pajak", report.totalIncomeTax);

  const ni = sheet.addRow(["", "LABA BERSIH PERIODE BERJALAN", report.netIncome]);
  ni.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(ni, true);

  sheet.columns = [{ width: 16 }, { width: 46 }, { width: 24 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildBalanceSheetExcel(
  report: BalanceSheetReport,
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Neraca");
  addCompanyHeader(
    sheet,
    meta,
    "LAPORAN POSISI KEUANGAN (NERACA)",
    `Per Tanggal: ${formatDateID(report.asOfDate)}`,
    3
  );

  const header = sheet.addRow(["Kode Akun", "Nama Akun", "Saldo (IDR)"]);
  styleTableHeader(header);
  header.getCell(3).alignment = { horizontal: "right", vertical: "middle" };

  const addGroup = (title: string, items: Array<{ code: string; name: string; amount: number }>, totalLabel: string, totalVal: number, isGrand = false) => {
    const sec = sheet.addRow(["", title, null]);
    sec.getCell(2).font = { bold: true, color: { argb: "FF1E293B" } };
    for (const item of items) {
      const r = sheet.addRow([item.code, item.name, item.amount]);
      r.getCell(3).numFmt = IDR_NUM_FMT;
    }
    const tot = sheet.addRow(["", totalLabel, totalVal]);
    tot.getCell(3).numFmt = IDR_NUM_FMT;
    styleTotalRow(tot, isGrand);
  };

  addGroup("ASET LANCAR", report.currentAssets, "Total Aset Lancar", report.totalCurrentAssets);
  addGroup("ASET TIDAK LANCAR", report.nonCurrentAssets, "Total Aset Tidak Lancar", report.totalNonCurrentAssets);
  const ta = sheet.addRow(["", "TOTAL ASET", report.totalAssets]);
  ta.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(ta, true);

  sheet.addRow([]);
  addGroup("LIABILITAS JANGKA PENDEK", report.currentLiabilities, "Total Liabilitas Jangka Pendek", report.totalCurrentLiabilities);
  addGroup("LIABILITAS JANGKA PANJANG", report.nonCurrentLiabilities, "Total Liabilitas Jangka Panjang", report.totalNonCurrentLiabilities);
  const tl = sheet.addRow(["", "TOTAL LIABILITAS", report.totalLiabilities]);
  tl.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(tl);

  const eqItems = [
    ...report.equityItems,
    { code: "3-9999", name: "Laba (Rugi) Periode Berjalan", amount: report.currentPeriodNetIncome },
  ];
  addGroup("EKUITAS", eqItems, "TOTAL EKUITAS", report.totalEquity);

  const tle = sheet.addRow(["", "TOTAL LIABILITAS & EKUITAS", report.totalLiabilitiesAndEquity]);
  tle.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(tle, true);

  sheet.columns = [{ width: 16 }, { width: 46 }, { width: 24 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildCashFlowExcel(
  report: CashFlowReport,
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Arus Kas");
  addCompanyHeader(
    sheet,
    meta,
    "LAPORAN ARUS KAS (METODE TIDAK LANGSUNG - PSAK 2)",
    `Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`,
    3
  );

  const header = sheet.addRow(["Kode", "Keterangan Aktivitas", "Arus Kas (IDR)"]);
  styleTableHeader(header);
  header.getCell(3).alignment = { horizontal: "right", vertical: "middle" };

  const opHeader = sheet.addRow(["", "ARUS KAS DARI AKTIVITAS OPERASI", null]);
  opHeader.getCell(2).font = { bold: true };
  const niRow = sheet.addRow(["", "Laba Bersih Periode Berjalan", report.netIncome]);
  niRow.getCell(3).numFmt = IDR_NUM_FMT;
  for (const item of report.operatingAdjustments) {
    const r = sheet.addRow([item.code, item.name, item.amount]);
    r.getCell(3).numFmt = IDR_NUM_FMT;
  }
  const opTot = sheet.addRow(["", "Arus Kas Bersih dari Aktivitas Operasi", report.netCashFromOperating]);
  opTot.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(opTot);

  const invHeader = sheet.addRow(["", "ARUS KAS DARI AKTIVITAS INVESTASI", null]);
  invHeader.getCell(2).font = { bold: true };
  for (const item of report.investingActivities) {
    const r = sheet.addRow([item.code, item.name, item.amount]);
    r.getCell(3).numFmt = IDR_NUM_FMT;
  }
  const invTot = sheet.addRow(["", "Arus Kas Bersih dari Aktivitas Investasi", report.netCashFromInvesting]);
  invTot.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(invTot);

  const finHeader = sheet.addRow(["", "ARUS KAS DARI AKTIVITAS PENDANAAN", null]);
  finHeader.getCell(2).font = { bold: true };
  for (const item of report.financingActivities) {
    const r = sheet.addRow([item.code, item.name, item.amount]);
    r.getCell(3).numFmt = IDR_NUM_FMT;
  }
  const finTot = sheet.addRow(["", "Arus Kas Bersih dari Aktivitas Pendanaan", report.netCashFromFinancing]);
  finTot.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(finTot);

  sheet.addRow([]);
  const netRow = sheet.addRow(["", "Kenaikan (Penurunan) Kas Bersih", report.netCashChange]);
  netRow.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(netRow);

  const begRow = sheet.addRow(["", "Kas & Setara Kas Awal Periode", report.beginningCash]);
  begRow.getCell(3).numFmt = IDR_NUM_FMT;

  const endRow = sheet.addRow(["", "Kas & Setara Kas Akhir Periode", report.endingCashCalculated]);
  endRow.getCell(3).numFmt = IDR_NUM_FMT;
  styleTotalRow(endRow, true);

  sheet.columns = [{ width: 16 }, { width: 48 }, { width: 24 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildLedgerExcel(
  ledger: GeneralLedgerResult,
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Buku Besar");
  addCompanyHeader(
    sheet,
    meta,
    `BUKU BESAR: ${ledger.account.code} - ${ledger.account.name}`,
    `Periode: ${formatDateID(ledger.startDate)} s.d. ${formatDateID(ledger.endDate)}`,
    6
  );

  const header = sheet.addRow(["Tanggal", "No. Jurnal", "Referensi", "Keterangan", "Debit", "Kredit", "Saldo"]);
  styleTableHeader(header);
  [5, 6, 7].forEach((c) => (header.getCell(c).alignment = { horizontal: "right", vertical: "middle" }));

  const openRow = sheet.addRow(["", "", "", "Saldo Awal Periode", null, null, ledger.openingBalance]);
  openRow.getCell(7).numFmt = IDR_NUM_FMT;
  openRow.font = { italic: true, bold: true };

  for (const e of ledger.entries) {
    const r = sheet.addRow([
      formatDateID(e.date),
      e.entryNumber,
      e.reference ?? "-",
      e.lineDescription || e.journalDescription,
      e.debit,
      e.credit,
      e.runningBalance,
    ]);
    r.getCell(5).numFmt = IDR_NUM_FMT;
    r.getCell(6).numFmt = IDR_NUM_FMT;
    r.getCell(7).numFmt = IDR_NUM_FMT;
  }

  const closeRow = sheet.addRow([
    "",
    "",
    "",
    "Total Mutasi & Saldo Akhir",
    ledger.totalDebit,
    ledger.totalCredit,
    ledger.closingBalance,
  ]);
  [5, 6, 7].forEach((c) => (closeRow.getCell(c).numFmt = IDR_NUM_FMT));
  styleTotalRow(closeRow, true);

  sheet.columns = [
    { width: 14 },
    { width: 18 },
    { width: 16 },
    { width: 40 },
    { width: 18 },
    { width: 18 },
    { width: 20 },
  ];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildJournalsExcel(
  journals: JournalSummaryDTO[],
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Jurnal Umum");
  addCompanyHeader(
    sheet,
    meta,
    "DAFTAR JURNAL UMUM",
    `Total Transaksi: ${journals.length}`,
    7
  );

  const header = sheet.addRow(["Tanggal", "No. Jurnal", "Status", "Kode Akun", "Nama Akun", "Keterangan", "Debit", "Kredit"]);
  styleTableHeader(header);
  [7, 8].forEach((c) => (header.getCell(c).alignment = { horizontal: "right", vertical: "middle" }));

  for (const j of journals) {
    for (const l of j.lines) {
      const r = sheet.addRow([
        formatDateID(j.date),
        j.entryNumber,
        j.status,
        l.accountCode,
        l.accountName,
        l.description || j.description,
        l.debit,
        l.credit,
      ]);
      r.getCell(7).numFmt = IDR_NUM_FMT;
      r.getCell(8).numFmt = IDR_NUM_FMT;
    }
  }

  sheet.columns = [
    { width: 14 },
    { width: 18 },
    { width: 10 },
    { width: 12 },
    { width: 30 },
    { width: 38 },
    { width: 18 },
    { width: 18 },
  ];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildCashBankReportExcel(
  report: CashBankReportResult,
  meta: ExportMeta
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const titleKind = report.bookKind === "CASH" ? "BUKU KAS" : "BUKU BANK";
  const sheet = wb.addWorksheet(titleKind);
  addCompanyHeader(
    sheet,
    meta,
    `LAPORAN ${titleKind} (${report.periodLabel})`,
    `Akun: ${report.accountFilterLabel}  |  Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`,
    7
  );

  const header = sheet.addRow([
    "Tanggal",
    "No. Bukti / Jurnal",
    "Keterangan",
    "Akun Lawan",
    "Pemasukan",
    "Pengeluaran",
    "Saldo Berjalan",
  ]);
  styleTableHeader(header);
  [5, 6, 7].forEach((c) => (header.getCell(c).alignment = { horizontal: "right", vertical: "middle" }));

  const openRow = sheet.addRow([
    "",
    "",
    `Saldo Awal Sebelum ${formatDateID(report.startDate)}`,
    "",
    null,
    null,
    report.openingBalance,
  ]);
  openRow.getCell(7).numFmt = IDR_NUM_FMT;
  openRow.font = { italic: true, bold: true };

  for (const e of report.entries) {
    const refLabel = e.transactionNumber
      ? `${e.transactionNumber} (${e.entryNumber})`
      : e.entryNumber;
    const r = sheet.addRow([
      formatDateID(e.date),
      refLabel,
      e.status === "REVERSAL" ? `[JURNAL PEMBALIK] ${e.description}` : e.description,
      e.counterAccountLabel,
      e.cashIn,
      e.cashOut,
      e.runningBalance,
    ]);
    r.getCell(5).numFmt = IDR_NUM_FMT;
    r.getCell(6).numFmt = IDR_NUM_FMT;
    r.getCell(7).numFmt = IDR_NUM_FMT;
  }

  const closeRow = sheet.addRow([
    "",
    "",
    "Total Pemasukan, Pengeluaran & Saldo Akhir",
    "",
    report.totalCashIn,
    report.totalCashOut,
    report.closingBalance,
  ]);
  [5, 6, 7].forEach((c) => (closeRow.getCell(c).numFmt = IDR_NUM_FMT));
  styleTotalRow(closeRow, true);

  sheet.columns = [
    { width: 14 },
    { width: 26 },
    { width: 38 },
    { width: 30 },
    { width: 18 },
    { width: 18 },
    { width: 20 },
  ];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
