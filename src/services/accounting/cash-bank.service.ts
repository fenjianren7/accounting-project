import { CashBankDirection, CashBankKind, CashBankStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { centsToFixed, centsToNumber, toCents } from "@/lib/money";
import { computeNormalDeltaCents, DomainError } from "./rules";
import { generateNextEntryNumber, lockEntryNumberSeries } from "./journal.service";
import {
  buildCashBankJournalLines,
  calculateCashBankReport,
  CashBankPeriodMode,
  CashBankReportResult,
  resolveCashBankReportRange,
} from "./cash-bank-rules";

async function generateNextCashBankNumber(
  tx: Prisma.TransactionClient,
  bookKind: CashBankKind,
  date: Date
): Promise<string> {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const prefix = `${bookKind === "CASH" ? "KK" : "BK"}-${year}${month}-`;

  const latest = await tx.cashBankTransaction.findFirst({
    where: { transactionNumber: { startsWith: prefix } },
    orderBy: { transactionNumber: "desc" },
    select: { transactionNumber: true },
  });

  const nextSeq = latest
    ? parseInt(latest.transactionNumber.slice(prefix.length), 10) + 1
    : 1;

  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

async function lockCashBankNumberSeries(tx: Prisma.TransactionClient, bookKind: CashBankKind, date: Date): Promise<void> {
  const key = `cash-bank:${bookKind}:${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

export interface CashBankTransactionDTO {
  id: string;
  transactionNumber: string;
  bookKind: CashBankKind;
  date: string;
  direction: CashBankDirection;
  amount: number;
  description: string;
  reference: string | null;
  status: CashBankStatus;
  cashBankAccount: { id: string; code: string; name: string };
  counterAccount: { id: string; code: string; name: string };
  journalEntry: { id: string; entryNumber: string; status: string };
  createdBy: { id: string; name: string };
  reversedBy: { id: string; name: string } | null;
  reversedAt: string | null;
  reversalReason: string | null;
  createdAt: string;
}

export async function getCashBankOptions(bookKind?: CashBankKind) {
  const [cashBankAccounts, counterAccounts, postedTotals] = await Promise.all([
    prisma.account.findMany({
      where: {
        isActive: true,
        isHeader: false,
        isCashAccount: true,
        ...(bookKind ? { cashBankKind: bookKind } : {}),
      },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        cashBankKind: true,
        normalBalance: true,
      },
    }),
    prisma.account.findMany({
      where: {
        isActive: true,
        isHeader: false,
      },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        type: true,
        cashBankKind: true,
      },
    }),
    prisma.journalLine.groupBy({
      by: ["accountId"],
      where: {
        journalEntry: { status: "POSTED" },
        account: {
          isCashAccount: true,
          ...(bookKind ? { cashBankKind: bookKind } : {}),
        },
      },
      _sum: { debit: true, credit: true },
    }),
  ]);

  const totalsMap = new Map<string, { debit: bigint; credit: bigint }>();
  for (const row of postedTotals) {
    totalsMap.set(row.accountId, {
      debit: toCents(row._sum.debit),
      credit: toCents(row._sum.credit),
    });
  }

  return {
    cashBankAccounts: cashBankAccounts.map((acc) => {
      const t = totalsMap.get(acc.id);
      const balCents = t
        ? computeNormalDeltaCents(acc.normalBalance, t.debit, t.credit)
        : 0n;
      return {
        id: acc.id,
        code: acc.code,
        name: acc.name,
        cashBankKind: acc.cashBankKind,
        balance: centsToNumber(balCents),
      };
    }),
    counterAccounts,
  };
}

export async function listCashBankTransactions(filters: {
  bookKind: CashBankKind;
  cashBankAccountId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}): Promise<CashBankTransactionDTO[]> {
  const where: Prisma.CashBankTransactionWhereInput = {
    bookKind: filters.bookKind,
    journalEntry: { status: "POSTED" },
  };

  if (filters.cashBankAccountId) {
    where.cashBankAccountId = filters.cashBankAccountId;
  }

  if (filters.startDate || filters.endDate) {
    where.date = {
      ...(filters.startDate ? { gte: new Date(`${filters.startDate}T00:00:00.000Z`) } : {}),
      ...(filters.endDate ? { lte: new Date(`${filters.endDate}T00:00:00.000Z`) } : {}),
    };
  }

  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { transactionNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { reference: { contains: q, mode: "insensitive" } },
      { journalEntry: { entryNumber: { contains: q, mode: "insensitive" } } },
    ];
  }

  const rows = await prisma.cashBankTransaction.findMany({
    where,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      cashBankAccount: { select: { id: true, code: true, name: true } },
      counterAccount: { select: { id: true, code: true, name: true } },
      journalEntry: { select: { id: true, entryNumber: true, status: true } },
      createdBy: { select: { id: true, name: true } },
      reversedBy: { select: { id: true, name: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    transactionNumber: r.transactionNumber,
    bookKind: r.bookKind,
    date: r.date.toISOString().slice(0, 10),
    direction: r.direction,
    amount: centsToNumber(toCents(r.amount)),
    description: r.description,
    reference: r.reference,
    status: r.status,
    cashBankAccount: r.cashBankAccount,
    counterAccount: r.counterAccount,
    journalEntry: r.journalEntry,
    createdBy: r.createdBy,
    reversedBy: r.reversedBy,
    reversedAt: r.reversedAt ? r.reversedAt.toISOString() : null,
    reversalReason: r.reversalReason,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createCashBankTransaction(
  input: {
    bookKind: CashBankKind;
    date: string;
    direction: CashBankDirection;
    cashBankAccountId: string;
    counterAccountId: string;
    amount: string | number;
    description: string;
    reference?: string | null;
  },
  actorId: string
): Promise<CashBankTransactionDTO> {
  const { amountCents, lines } = buildCashBankJournalLines({
    bookKind: input.bookKind,
    direction: input.direction,
    cashBankAccountId: input.cashBankAccountId,
    counterAccountId: input.counterAccountId,
    amount: input.amount,
    description: input.description.trim(),
  });

  const txDate = new Date(`${input.date}T00:00:00.000Z`);

  const created = await prisma.$transaction(async (tx) => {
    const [cashBankAcc, counterAcc] = await Promise.all([
      tx.account.findUnique({ where: { id: input.cashBankAccountId } }),
      tx.account.findUnique({ where: { id: input.counterAccountId } }),
    ]);

    if (!cashBankAcc || !cashBankAcc.isActive || cashBankAcc.isHeader) {
      throw new DomainError("Akun Kas/Bank tidak valid atau tidak aktif.");
    }
    if (!cashBankAcc.isCashAccount || cashBankAcc.cashBankKind !== input.bookKind) {
      const expectedLabel = input.bookKind === "CASH" ? "Kas (Cash on Hand)" : "Bank";
      throw new DomainError(`Akun yang dipilih bukan akun ${expectedLabel}.`);
    }

    if (!counterAcc || !counterAcc.isActive || counterAcc.isHeader) {
      throw new DomainError("Akun Lawan tidak valid, nonaktif, atau bertipe Header.");
    }

    await lockEntryNumberSeries(tx, txDate);
    await lockCashBankNumberSeries(tx, input.bookKind, txDate);
    const entryNumber = await generateNextEntryNumber(tx, txDate);
    const transactionNumber = await generateNextCashBankNumber(tx, input.bookKind, txDate);
    const now = new Date();
    const bookLabel = input.bookKind === "CASH" ? "Buku Kas" : "Buku Bank";
    const dirLabel = input.direction === "IN" ? "Pemasukan" : "Pengeluaran";

    const journalEntry = await tx.journalEntry.create({
      data: {
        entryNumber,
        date: txDate,
        reference: input.reference?.trim() || transactionNumber,
        description: `[${bookLabel} - ${dirLabel}] ${input.description.trim()}`,
        status: "POSTED",
        createdById: actorId,
        postedById: actorId,
        postedAt: now,
        lines: {
          create: lines.map((l) => ({
            accountId: l.accountId,
            description: l.description,
            debit: centsToFixed(l.debitCents),
            credit: centsToFixed(l.creditCents),
            lineOrder: l.lineOrder,
          })),
        },
      },
    });

    const cashBankTx = await tx.cashBankTransaction.create({
      data: {
        transactionNumber,
        bookKind: input.bookKind,
        date: txDate,
        direction: input.direction,
        cashBankAccountId: input.cashBankAccountId,
        counterAccountId: input.counterAccountId,
        amount: centsToFixed(amountCents),
        description: input.description.trim(),
        reference: input.reference?.trim() || null,
        status: "POSTED",
        journalEntryId: journalEntry.id,
        createdById: actorId,
      },
      include: {
        cashBankAccount: { select: { id: true, code: true, name: true } },
        counterAccount: { select: { id: true, code: true, name: true } },
        journalEntry: { select: { id: true, entryNumber: true, status: true } },
        createdBy: { select: { id: true, name: true } },
        reversedBy: { select: { id: true, name: true } },
      },
    });

    await writeAuditLog({
      tx,
      userId: actorId,
      action: "CASH_BANK_CREATE",
      entityType: "CashBankTransaction",
      entityId: cashBankTx.id,
      metadata: {
        transactionNumber,
        bookKind: input.bookKind,
        direction: input.direction,
        amount: centsToNumber(amountCents),
        journalEntryNumber: entryNumber,
      },
    });

    return cashBankTx;
  });

  return {
    id: created.id,
    transactionNumber: created.transactionNumber,
    bookKind: created.bookKind,
    date: created.date.toISOString().slice(0, 10),
    direction: created.direction,
    amount: centsToNumber(toCents(created.amount)),
    description: created.description,
    reference: created.reference,
    status: created.status,
    cashBankAccount: created.cashBankAccount,
    counterAccount: created.counterAccount,
    journalEntry: created.journalEntry,
    createdBy: created.createdBy,
    reversedBy: created.reversedBy,
    reversedAt: created.reversedAt ? created.reversedAt.toISOString() : null,
    reversalReason: created.reversalReason,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function getCashBankReport(params: {
  bookKind: CashBankKind;
  mode: CashBankPeriodMode;
  cashBankAccountId?: string;
  date?: string;
  weekStart?: string;
  month?: number;
  year?: number;
}): Promise<CashBankReportResult> {
  const { startDate, endDate, periodLabel } = resolveCashBankReportRange(params.mode, {
    date: params.date,
    weekStart: params.weekStart,
    month: params.month,
    year: params.year,
  });

  const targetAccounts = await prisma.account.findMany({
    where: {
      isCashAccount: true,
      cashBankKind: params.bookKind,
      isHeader: false,
      ...(params.cashBankAccountId ? { id: params.cashBankAccountId } : {}),
    },
    orderBy: { code: "asc" },
    select: { id: true, code: true, name: true },
  });

  if (targetAccounts.length === 0) {
    throw new DomainError("Akun Kas/Bank tidak ditemukan untuk laporan ini.");
  }

  const accountIds = targetAccounts.map((a) => a.id);
  const accountFilterLabel = params.cashBankAccountId
    ? `${targetAccounts[0].code} - ${targetAccounts[0].name}`
    : params.bookKind === "CASH"
    ? "Semua Akun Kas"
    : "Semua Akun Bank";

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  const [openingAgg, periodLines] = await Promise.all([
    prisma.journalLine.aggregate({
      where: {
        accountId: { in: accountIds },
        journalEntry: {
          status: "POSTED",
          date: { lt: start },
          cashBankReversalTx: null,
        },
      },
      _sum: { debit: true, credit: true },
    }),
    prisma.journalLine.findMany({
      where: {
        accountId: { in: accountIds },
        journalEntry: {
          status: "POSTED",
          date: { gte: start, lte: end },
          cashBankReversalTx: null,
        },
      },
      orderBy: [
        { journalEntry: { date: "asc" } },
        { journalEntry: { entryNumber: "asc" } },
        { lineOrder: "asc" },
      ],
      include: {
        account: { select: { code: true, name: true } },
        journalEntry: {
          select: {
            status: true,
            entryNumber: true,
            date: true,
            reference: true,
            description: true,
            lines: {
              select: {
                accountId: true,
                account: { select: { code: true, name: true } },
              },
            },
            cashBankTx: {
              select: {
                transactionNumber: true,
                status: true,
                reversalReason: true,
                description: true,
                counterAccount: { select: { code: true, name: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const openingBalanceCents =
    toCents(openingAgg._sum.debit) - toCents(openingAgg._sum.credit);

  const reportInputs = periodLines.map((line) => {
    const je = line.journalEntry;
    let counterAccountLabel = "-";
    let transactionNumber: string | null = null;
    let status = "POSTED";

    if (je.cashBankTx) {
      transactionNumber = je.cashBankTx.transactionNumber;
      status = je.cashBankTx.status;
      counterAccountLabel = `${je.cashBankTx.counterAccount.code} - ${je.cashBankTx.counterAccount.name}`;
    } else {
      const others = je.lines
        .filter((ol) => ol.accountId !== line.accountId)
        .map((ol) => `${ol.account.code} - ${ol.account.name}`);
      counterAccountLabel = others.length > 0 ? [...new Set(others)].join(", ") : "-";
    }

    return {
      id: line.id,
      date: je.date.toISOString().slice(0, 10),
      transactionNumber,
      entryNumber: je.entryNumber,
      reference: je.reference,
      description: je.cashBankTx?.description || line.description || je.description,
      counterAccountLabel,
      cashBankAccountLabel: `${line.account.code} - ${line.account.name}`,
      debitCents: toCents(line.debit),
      creditCents: toCents(line.credit),
      status,
      reversalReason: je.cashBankTx?.reversalReason ?? null,
    };
  });

  return calculateCashBankReport({
    bookKind: params.bookKind,
    mode: params.mode,
    periodLabel,
    startDate,
    endDate,
    accountFilterLabel,
    openingBalanceCents,
    lines: reportInputs,
  });
}
