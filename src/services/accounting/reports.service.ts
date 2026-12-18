import { prisma } from "@/lib/prisma";
import { toCents } from "@/lib/money";
import {
  AccountMovementCents,
  BalanceSheetReport,
  calculateBalanceSheet,
  calculateCashFlowStatement,
  calculateIncomeStatement,
  CashFlowReport,
  IncomeStatementReport,
  ReportAccountMeta,
} from "./report-calculator";

async function getReportAccounts(): Promise<ReportAccountMeta[]> {
  return prisma.account.findMany({
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      normalBalance: true,
      isHeader: true,
      isCashAccount: true,
      cashFlowCategory: true,
    },
  });
}

async function getAggregatedMovements(whereDate: {
  gte?: Date;
  lte?: Date;
  lt?: Date;
}): Promise<AccountMovementCents[]> {
  const rows = await prisma.journalLine.groupBy({
    by: ["accountId"],
    where: {
      journalEntry: {
        status: "POSTED",
        date: whereDate,
      },
    },
    _sum: {
      debit: true,
      credit: true,
    },
  });

  return rows.map((r) => ({
    accountId: r.accountId,
    debitCents: toCents(r._sum.debit),
    creditCents: toCents(r._sum.credit),
  }));
}

export async function getIncomeStatementReport(
  startDate: string,
  endDate: string
): Promise<IncomeStatementReport> {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  const [accounts, movements] = await Promise.all([
    getReportAccounts(),
    getAggregatedMovements({ gte: start, lte: end }),
  ]);

  return calculateIncomeStatement(accounts, movements, startDate, endDate);
}

export async function getBalanceSheetReport(asOfDate: string): Promise<BalanceSheetReport> {
  const asOf = new Date(`${asOfDate}T00:00:00.000Z`);

  const [accounts, movements] = await Promise.all([
    getReportAccounts(),
    getAggregatedMovements({ lte: asOf }),
  ]);

  return calculateBalanceSheet(accounts, movements, asOfDate);
}

export async function getCashFlowReport(
  startDate: string,
  endDate: string
): Promise<CashFlowReport> {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  const [accounts, beginningMovements, periodMovements] = await Promise.all([
    getReportAccounts(),
    getAggregatedMovements({ lt: start }),
    getAggregatedMovements({ gte: start, lte: end }),
  ]);

  return calculateCashFlowStatement(
    accounts,
    beginningMovements,
    periodMovements,
    startDate,
    endDate
  );
}

export async function getDashboardSummary(startDate: string, endDate: string) {
  const [incomeStatement, balanceSheet, recentJournals, journalCounts] = await Promise.all([
    getIncomeStatementReport(startDate, endDate),
    getBalanceSheetReport(endDate),
    prisma.journalEntry.findMany({
      take: 6,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        entryNumber: true,
        date: true,
        description: true,
        status: true,
        lines: {
          select: { debit: true },
        },
      },
    }),
    prisma.journalEntry.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const cashBalance = balanceSheet.currentAssets
    .filter((a) => a.code.startsWith("1-11"))
    .reduce((sum, item) => sum + item.amount, 0);

  return {
    period: { startDate, endDate },
    kpis: {
      cashBalance,
      totalAssets: balanceSheet.totalAssets,
      totalLiabilities: balanceSheet.totalLiabilities,
      totalEquity: balanceSheet.totalEquity,
      totalRevenue:
        incomeStatement.totalOperatingRevenue + incomeStatement.totalOtherRevenue,
      totalExpenses:
        incomeStatement.totalCostOfGoodsSold +
        incomeStatement.totalOperatingExpenses +
        incomeStatement.totalOtherExpenses +
        incomeStatement.totalIncomeTax,
      netIncome: incomeStatement.netIncome,
      isBalanceSheetBalanced: balanceSheet.isBalanced,
    },
    counts: {
      draft: journalCounts.find((c) => c.status === "DRAFT")?._count._all ?? 0,
      posted: journalCounts.find((c) => c.status === "POSTED")?._count._all ?? 0,
      void: journalCounts.find((c) => c.status === "VOID")?._count._all ?? 0,
    },
    recentJournals: recentJournals.map((j) => ({
      id: j.id,
      entryNumber: j.entryNumber,
      date: j.date.toISOString().slice(0, 10),
      description: j.description,
      status: j.status,
      totalAmount: j.lines.reduce((s, l) => s + Number(l.debit), 0),
    })),
  };
}
