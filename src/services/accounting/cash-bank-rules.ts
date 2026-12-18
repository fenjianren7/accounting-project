import { CashBankDirection, CashBankKind } from "@prisma/client";
import { centsToFixed, centsToNumber, MoneyInput, toCents } from "@/lib/money";
import { DomainError, validateJournalLines, ValidatedJournalLine } from "./rules";

export interface BuildCashBankJournalParams {
  bookKind: CashBankKind;
  direction: CashBankDirection;
  cashBankAccountId: string;
  counterAccountId: string;
  amount: MoneyInput;
  description: string;
}

/**
 * Builds balanced double-entry journal lines for Cash Book / Bank Book transactions:
 * - IN  (Pemasukan):  Debit Cash/Bank Account, Credit Counter Account
 * - OUT (Pengeluaran): Debit Counter Account, Credit Cash/Bank Account
 */
export function buildCashBankJournalLines(
  params: BuildCashBankJournalParams
): {
  amountCents: bigint;
  lines: ValidatedJournalLine[];
} {
  const amountCents = toCents(params.amount);
  if (amountCents <= 0n) {
    throw new DomainError("Jumlah transaksi harus lebih besar dari Rp 0.");
  }

  if (params.cashBankAccountId === params.counterAccountId) {
    throw new DomainError("Akun Kas/Bank tidak boleh sama dengan Akun Lawan.");
  }

  const label = params.bookKind === "CASH" ? "Kas" : "Bank";
  const fixedAmount = centsToFixed(amountCents);

  const rawLines =
    params.direction === "IN"
      ? [
          {
            accountId: params.cashBankAccountId,
            description: `Pemasukan ${label}: ${params.description}`,
            debit: fixedAmount,
            credit: "0.00",
          },
          {
            accountId: params.counterAccountId,
            description: params.description,
            debit: "0.00",
            credit: fixedAmount,
          },
        ]
      : [
          {
            accountId: params.counterAccountId,
            description: params.description,
            debit: fixedAmount,
            credit: "0.00",
          },
          {
            accountId: params.cashBankAccountId,
            description: `Pengeluaran ${label}: ${params.description}`,
            debit: "0.00",
            credit: fixedAmount,
          },
        ];

  const validated = validateJournalLines(rawLines);
  return {
    amountCents,
    lines: validated.lines,
  };
}

export function buildReversalJournalLines(
  originalLines: Array<{
    accountId: string;
    description: string | null;
    debit: MoneyInput;
    credit: MoneyInput;
  }>,
  entryNumber: string
): ValidatedJournalLine[] {
  const swapped = originalLines.map((l) => ({
    accountId: l.accountId,
    description: `[Pembalik ${entryNumber}] ${l.description || ""}`.trim(),
    debit: centsToFixed(toCents(l.credit)),
    credit: centsToFixed(toCents(l.debit)),
  }));
  return validateJournalLines(swapped).lines;
}

export type CashBankPeriodMode = "daily" | "weekly" | "monthly";

export function resolveCashBankReportRange(
  mode: CashBankPeriodMode,
  params: { date?: string; weekStart?: string; month?: number; year?: number }
): { startDate: string; endDate: string; periodLabel: string } {
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;

  if (mode === "daily") {
    const target = params.date && isoRegex.test(params.date)
      ? params.date
      : new Date().toISOString().slice(0, 10);
    return {
      startDate: target,
      endDate: target,
      periodLabel: `Harian (${target})`,
    };
  }

  if (mode === "weekly") {
    const baseStr = params.weekStart && isoRegex.test(params.weekStart)
      ? params.weekStart
      : params.date && isoRegex.test(params.date)
      ? params.date
      : new Date().toISOString().slice(0, 10);
    const start = new Date(`${baseStr}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
    const endStr = end.toISOString().slice(0, 10);
    return {
      startDate: baseStr,
      endDate: endStr,
      periodLabel: `Mingguan (${baseStr} s.d. ${endStr})`,
    };
  }

  const now = new Date();
  const year = params.year && params.year >= 2000 && params.year <= 2100
    ? params.year
    : now.getUTCFullYear();
  const month = params.month && params.month >= 1 && params.month <= 12
    ? params.month
    : now.getUTCMonth() + 1;

  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;

  return {
    startDate,
    endDate,
    periodLabel: `Bulanan (${mm}/${year})`,
  };
}

export interface CashBankReportLineInput {
  id: string;
  date: string;
  transactionNumber: string | null;
  entryNumber: string;
  reference: string | null;
  description: string;
  counterAccountLabel: string;
  cashBankAccountLabel: string;
  debitCents: bigint;
  creditCents: bigint;
  status: string;
  reversalReason?: string | null;
}

export interface CashBankReportLineOutput {
  id: string;
  date: string;
  transactionNumber: string | null;
  entryNumber: string;
  reference: string | null;
  description: string;
  counterAccountLabel: string;
  cashBankAccountLabel: string;
  cashIn: number;
  cashOut: number;
  runningBalance: number;
  status: string;
  reversalReason: string | null;
}

export interface CashBankReportResult {
  bookKind: CashBankKind;
  mode: CashBankPeriodMode;
  periodLabel: string;
  startDate: string;
  endDate: string;
  accountFilterLabel: string;
  openingBalance: number;
  totalCashIn: number;
  totalCashOut: number;
  closingBalance: number;
  entries: CashBankReportLineOutput[];
}

export function calculateCashBankReport(params: {
  bookKind: CashBankKind;
  mode: CashBankPeriodMode;
  periodLabel: string;
  startDate: string;
  endDate: string;
  accountFilterLabel: string;
  openingBalanceCents: bigint;
  lines: CashBankReportLineInput[];
}): CashBankReportResult {
  let runningCents = params.openingBalanceCents;
  let totalInCents = 0n;
  let totalOutCents = 0n;

  const entries: CashBankReportLineOutput[] = params.lines.map((line) => {
    totalInCents += line.debitCents;
    totalOutCents += line.creditCents;
    runningCents += line.debitCents - line.creditCents;

    return {
      id: line.id,
      date: line.date,
      transactionNumber: line.transactionNumber,
      entryNumber: line.entryNumber,
      reference: line.reference,
      description: line.description,
      counterAccountLabel: line.counterAccountLabel,
      cashBankAccountLabel: line.cashBankAccountLabel,
      cashIn: centsToNumber(line.debitCents),
      cashOut: centsToNumber(line.creditCents),
      runningBalance: centsToNumber(runningCents),
      status: line.status,
      reversalReason: line.reversalReason ?? null,
    };
  });

  return {
    bookKind: params.bookKind,
    mode: params.mode,
    periodLabel: params.periodLabel,
    startDate: params.startDate,
    endDate: params.endDate,
    accountFilterLabel: params.accountFilterLabel,
    openingBalance: centsToNumber(params.openingBalanceCents),
    totalCashIn: centsToNumber(totalInCents),
    totalCashOut: centsToNumber(totalOutCents),
    closingBalance: centsToNumber(runningCents),
    entries,
  };
}
