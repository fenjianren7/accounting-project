import { describe, expect, it } from "vitest";
import { toCents } from "@/lib/money";
import { DomainError } from "@/services/accounting/rules";
import {
  buildCashBankJournalLines,
  buildReversalJournalLines,
  calculateCashBankReport,
  resolveCashBankReportRange,
} from "@/services/accounting/cash-bank-rules";
import { buildCashBankReportExcel } from "@/services/export/excel.service";
import { buildCashBankReportPdf } from "@/services/export/pdf.service";

describe("Cash & Bank automatic double-entry journal rules", () => {
  it("creates Debit Cash / Credit Counter for Cash IN", () => {
    const res = buildCashBankJournalLines({
      bookKind: "CASH",
      direction: "IN",
      cashBankAccountId: "acc_kas",
      counterAccountId: "acc_sales",
      amount: "500000",
      description: "Penjualan tunai",
    });

    expect(res.amountCents).toBe(50000000n);
    expect(res.lines).toHaveLength(2);
    expect(res.lines[0]).toMatchObject({
      accountId: "acc_kas",
      debitCents: 50000000n,
      creditCents: 0n,
    });
    expect(res.lines[1]).toMatchObject({
      accountId: "acc_sales",
      debitCents: 0n,
      creditCents: 50000000n,
    });
  });

  it("creates Debit Counter / Credit Cash for Cash OUT", () => {
    const res = buildCashBankJournalLines({
      bookKind: "CASH",
      direction: "OUT",
      cashBankAccountId: "acc_kas",
      counterAccountId: "acc_atk",
      amount: 125000.5,
      description: "Beli kertas & tinta",
    });

    expect(res.lines[0]).toMatchObject({
      accountId: "acc_atk",
      debitCents: 12500050n,
      creditCents: 0n,
    });
    expect(res.lines[1]).toMatchObject({
      accountId: "acc_kas",
      debitCents: 0n,
      creditCents: 12500050n,
    });
  });

  it("creates balanced Bank IN and Bank OUT lines", () => {
    const bankIn = buildCashBankJournalLines({
      bookKind: "BANK",
      direction: "IN",
      cashBankAccountId: "acc_bank",
      counterAccountId: "acc_piutang",
      amount: 1500000,
      description: "Pelunasan piutang transfer",
    });
    expect(bankIn.lines[0].accountId).toBe("acc_bank");
    expect(bankIn.lines[0].debitCents).toBe(150000000n);
    expect(bankIn.lines[1].creditCents).toBe(150000000n);

    const bankOut = buildCashBankJournalLines({
      bookKind: "BANK",
      direction: "OUT",
      cashBankAccountId: "acc_bank",
      counterAccountId: "acc_utang",
      amount: 750000,
      description: "Bayar supplier via transfer",
    });
    expect(bankOut.lines[0].accountId).toBe("acc_utang");
    expect(bankOut.lines[0].debitCents).toBe(75000000n);
    expect(bankOut.lines[1].accountId).toBe("acc_bank");
    expect(bankOut.lines[1].creditCents).toBe(75000000n);
  });

  it("rejects zero/negative amounts and identical Cash/Bank & Counter account", () => {
    expect(() =>
      buildCashBankJournalLines({
        bookKind: "CASH",
        direction: "IN",
        cashBankAccountId: "acc_kas",
        counterAccountId: "acc_sales",
        amount: 0,
        description: "Nominal nol",
      })
    ).toThrowError(DomainError);

    expect(() =>
      buildCashBankJournalLines({
        bookKind: "BANK",
        direction: "OUT",
        cashBankAccountId: "acc_bank",
        counterAccountId: "acc_bank",
        amount: 10000,
        description: "Akun sama",
      })
    ).toThrowError(DomainError);
  });

  it("swaps debit and credit accurately on reversal entry", () => {
    const rev = buildReversalJournalLines(
      [
        { accountId: "acc_kas", description: "Pemasukan", debit: "200000.00", credit: "0.00" },
        { accountId: "acc_sales", description: "Penjualan", debit: "0.00", credit: "200000.00" },
      ],
      "JU-202612-0010"
    );

    expect(rev[0]).toMatchObject({
      accountId: "acc_kas",
      debitCents: 0n,
      creditCents: 20000000n,
    });
    expect(rev[1]).toMatchObject({
      accountId: "acc_sales",
      debitCents: 20000000n,
      creditCents: 0n,
    });
  });
});

describe("Cash & Bank report ranges, running balance, and exports", () => {
  it("resolves daily, 7-day weekly, and monthly date ranges", () => {
    expect(resolveCashBankReportRange("daily", { date: "2026-12-18" })).toMatchObject({
      startDate: "2026-12-18",
      endDate: "2026-12-18",
    });

    expect(resolveCashBankReportRange("weekly", { weekStart: "2026-12-14" })).toMatchObject({
      startDate: "2026-12-14",
      endDate: "2026-12-20",
    });

    expect(resolveCashBankReportRange("monthly", { month: 2, year: 2024 })).toMatchObject({
      startDate: "2024-02-01",
      endDate: "2024-02-29",
    });
  });

  it("computes opening balance, running balance, totals, and closing balance", () => {
    const report = calculateCashBankReport({
      bookKind: "CASH",
      mode: "monthly",
      periodLabel: "Bulanan (12/2026)",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      accountFilterLabel: "1-1101 - Kas Besar",
      openingBalanceCents: toCents("1000000"),
      lines: [
        {
          id: "1",
          date: "2026-12-05",
          transactionNumber: "KK-202612-0001",
          entryNumber: "JU-202612-0006",
          reference: "NOTA-01",
          description: "Penjualan tunai",
          counterAccountLabel: "4-1101 - Penjualan Barang Dagang",
          cashBankAccountLabel: "1-1101 - Kas Besar",
          debitCents: toCents("750000"),
          creditCents: 0n,
          status: "POSTED",
        },
        {
          id: "2",
          date: "2026-12-06",
          transactionNumber: "KK-202612-0002",
          entryNumber: "JU-202612-0007",
          reference: null,
          description: "Beli perlengkapan",
          counterAccountLabel: "6-2104 - Beban Perlengkapan & ATK",
          cashBankAccountLabel: "1-1101 - Kas Besar",
          debitCents: 0n,
          creditCents: toCents("250000"),
          status: "POSTED",
        },
      ],
    });

    expect(report.openingBalance).toBe(1000000);
    expect(report.totalCashIn).toBe(750000);
    expect(report.totalCashOut).toBe(250000);
    expect(report.entries[0].runningBalance).toBe(1750000);
    expect(report.entries[1].runningBalance).toBe(1500000);
    expect(report.closingBalance).toBe(1500000);
  });

  it("exports Cash/Bank report to valid PDF and XLSX buffers", async () => {
    const sample = calculateCashBankReport({
      bookKind: "BANK",
      mode: "daily",
      periodLabel: "Harian (2026-12-18)",
      startDate: "2026-12-18",
      endDate: "2026-12-18",
      accountFilterLabel: "1-1103 - Bank Operasional Utama",
      openingBalanceCents: toCents("5000000"),
      lines: [],
    });
    const meta = { companyName: "CV Maju Bersama", printedBy: "Kasir (KASIR)" };

    const pdf = buildCashBankReportPdf(sample, meta);
    const xlsx = await buildCashBankReportExcel(sample, meta);

    expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
    expect(xlsx.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});
