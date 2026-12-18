import { prisma } from "@/lib/prisma";
import { centsToNumber, toCents } from "@/lib/money";
import { computeNormalDeltaCents, DomainError } from "./rules";
import type { NormalBalance } from "@prisma/client";

export interface LedgerEntryRow {
  lineId: string;
  journalId: string;
  entryNumber: string;
  date: string;
  reference: string | null;
  journalDescription: string;
  lineDescription: string | null;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface GeneralLedgerResult {
  account: {
    id: string;
    code: string;
    name: string;
    type: string;
    normalBalance: NormalBalance;
  };
  startDate: string;
  endDate: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  entries: LedgerEntryRow[];
}

export async function getGeneralLedger(params: {
  accountId: string;
  startDate: string;
  endDate: string;
}): Promise<GeneralLedgerResult> {
  const account = await prisma.account.findUnique({
    where: { id: params.accountId },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      normalBalance: true,
      isHeader: true,
    },
  });

  if (!account) {
    throw new DomainError("Akun buku besar tidak ditemukan.");
  }
  if (account.isHeader) {
    throw new DomainError("Buku besar hanya tersedia untuk akun detail (non-header).");
  }

  const start = new Date(`${params.startDate}T00:00:00.000Z`);
  const end = new Date(`${params.endDate}T00:00:00.000Z`);

  const [openingAgg, periodLines] = await Promise.all([
    prisma.journalLine.aggregate({
      where: {
        accountId: account.id,
        journalEntry: {
          status: "POSTED",
          date: { lt: start },
        },
      },
      _sum: {
        debit: true,
        credit: true,
      },
    }),
    prisma.journalLine.findMany({
      where: {
        accountId: account.id,
        journalEntry: {
          status: "POSTED",
          date: {
            gte: start,
            lte: end,
          },
        },
      },
      orderBy: [
        { journalEntry: { date: "asc" } },
        { journalEntry: { entryNumber: "asc" } },
        { lineOrder: "asc" },
      ],
      include: {
        journalEntry: {
          select: {
            id: true,
            entryNumber: true,
            date: true,
            reference: true,
            description: true,
          },
        },
      },
    }),
  ]);

  const openingCents = computeNormalDeltaCents(
    account.normalBalance,
    toCents(openingAgg._sum.debit),
    toCents(openingAgg._sum.credit)
  );

  let runningCents = openingCents;
  let totalDebitCents = 0n;
  let totalCreditCents = 0n;

  const entries: LedgerEntryRow[] = periodLines.map((line) => {
    const debitCents = toCents(line.debit);
    const creditCents = toCents(line.credit);
    totalDebitCents += debitCents;
    totalCreditCents += creditCents;
    runningCents += computeNormalDeltaCents(account.normalBalance, debitCents, creditCents);

    return {
      lineId: line.id,
      journalId: line.journalEntry.id,
      entryNumber: line.journalEntry.entryNumber,
      date: line.journalEntry.date.toISOString().slice(0, 10),
      reference: line.journalEntry.reference,
      journalDescription: line.journalEntry.description,
      lineDescription: line.description,
      debit: centsToNumber(debitCents),
      credit: centsToNumber(creditCents),
      runningBalance: centsToNumber(runningCents),
    };
  });

  return {
    account: {
      id: account.id,
      code: account.code,
      name: account.name,
      type: account.type,
      normalBalance: account.normalBalance,
    },
    startDate: params.startDate,
    endDate: params.endDate,
    openingBalance: centsToNumber(openingCents),
    totalDebit: centsToNumber(totalDebitCents),
    totalCredit: centsToNumber(totalCreditCents),
    closingBalance: centsToNumber(runningCents),
    entries,
  };
}
