import { describe, expect, it } from "vitest";
import { toCents, centsToFixed, centsToNumber } from "@/lib/money";
import {
  computeNormalDeltaCents,
  DomainError,
  validateJournalLines,
} from "@/services/accounting/rules";
import {
  AccountMovementCents,
  calculateBalanceSheet,
  calculateCashFlowStatement,
  calculateIncomeStatement,
  ReportAccountMeta,
} from "@/services/accounting/report-calculator";

describe("Monetary BigInt cents precision", () => {
  it("avoids IEEE-754 floating point drift", () => {
    const a = toCents("0.10");
    const b = toCents("0.20");
    expect(a + b).toBe(30n);
    expect(centsToFixed(a + b)).toBe("0.30");
    expect(centsToNumber(toCents("150000000.75"))).toBe(150000000.75);
  });
});

describe("Double-entry journal validation", () => {
  it("accepts balanced multi-line journals", () => {
    const res = validateJournalLines([
      { accountId: "cash", debit: "40000000", credit: 0 },
      { accountId: "ar", debit: "15000000", credit: 0 },
      { accountId: "sales", debit: 0, credit: "55000000" },
    ]);
    expect(res.totalDebitCents).toBe(5500000000n);
    expect(res.totalCreditCents).toBe(5500000000n);
  });

  it("rejects unbalanced journals", () => {
    expect(() =>
      validateJournalLines([
        { accountId: "cash", debit: 100000, credit: 0 },
        { accountId: "sales", debit: 0, credit: 95000 },
      ])
    ).toThrowError(DomainError);
  });

  it("rejects single line with both debit and credit", () => {
    expect(() =>
      validateJournalLines([
        { accountId: "cash", debit: 10000, credit: 5000 },
        { accountId: "sales", debit: 0, credit: 5000 },
      ])
    ).toThrowError(DomainError);
  });

  it("rejects fewer than 2 lines or negative amounts", () => {
    expect(() =>
      validateJournalLines([{ accountId: "cash", debit: 10000, credit: 0 }])
    ).toThrowError(DomainError);

    expect(() =>
      validateJournalLines([
        { accountId: "cash", debit: -100, credit: 0 },
        { accountId: "sales", debit: 0, credit: -100 },
      ])
    ).toThrowError(DomainError);
  });

  it("computes normal balance delta accurately", () => {
    expect(computeNormalDeltaCents("DEBIT", 50000n, 15000n)).toBe(35000n);
    expect(computeNormalDeltaCents("CREDIT", 10000n, 45000n)).toBe(35000n);
  });
});

describe("PSAK Financial Statements & Cash Flow Reconciliation", () => {
  const accounts: ReportAccountMeta[] = [
    {
      id: "cash",
      code: "1-1103",
      name: "Bank Operasional",
      type: "ASSET",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: true,
      cashFlowCategory: "NONE",
    },
    {
      id: "ar",
      code: "1-1201",
      name: "Piutang Usaha",
      type: "ASSET",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "OPERATING",
    },
    {
      id: "inv",
      code: "1-1301",
      name: "Persediaan Barang",
      type: "ASSET",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "OPERATING",
    },
    {
      id: "equip",
      code: "1-2103",
      name: "Peralatan",
      type: "ASSET",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "INVESTING",
    },
    {
      id: "accum",
      code: "1-2202",
      name: "Akumulasi Penyusutan Peralatan",
      type: "ASSET",
      normalBalance: "CREDIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "OPERATING",
    },
    {
      id: "ap",
      code: "2-1101",
      name: "Utang Usaha",
      type: "LIABILITY",
      normalBalance: "CREDIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "OPERATING",
    },
    {
      id: "capital",
      code: "3-1101",
      name: "Modal Pemilik",
      type: "EQUITY",
      normalBalance: "CREDIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "FINANCING",
    },
    {
      id: "prive",
      code: "3-3101",
      name: "Prive",
      type: "EQUITY",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "FINANCING",
    },
    {
      id: "sales",
      code: "4-1101",
      name: "Penjualan Barang",
      type: "REVENUE",
      normalBalance: "CREDIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "NONE",
    },
    {
      id: "sales_return",
      code: "4-1201",
      name: "Retur Penjualan",
      type: "REVENUE",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "NONE",
    },
    {
      id: "cogs",
      code: "5-1101",
      name: "HPP",
      type: "EXPENSE",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "NONE",
    },
    {
      id: "salary",
      code: "6-2101",
      name: "Beban Gaji",
      type: "EXPENSE",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "NONE",
    },
    {
      id: "depreciation",
      code: "6-2105",
      name: "Beban Penyusutan",
      type: "EXPENSE",
      normalBalance: "DEBIT",
      isHeader: false,
      isCashAccount: false,
      cashFlowCategory: "NONE",
    },
  ];

  // Scenario:
  // Prior period ending: Cash 100M, Capital 100M
  const beginningMovements: AccountMovementCents[] = [
    { accountId: "cash", debitCents: toCents("100000000"), creditCents: 0n },
    { accountId: "capital", debitCents: 0n, creditCents: toCents("100000000") },
  ];

  // Current period balanced transactions:
  // 1. Buy equipment cash 20M
  // 2. Buy inventory on credit 30M
  // 3. Sale 50M (35M cash, 15M AR), Sales return cash 2M, COGS 20M (reduce inventory 20M)
  // 4. Pay salary 10M cash, Depreciation 1M (accum 1M), Owner Prive 3M cash
  const periodMovements: AccountMovementCents[] = [
    { accountId: "cash", debitCents: toCents("35000000"), creditCents: toCents("35000000") }, // +35 -20 -2 -10 -3 = 0 net change!
    { accountId: "equip", debitCents: toCents("20000000"), creditCents: 0n },
    { accountId: "inv", debitCents: toCents("30000000"), creditCents: toCents("20000000") },
    { accountId: "ap", debitCents: 0n, creditCents: toCents("30000000") },
    { accountId: "ar", debitCents: toCents("15000000"), creditCents: 0n },
    { accountId: "sales", debitCents: 0n, creditCents: toCents("50000000") },
    { accountId: "sales_return", debitCents: toCents("2000000"), creditCents: 0n },
    { accountId: "cogs", debitCents: toCents("20000000"), creditCents: 0n },
    { accountId: "salary", debitCents: toCents("10000000"), creditCents: 0n },
    { accountId: "depreciation", debitCents: toCents("1000000"), creditCents: 0n },
    { accountId: "accum", debitCents: 0n, creditCents: toCents("1000000") },
    { accountId: "prive", debitCents: toCents("3000000"), creditCents: 0n },
  ];

  const cumulativeMovements: AccountMovementCents[] = [...beginningMovements, ...periodMovements];

  it("calculates Income Statement with contra-revenue and HPP accurately", () => {
    const is = calculateIncomeStatement(accounts, periodMovements, "2026-12-01", "2026-12-31");
    expect(is.totalOperatingRevenue).toBe(48000000); // 50M - 2M return
    expect(is.totalCostOfGoodsSold).toBe(20000000);
    expect(is.grossProfit).toBe(28000000);
    expect(is.totalOperatingExpenses).toBe(11000000); // 10M salary + 1M dep
    expect(is.netIncome).toBe(17000000);
  });

  it("balances the Balance Sheet including contra-assets and Prive", () => {
    const bs = calculateBalanceSheet(accounts, cumulativeMovements, "2026-12-31");
    expect(bs.totalCurrentAssets).toBe(125000000); // 100M cash + 15M AR + 10M Inv
    expect(bs.totalNonCurrentAssets).toBe(19000000); // 20M equip - 1M accum
    expect(bs.totalAssets).toBe(144000000);
    expect(bs.totalLiabilities).toBe(30000000);
    expect(bs.currentPeriodNetIncome).toBe(17000000);
    expect(bs.totalEquity).toBe(114000000); // 100M capital - 3M prive + 17M netIncome
    expect(bs.isBalanced).toBe(true);
  });

  it("reconciles Indirect Cash Flow Statement with actual beginning and ending cash", () => {
    const cf = calculateCashFlowStatement(
      accounts,
      beginningMovements,
      periodMovements,
      "2026-12-01",
      "2026-12-31"
    );
    expect(cf.netIncome).toBe(17000000);
    // Operating: 17M + 1M dep - 15M AR - 10M Inv + 30M AP = 23M
    expect(cf.netCashFromOperating).toBe(23000000);
    // Investing: -20M equip
    expect(cf.netCashFromInvesting).toBe(-20000000);
    // Financing: -3M prive
    expect(cf.netCashFromFinancing).toBe(-3000000);
    expect(cf.netCashChange).toBe(0);
    expect(cf.beginningCash).toBe(100000000);
    expect(cf.endingCashCalculated).toBe(100000000);
    expect(cf.endingCashActual).toBe(100000000);
    expect(cf.isReconciled).toBe(true);
  });
});
