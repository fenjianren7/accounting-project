import { describe, expect, it } from "vitest";
import {
  buildBalanceSheetExcel,
  buildCashFlowExcel,
  buildIncomeStatementExcel,
} from "@/services/export/excel.service";
import {
  buildBalanceSheetPdf,
  buildCashFlowPdf,
  buildIncomeStatementPdf,
} from "@/services/export/pdf.service";

const meta = {
  companyName: "CV Maju Bersama",
  printedBy: "Admin (ADMIN)",
};

const sampleIS = {
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  operatingRevenue: [{ accountId: "1", code: "4-1101", name: "Penjualan", amount: 55000000 }],
  totalOperatingRevenue: 55000000,
  costOfGoodsSold: [{ accountId: "2", code: "5-1101", name: "HPP", amount: 25000000 }],
  totalCostOfGoodsSold: 25000000,
  grossProfit: 30000000,
  operatingExpenses: [{ accountId: "3", code: "6-2101", name: "Beban Gaji", amount: 12000000 }],
  totalOperatingExpenses: 12000000,
  operatingProfit: 18000000,
  otherRevenue: [],
  totalOtherRevenue: 0,
  otherExpenses: [],
  totalOtherExpenses: 0,
  profitBeforeTax: 18000000,
  incomeTaxExpenses: [],
  totalIncomeTax: 0,
  netIncome: 18000000,
};

const sampleBS = {
  asOfDate: "2026-12-31",
  currentAssets: [{ accountId: "1", code: "1-1103", name: "Bank", amount: 100000000 }],
  totalCurrentAssets: 100000000,
  nonCurrentAssets: [],
  totalNonCurrentAssets: 0,
  totalAssets: 100000000,
  currentLiabilities: [{ accountId: "2", code: "2-1101", name: "Utang Usaha", amount: 20000000 }],
  totalCurrentLiabilities: 20000000,
  nonCurrentLiabilities: [],
  totalNonCurrentLiabilities: 0,
  totalLiabilities: 20000000,
  equityItems: [{ accountId: "3", code: "3-1101", name: "Modal", amount: 62000000 }],
  currentPeriodNetIncome: 18000000,
  totalEquity: 80000000,
  totalLiabilitiesAndEquity: 100000000,
  isBalanced: true,
};

const sampleCF = {
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  netIncome: 18000000,
  operatingAdjustments: [{ accountId: "2", code: "2-1101", name: "Perubahan Utang Usaha", amount: 20000000 }],
  netCashFromOperating: 38000000,
  investingActivities: [],
  netCashFromInvesting: 0,
  financingActivities: [{ accountId: "3", code: "3-1101", name: "Perubahan Modal", amount: 62000000 }],
  netCashFromFinancing: 62000000,
  netCashChange: 100000000,
  beginningCash: 0,
  endingCashCalculated: 100000000,
  endingCashActual: 100000000,
  isReconciled: true,
};

describe("PDF & Excel export generators", () => {
  it("generates valid PDF buffers with %PDF header", () => {
    const isPdf = buildIncomeStatementPdf(sampleIS, meta);
    const bsPdf = buildBalanceSheetPdf(sampleBS, meta);
    const cfPdf = buildCashFlowPdf(sampleCF, meta);

    expect(isPdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
    expect(bsPdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
    expect(cfPdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
  });

  it("generates valid XLSX buffers with PK zip header", async () => {
    const isXlsx = await buildIncomeStatementExcel(sampleIS, meta);
    const bsXlsx = await buildBalanceSheetExcel(sampleBS, meta);
    const cfXlsx = await buildCashFlowExcel(sampleCF, meta);

    expect(isXlsx.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(bsXlsx.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(cfXlsx.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});
