import { AccountType, CashFlowCategory, NormalBalance } from "@prisma/client";
import { centsToNumber } from "@/lib/money";
import {
  computeCashFlowMovementCents,
  computeNormalDeltaCents,
  computeSectionSignedCents,
  resolveEffectiveCashFlowCategory,
} from "./rules";

export interface ReportAccountMeta {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  normalBalance: NormalBalance;
  isHeader: boolean;
  isCashAccount: boolean;
  cashFlowCategory: CashFlowCategory;
}

export interface AccountMovementCents {
  accountId: string;
  debitCents: bigint;
  creditCents: bigint;
}

export interface ReportLineItem {
  accountId: string;
  code: string;
  name: string;
  amount: number;
}

export interface IncomeStatementReport {
  startDate: string;
  endDate: string;
  operatingRevenue: ReportLineItem[];
  totalOperatingRevenue: number;
  costOfGoodsSold: ReportLineItem[];
  totalCostOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: ReportLineItem[];
  totalOperatingExpenses: number;
  operatingProfit: number;
  otherRevenue: ReportLineItem[];
  totalOtherRevenue: number;
  otherExpenses: ReportLineItem[];
  totalOtherExpenses: number;
  profitBeforeTax: number;
  incomeTaxExpenses: ReportLineItem[];
  totalIncomeTax: number;
  netIncome: number;
}

export interface BalanceSheetReport {
  asOfDate: string;
  currentAssets: ReportLineItem[];
  totalCurrentAssets: number;
  nonCurrentAssets: ReportLineItem[];
  totalNonCurrentAssets: number;
  totalAssets: number;
  currentLiabilities: ReportLineItem[];
  totalCurrentLiabilities: number;
  nonCurrentLiabilities: ReportLineItem[];
  totalNonCurrentLiabilities: number;
  totalLiabilities: number;
  equityItems: ReportLineItem[];
  currentPeriodNetIncome: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
}

export interface CashFlowReport {
  startDate: string;
  endDate: string;
  netIncome: number;
  operatingAdjustments: ReportLineItem[];
  netCashFromOperating: number;
  investingActivities: ReportLineItem[];
  netCashFromInvesting: number;
  financingActivities: ReportLineItem[];
  netCashFromFinancing: number;
  netCashChange: number;
  beginningCash: number;
  endingCashCalculated: number;
  endingCashActual: number;
  isReconciled: boolean;
}

function buildMovementMap(movements: AccountMovementCents[]): Map<string, { debit: bigint; credit: bigint }> {
  const map = new Map<string, { debit: bigint; credit: bigint }>();
  for (const m of movements) {
    const prev = map.get(m.accountId) ?? { debit: 0n, credit: 0n };
    map.set(m.accountId, {
      debit: prev.debit + m.debitCents,
      credit: prev.credit + m.creditCents,
    });
  }
  return map;
}

export function calculateIncomeStatement(
  accounts: ReportAccountMeta[],
  periodMovements: AccountMovementCents[],
  startDate: string,
  endDate: string
): IncomeStatementReport {
  const movMap = buildMovementMap(periodMovements);

  const operatingRevenue: ReportLineItem[] = [];
  const otherRevenue: ReportLineItem[] = [];
  const costOfGoodsSold: ReportLineItem[] = [];
  const operatingExpenses: ReportLineItem[] = [];
  const otherExpenses: ReportLineItem[] = [];
  const incomeTaxExpenses: ReportLineItem[] = [];

  let totalOperatingRevenueCents = 0n;
  let totalOtherRevenueCents = 0n;
  let totalCogsCents = 0n;
  let totalOpexCents = 0n;
  let totalOtherExpCents = 0n;
  let totalTaxCents = 0n;

  for (const acc of accounts) {
    if (acc.isHeader) continue;
    const mov = movMap.get(acc.id);
    if (!mov) continue;

    const signed = computeSectionSignedCents(acc.type, mov.debit, mov.credit);
    if (signed === 0n) continue;

    const item: ReportLineItem = {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      amount: centsToNumber(signed),
    };

    if (acc.type === "REVENUE") {
      if (acc.code.startsWith("4-2")) {
        otherRevenue.push(item);
        totalOtherRevenueCents += signed;
      } else {
        operatingRevenue.push(item);
        totalOperatingRevenueCents += signed;
      }
    } else if (acc.type === "EXPENSE") {
      if (acc.code.startsWith("5-")) {
        costOfGoodsSold.push(item);
        totalCogsCents += signed;
      } else if (acc.code.startsWith("7-2")) {
        incomeTaxExpenses.push(item);
        totalTaxCents += signed;
      } else if (acc.code.startsWith("7-")) {
        otherExpenses.push(item);
        totalOtherExpCents += signed;
      } else {
        operatingExpenses.push(item);
        totalOpexCents += signed;
      }
    }
  }

  const grossProfitCents = totalOperatingRevenueCents - totalCogsCents;
  const operatingProfitCents = grossProfitCents - totalOpexCents;
  const profitBeforeTaxCents = operatingProfitCents + totalOtherRevenueCents - totalOtherExpCents;
  const netIncomeCents = profitBeforeTaxCents - totalTaxCents;

  return {
    startDate,
    endDate,
    operatingRevenue,
    totalOperatingRevenue: centsToNumber(totalOperatingRevenueCents),
    costOfGoodsSold,
    totalCostOfGoodsSold: centsToNumber(totalCogsCents),
    grossProfit: centsToNumber(grossProfitCents),
    operatingExpenses,
    totalOperatingExpenses: centsToNumber(totalOpexCents),
    operatingProfit: centsToNumber(operatingProfitCents),
    otherRevenue,
    totalOtherRevenue: centsToNumber(totalOtherRevenueCents),
    otherExpenses,
    totalOtherExpenses: centsToNumber(totalOtherExpCents),
    profitBeforeTax: centsToNumber(profitBeforeTaxCents),
    incomeTaxExpenses,
    totalIncomeTax: centsToNumber(totalTaxCents),
    netIncome: centsToNumber(netIncomeCents),
  };
}

export function calculateBalanceSheet(
  accounts: ReportAccountMeta[],
  cumulativeMovements: AccountMovementCents[],
  asOfDate: string
): BalanceSheetReport {
  const movMap = buildMovementMap(cumulativeMovements);

  const currentAssets: ReportLineItem[] = [];
  const nonCurrentAssets: ReportLineItem[] = [];
  const currentLiabilities: ReportLineItem[] = [];
  const nonCurrentLiabilities: ReportLineItem[] = [];
  const equityItems: ReportLineItem[] = [];

  let totalCurrentAssetsCents = 0n;
  let totalNonCurrentAssetsCents = 0n;
  let totalCurrentLiabilitiesCents = 0n;
  let totalNonCurrentLiabilitiesCents = 0n;
  let totalEquityAccountsCents = 0n;
  let cumulativeNetIncomeCents = 0n;

  for (const acc of accounts) {
    if (acc.isHeader) continue;
    const mov = movMap.get(acc.id);
    if (!mov) continue;

    const signed = computeSectionSignedCents(acc.type, mov.debit, mov.credit);

    if (acc.type === "REVENUE") {
      cumulativeNetIncomeCents += signed;
      continue;
    }
    if (acc.type === "EXPENSE") {
      cumulativeNetIncomeCents -= signed;
      continue;
    }

    if (signed === 0n) continue;

    const item: ReportLineItem = {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      amount: centsToNumber(signed),
    };

    if (acc.type === "ASSET") {
      if (acc.code.startsWith("1-2")) {
        nonCurrentAssets.push(item);
        totalNonCurrentAssetsCents += signed;
      } else {
        currentAssets.push(item);
        totalCurrentAssetsCents += signed;
      }
    } else if (acc.type === "LIABILITY") {
      if (acc.code.startsWith("2-2")) {
        nonCurrentLiabilities.push(item);
        totalNonCurrentLiabilitiesCents += signed;
      } else {
        currentLiabilities.push(item);
        totalCurrentLiabilitiesCents += signed;
      }
    } else if (acc.type === "EQUITY") {
      equityItems.push(item);
      totalEquityAccountsCents += signed;
    }
  }

  const totalAssetsCents = totalCurrentAssetsCents + totalNonCurrentAssetsCents;
  const totalLiabilitiesCents = totalCurrentLiabilitiesCents + totalNonCurrentLiabilitiesCents;
  const totalEquityCents = totalEquityAccountsCents + cumulativeNetIncomeCents;
  const totalLiabilitiesAndEquityCents = totalLiabilitiesCents + totalEquityCents;

  return {
    asOfDate,
    currentAssets,
    totalCurrentAssets: centsToNumber(totalCurrentAssetsCents),
    nonCurrentAssets,
    totalNonCurrentAssets: centsToNumber(totalNonCurrentAssetsCents),
    totalAssets: centsToNumber(totalAssetsCents),
    currentLiabilities,
    totalCurrentLiabilities: centsToNumber(totalCurrentLiabilitiesCents),
    nonCurrentLiabilities,
    totalNonCurrentLiabilities: centsToNumber(totalNonCurrentLiabilitiesCents),
    totalLiabilities: centsToNumber(totalLiabilitiesCents),
    equityItems,
    currentPeriodNetIncome: centsToNumber(cumulativeNetIncomeCents),
    totalEquity: centsToNumber(totalEquityCents),
    totalLiabilitiesAndEquity: centsToNumber(totalLiabilitiesAndEquityCents),
    isBalanced: totalAssetsCents === totalLiabilitiesAndEquityCents,
  };
}

export function calculateCashFlowStatement(
  accounts: ReportAccountMeta[],
  beginningMovements: AccountMovementCents[],
  periodMovements: AccountMovementCents[],
  startDate: string,
  endDate: string
): CashFlowReport {
  const beginMap = buildMovementMap(beginningMovements);
  const periodMap = buildMovementMap(periodMovements);

  let netIncomeCents = 0n;
  let beginningCashCents = 0n;
  let periodCashChangeActualCents = 0n;

  const operatingAdjustments: ReportLineItem[] = [];
  const investingActivities: ReportLineItem[] = [];
  const financingActivities: ReportLineItem[] = [];

  let operatingDeltaCents = 0n;
  let investingDeltaCents = 0n;
  let financingDeltaCents = 0n;

  for (const acc of accounts) {
    if (acc.isHeader) continue;

    const beginMov = beginMap.get(acc.id) ?? { debit: 0n, credit: 0n };
    const periodMov = periodMap.get(acc.id) ?? { debit: 0n, credit: 0n };

    if (acc.isCashAccount) {
      beginningCashCents += computeNormalDeltaCents(acc.normalBalance, beginMov.debit, beginMov.credit);
      periodCashChangeActualCents += computeNormalDeltaCents(acc.normalBalance, periodMov.debit, periodMov.credit);
      continue;
    }

    if (acc.type === "REVENUE") {
      netIncomeCents += computeSectionSignedCents("REVENUE", periodMov.debit, periodMov.credit);
      continue;
    }
    if (acc.type === "EXPENSE") {
      netIncomeCents -= computeSectionSignedCents("EXPENSE", periodMov.debit, periodMov.credit);
      continue;
    }

    // Non-cash Balance Sheet accounts (ASSET, LIABILITY, EQUITY)
    const cashEffectCents = computeCashFlowMovementCents(acc.type, periodMov.debit, periodMov.credit);
    if (cashEffectCents === 0n) continue;

    const effectiveCat = resolveEffectiveCashFlowCategory(
      acc.isCashAccount,
      acc.type,
      acc.cashFlowCategory
    );

    const item: ReportLineItem = {
      accountId: acc.id,
      code: acc.code,
      name: `Perubahan ${acc.name}`,
      amount: centsToNumber(cashEffectCents),
    };

    if (effectiveCat === "INVESTING") {
      investingActivities.push(item);
      investingDeltaCents += cashEffectCents;
    } else if (effectiveCat === "FINANCING") {
      financingActivities.push(item);
      financingDeltaCents += cashEffectCents;
    } else {
      operatingAdjustments.push(item);
      operatingDeltaCents += cashEffectCents;
    }
  }

  const netCashOperatingCents = netIncomeCents + operatingDeltaCents;
  const netCashChangeCents = netCashOperatingCents + investingDeltaCents + financingDeltaCents;
  const endingCashCalculatedCents = beginningCashCents + netCashChangeCents;
  const endingCashActualCents = beginningCashCents + periodCashChangeActualCents;

  return {
    startDate,
    endDate,
    netIncome: centsToNumber(netIncomeCents),
    operatingAdjustments,
    netCashFromOperating: centsToNumber(netCashOperatingCents),
    investingActivities,
    netCashFromInvesting: centsToNumber(investingDeltaCents),
    financingActivities,
    netCashFromFinancing: centsToNumber(financingDeltaCents),
    netCashChange: centsToNumber(netCashChangeCents),
    beginningCash: centsToNumber(beginningCashCents),
    endingCashCalculated: centsToNumber(endingCashCalculatedCents),
    endingCashActual: centsToNumber(endingCashActualCents),
    isReconciled: endingCashCalculatedCents === endingCashActualCents,
  };
}
