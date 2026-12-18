import { jsPDF } from "jspdf";
import autoTable, { RowInput } from "jspdf-autotable";
import { formatDateID, formatIDR } from "@/lib/format";
import type {
  BalanceSheetReport,
  CashFlowReport,
  IncomeStatementReport,
} from "../accounting/report-calculator";
import type { GeneralLedgerResult } from "../accounting/ledger.service";
import type { JournalSummaryDTO } from "../accounting/journal.service";
import type { CashBankReportResult } from "../accounting/cash-bank-rules";
import type { ExportMeta } from "./excel.service";

function createPdfDoc(meta: ExportMeta, title: string, subtitle: string): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(meta.companyName, 14, 15);

  doc.setFontSize(11);
  doc.setTextColor(30, 58, 138);
  doc.text(title, 14, 22);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${subtitle}  |  Dicetak oleh: ${meta.printedBy}`, 14, 28);
  doc.setTextColor(15, 23, 42);
  return doc;
}

function finalizePdf(doc: jsPDF): Buffer {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      doc.internal.pageSize.getWidth() - 36,
      doc.internal.pageSize.getHeight() - 8
    );
  }
  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}

const sectionRow = (label: string): RowInput => [
  { content: label, colSpan: 3, styles: { fontStyle: "bold", fillColor: [241, 245, 249] } },
];

const totalRow = (label: string, amount: number, isGrand = false): RowInput => [
  "",
  {
    content: label,
    styles: {
      fontStyle: "bold",
      fillColor: isGrand ? [219, 234, 254] : [248, 250, 252],
    },
  },
  {
    content: formatIDR(amount),
    styles: {
      halign: "right",
      fontStyle: "bold",
      fillColor: isGrand ? [219, 234, 254] : [248, 250, 252],
    },
  },
];

export function buildIncomeStatementPdf(
  report: IncomeStatementReport,
  meta: ExportMeta
): Buffer {
  const doc = createPdfDoc(
    meta,
    "LAPORAN LABA RUGI (PSAK)",
    `Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`
  );

  const body: RowInput[] = [];
  const pushItems = (items: Array<{ code: string; name: string; amount: number }>) => {
    for (const i of items) {
      body.push([i.code, i.name, { content: formatIDR(i.amount), styles: { halign: "right" } }]);
    }
  };

  body.push(sectionRow("PENDAPATAN USAHA"));
  pushItems(report.operatingRevenue);
  body.push(totalRow("Total Pendapatan Usaha", report.totalOperatingRevenue));

  body.push(sectionRow("BEBAN POKOK PENJUALAN (HPP)"));
  pushItems(report.costOfGoodsSold);
  body.push(totalRow("Total Beban Pokok Penjualan", report.totalCostOfGoodsSold));
  body.push(totalRow("LABA KOTOR", report.grossProfit));

  body.push(sectionRow("BEBAN OPERASIONAL"));
  pushItems(report.operatingExpenses);
  body.push(totalRow("Total Beban Operasional", report.totalOperatingExpenses));
  body.push(totalRow("LABA USAHA (OPERASIONAL)", report.operatingProfit));

  body.push(sectionRow("PENDAPATAN & BEBAN LAIN-LAIN"));
  pushItems(report.otherRevenue);
  pushItems(report.otherExpenses);
  body.push(totalRow("LABA SEBELUM PAJAK", report.profitBeforeTax));

  body.push(sectionRow("BEBAN PAJAK PENGHASILAN"));
  pushItems(report.incomeTaxExpenses);
  body.push(totalRow("LABA BERSIH PERIODE BERJALAN", report.netIncome, true));

  autoTable(doc, {
    startY: 33,
    head: [["Kode", "Keterangan", "Jumlah (IDR)"]],
    body,
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 0: { cellWidth: 26 }, 2: { cellWidth: 46, halign: "right" } },
  });

  return finalizePdf(doc);
}

export function buildBalanceSheetPdf(
  report: BalanceSheetReport,
  meta: ExportMeta
): Buffer {
  const doc = createPdfDoc(
    meta,
    "LAPORAN POSISI KEUANGAN (NERACA)",
    `Per Tanggal: ${formatDateID(report.asOfDate)}`
  );

  const body: RowInput[] = [];
  const pushItems = (items: Array<{ code: string; name: string; amount: number }>) => {
    for (const i of items) {
      body.push([i.code, i.name, { content: formatIDR(i.amount), styles: { halign: "right" } }]);
    }
  };

  body.push(sectionRow("ASET LANCAR"));
  pushItems(report.currentAssets);
  body.push(totalRow("Total Aset Lancar", report.totalCurrentAssets));

  body.push(sectionRow("ASET TIDAK LANCAR"));
  pushItems(report.nonCurrentAssets);
  body.push(totalRow("Total Aset Tidak Lancar", report.totalNonCurrentAssets));
  body.push(totalRow("TOTAL ASET", report.totalAssets, true));

  body.push(sectionRow("LIABILITAS JANGKA PENDEK"));
  pushItems(report.currentLiabilities);
  body.push(totalRow("Total Liabilitas Jangka Pendek", report.totalCurrentLiabilities));

  body.push(sectionRow("LIABILITAS JANGKA PANJANG"));
  pushItems(report.nonCurrentLiabilities);
  body.push(totalRow("Total Liabilitas Jangka Panjang", report.totalNonCurrentLiabilities));
  body.push(totalRow("TOTAL LIABILITAS", report.totalLiabilities));

  body.push(sectionRow("EKUITAS"));
  pushItems(report.equityItems);
  body.push([
    "3-9999",
    "Laba (Rugi) Periode Berjalan",
    { content: formatIDR(report.currentPeriodNetIncome), styles: { halign: "right" } },
  ]);
  body.push(totalRow("TOTAL EKUITAS", report.totalEquity));
  body.push(totalRow("TOTAL LIABILITAS & EKUITAS", report.totalLiabilitiesAndEquity, true));

  autoTable(doc, {
    startY: 33,
    head: [["Kode", "Nama Akun", "Saldo (IDR)"]],
    body,
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 0: { cellWidth: 26 }, 2: { cellWidth: 46, halign: "right" } },
  });

  return finalizePdf(doc);
}

export function buildCashFlowPdf(report: CashFlowReport, meta: ExportMeta): Buffer {
  const doc = createPdfDoc(
    meta,
    "LAPORAN ARUS KAS (METODE TIDAK LANGSUNG - PSAK 2)",
    `Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`
  );

  const body: RowInput[] = [];
  const pushItems = (items: Array<{ code: string; name: string; amount: number }>) => {
    for (const i of items) {
      body.push([i.code, i.name, { content: formatIDR(i.amount), styles: { halign: "right" } }]);
    }
  };

  body.push(sectionRow("ARUS KAS DARI AKTIVITAS OPERASI"));
  body.push([
    "",
    "Laba Bersih Periode Berjalan",
    { content: formatIDR(report.netIncome), styles: { halign: "right" } },
  ]);
  pushItems(report.operatingAdjustments);
  body.push(totalRow("Arus Kas Bersih dari Aktivitas Operasi", report.netCashFromOperating));

  body.push(sectionRow("ARUS KAS DARI AKTIVITAS INVESTASI"));
  pushItems(report.investingActivities);
  body.push(totalRow("Arus Kas Bersih dari Aktivitas Investasi", report.netCashFromInvesting));

  body.push(sectionRow("ARUS KAS DARI AKTIVITAS PENDANAAN"));
  pushItems(report.financingActivities);
  body.push(totalRow("Arus Kas Bersih dari Aktivitas Pendanaan", report.netCashFromFinancing));

  body.push(totalRow("Kenaikan (Penurunan) Kas Bersih", report.netCashChange));
  body.push([
    "",
    "Kas & Setara Kas Awal Periode",
    { content: formatIDR(report.beginningCash), styles: { halign: "right" } },
  ]);
  body.push(totalRow("Kas & Setara Kas Akhir Periode", report.endingCashCalculated, true));

  autoTable(doc, {
    startY: 33,
    head: [["Kode", "Keterangan Aktivitas", "Arus Kas (IDR)"]],
    body,
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 0: { cellWidth: 26 }, 2: { cellWidth: 46, halign: "right" } },
  });

  return finalizePdf(doc);
}

export function buildLedgerPdf(ledger: GeneralLedgerResult, meta: ExportMeta): Buffer {
  const doc = createPdfDoc(
    meta,
    `BUKU BESAR: ${ledger.account.code} - ${ledger.account.name}`,
    `Periode: ${formatDateID(ledger.startDate)} s.d. ${formatDateID(ledger.endDate)}`
  );

  const body: RowInput[] = [
    [
      "",
      "",
      { content: "Saldo Awal Periode", styles: { fontStyle: "italic" } },
      "",
      "",
      { content: formatIDR(ledger.openingBalance), styles: { halign: "right", fontStyle: "bold" } },
    ],
    ...ledger.entries.map((e) => [
      formatDateID(e.date),
      e.entryNumber,
      e.lineDescription || e.journalDescription,
      { content: formatIDR(e.debit), styles: { halign: "right" } },
      { content: formatIDR(e.credit), styles: { halign: "right" } },
      { content: formatIDR(e.runningBalance), styles: { halign: "right" } },
    ]) as RowInput[],
    [
      "",
      "",
      { content: "Total Mutasi & Saldo Akhir", styles: { fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: formatIDR(ledger.totalDebit), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: formatIDR(ledger.totalCredit), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: formatIDR(ledger.closingBalance), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
    ],
  ];

  autoTable(doc, {
    startY: 33,
    head: [["Tanggal", "No. Jurnal", "Keterangan", "Debit", "Kredit", "Saldo"]],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  return finalizePdf(doc);
}

export function buildJournalsPdf(journals: JournalSummaryDTO[], meta: ExportMeta): Buffer {
  const doc = createPdfDoc(meta, "DAFTAR JURNAL UMUM", `Total Jurnal: ${journals.length}`);
  const body: RowInput[] = [];

  for (const j of journals) {
    for (const l of j.lines) {
      body.push([
        formatDateID(j.date),
        j.entryNumber,
        j.status,
        `${l.accountCode} ${l.accountName}`,
        l.description || j.description,
        { content: formatIDR(l.debit), styles: { halign: "right" } },
        { content: formatIDR(l.credit), styles: { halign: "right" } },
      ]);
    }
  }

  autoTable(doc, {
    startY: 33,
    head: [["Tanggal", "No. Jurnal", "Status", "Akun", "Keterangan", "Debit", "Kredit"]],
    body,
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  return finalizePdf(doc);
}

export function buildCashBankReportPdf(
  report: CashBankReportResult,
  meta: ExportMeta
): Buffer {
  const titleKind = report.bookKind === "CASH" ? "BUKU KAS" : "BUKU BANK";
  const doc = createPdfDoc(
    meta,
    `LAPORAN ${titleKind} (${report.periodLabel})`,
    `Akun: ${report.accountFilterLabel}  |  Periode: ${formatDateID(report.startDate)} s.d. ${formatDateID(report.endDate)}`
  );

  const body: RowInput[] = [
    [
      "",
      "",
      { content: `Saldo Awal Sebelum ${formatDateID(report.startDate)}`, styles: { fontStyle: "italic" } },
      "",
      "",
      "",
      { content: formatIDR(report.openingBalance), styles: { halign: "right", fontStyle: "bold" } },
    ],
    ...report.entries.map((e) => [
      formatDateID(e.date),
      e.transactionNumber ? `${e.transactionNumber}\n${e.entryNumber}` : e.entryNumber,
      e.status === "REVERSAL" ? `[JURNAL PEMBALIK] ${e.description}` : e.description,
      e.counterAccountLabel,
      { content: e.cashIn > 0 ? formatIDR(e.cashIn) : "-", styles: { halign: "right" } },
      { content: e.cashOut > 0 ? formatIDR(e.cashOut) : "-", styles: { halign: "right" } },
      { content: formatIDR(e.runningBalance), styles: { halign: "right" } },
    ]) as RowInput[],
    [
      "",
      "",
      { content: "Total & Saldo Akhir Periode", styles: { fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: "", styles: { fillColor: [219, 234, 254] } },
      { content: formatIDR(report.totalCashIn), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: formatIDR(report.totalCashOut), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
      { content: formatIDR(report.closingBalance), styles: { halign: "right", fontStyle: "bold", fillColor: [219, 234, 254] } },
    ],
  ];

  autoTable(doc, {
    startY: 33,
    head: [["Tanggal", "No. Bukti/Jurnal", "Keterangan", "Akun Lawan", "Pemasukan", "Pengeluaran", "Saldo"]],
    body,
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  return finalizePdf(doc);
}
