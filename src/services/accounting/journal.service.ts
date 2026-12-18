import { JournalStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { centsToFixed, centsToNumber, toCents } from "@/lib/money";
import { DomainError, RawJournalLineInput, validateJournalLines } from "./rules";

export async function generateNextEntryNumber(tx: Prisma.TransactionClient, date: Date): Promise<string> {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const prefix = `JU-${year}${month}-`;

  const latest = await tx.journalEntry.findFirst({
    where: { entryNumber: { startsWith: prefix } },
    orderBy: { entryNumber: "desc" },
    select: { entryNumber: true },
  });

  const nextSeq = latest
    ? parseInt(latest.entryNumber.slice(prefix.length), 10) + 1
    : 1;

  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function lockEntryNumberSeries(tx: Prisma.TransactionClient, date: Date): Promise<void> {
  const key = `journal:${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

async function assertValidPostingAccounts(
  tx: Prisma.TransactionClient,
  accountIds: string[]
): Promise<void> {
  const uniqueIds = [...new Set(accountIds)];
  const accounts = await tx.account.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, code: true, name: true, isHeader: true, isActive: true },
  });

  if (accounts.length !== uniqueIds.length) {
    throw new DomainError("Salah satu akun yang dipilih tidak ditemukan.");
  }

  for (const acc of accounts) {
    if (!acc.isActive) {
      throw new DomainError(`Akun ${acc.code} (${acc.name}) sedang nonaktif.`);
    }
    if (acc.isHeader) {
      throw new DomainError(
        `Akun ${acc.code} (${acc.name}) adalah akun Header dan tidak dapat menerima posting jurnal.`
      );
    }
  }
}

export interface JournalSummaryDTO {
  id: string;
  entryNumber: string;
  date: string;
  reference: string | null;
  description: string;
  status: JournalStatus;
  totalDebit: number;
  totalCredit: number;
  createdBy: { id: string; name: string };
  postedBy: { id: string; name: string } | null;
  voidReason: string | null;
  reversalOfId: string | null;
  lines: Array<{
    id: string;
    accountId: string;
    accountCode: string;
    accountName: string;
    description: string | null;
    debit: number;
    credit: number;
  }>;
}

function mapJournalEntry(entry: {
  id: string;
  entryNumber: string;
  date: Date;
  reference: string | null;
  description: string;
  status: JournalStatus;
  voidReason: string | null;
  reversalOfId: string | null;
  createdBy: { id: string; name: string };
  postedBy: { id: string; name: string } | null;
  lines: Array<{
    id: string;
    accountId: string;
    description: string | null;
    debit: Prisma.Decimal;
    credit: Prisma.Decimal;
    account: { code: string; name: string };
  }>;
}): JournalSummaryDTO {
  let totalDebitCents = 0n;
  let totalCreditCents = 0n;

  const lines = entry.lines.map((l) => {
    const d = toCents(l.debit);
    const c = toCents(l.credit);
    totalDebitCents += d;
    totalCreditCents += c;
    return {
      id: l.id,
      accountId: l.accountId,
      accountCode: l.account.code,
      accountName: l.account.name,
      description: l.description,
      debit: centsToNumber(d),
      credit: centsToNumber(c),
    };
  });

  return {
    id: entry.id,
    entryNumber: entry.entryNumber,
    date: entry.date.toISOString().slice(0, 10),
    reference: entry.reference,
    description: entry.description,
    status: entry.status,
    totalDebit: centsToNumber(totalDebitCents),
    totalCredit: centsToNumber(totalCreditCents),
    createdBy: entry.createdBy,
    postedBy: entry.postedBy,
    voidReason: entry.voidReason,
    reversalOfId: entry.reversalOfId,
    lines,
  };
}

export async function listJournals(filters?: {
  status?: JournalStatus | "ALL";
  startDate?: string;
  endDate?: string;
  search?: string;
}): Promise<JournalSummaryDTO[]> {
  const where: Prisma.JournalEntryWhereInput = {};

  if (filters?.status && filters.status !== "ALL") {
    where.status = filters.status;
  }

  if (filters?.startDate || filters?.endDate) {
    where.date = {
      ...(filters.startDate ? { gte: new Date(`${filters.startDate}T00:00:00.000Z`) } : {}),
      ...(filters.endDate ? { lte: new Date(`${filters.endDate}T00:00:00.000Z`) } : {}),
    };
  }

  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { entryNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { reference: { contains: q, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.journalEntry.findMany({
    where,
    orderBy: [{ date: "desc" }, { entryNumber: "desc" }],
    include: {
      createdBy: { select: { id: true, name: true } },
      postedBy: { select: { id: true, name: true } },
      lines: {
        orderBy: { lineOrder: "asc" },
        include: { account: { select: { code: true, name: true } } },
      },
    },
  });

  return rows.map(mapJournalEntry);
}

export async function createJournal(
  input: {
    date: string;
    reference?: string | null;
    description: string;
    postImmediately: boolean;
    lines: RawJournalLineInput[];
  },
  actorId: string
): Promise<JournalSummaryDTO> {
  const validated = validateJournalLines(input.lines);
  const entryDate = new Date(`${input.date}T00:00:00.000Z`);

  const created = await prisma.$transaction(async (tx) => {
    await assertValidPostingAccounts(
      tx,
      validated.lines.map((l) => l.accountId)
    );

    await lockEntryNumberSeries(tx, entryDate);
    const entryNumber = await generateNextEntryNumber(tx, entryDate);
    const now = new Date();

    const entry = await tx.journalEntry.create({
      data: {
        entryNumber,
        date: entryDate,
        reference: input.reference?.trim() || null,
        description: input.description.trim(),
        status: input.postImmediately ? "POSTED" : "DRAFT",
        createdById: actorId,
        postedById: input.postImmediately ? actorId : null,
        postedAt: input.postImmediately ? now : null,
        lines: {
          create: validated.lines.map((l) => ({
            accountId: l.accountId,
            description: l.description,
            debit: centsToFixed(l.debitCents),
            credit: centsToFixed(l.creditCents),
            lineOrder: l.lineOrder,
          })),
        },
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        postedBy: { select: { id: true, name: true } },
        lines: {
          orderBy: { lineOrder: "asc" },
          include: { account: { select: { code: true, name: true } } },
        },
      },
    });

    await writeAuditLog({
      tx,
      userId: actorId,
      action: input.postImmediately ? "JOURNAL_CREATE_POST" : "JOURNAL_CREATE_DRAFT",
      entityType: "JournalEntry",
      entityId: entry.id,
      metadata: {
        entryNumber: entry.entryNumber,
        total: centsToNumber(validated.totalDebitCents),
      },
    });

    return entry;
  });

  return mapJournalEntry(created);
}

export async function updateDraftJournal(
  id: string,
  input: {
    date: string;
    reference?: string | null;
    description: string;
    lines: RawJournalLineInput[];
  },
  actorId: string
): Promise<JournalSummaryDTO> {
  const validated = validateJournalLines(input.lines);
  const entryDate = new Date(`${input.date}T00:00:00.000Z`);

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.journalEntry.findUnique({
      where: { id },
    });
    if (!existing) throw new DomainError("Jurnal tidak ditemukan.");
    if (existing.status !== "DRAFT") {
      throw new DomainError("Hanya jurnal berstatus DRAFT yang dapat diubah.");
    }

    await assertValidPostingAccounts(
      tx,
      validated.lines.map((l) => l.accountId)
    );

    await tx.journalLine.deleteMany({ where: { journalEntryId: id } });

    const entry = await tx.journalEntry.update({
      where: { id },
      data: {
        date: entryDate,
        reference: input.reference?.trim() || null,
        description: input.description.trim(),
        lines: {
          create: validated.lines.map((l) => ({
            accountId: l.accountId,
            description: l.description,
            debit: centsToFixed(l.debitCents),
            credit: centsToFixed(l.creditCents),
            lineOrder: l.lineOrder,
          })),
        },
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        postedBy: { select: { id: true, name: true } },
        lines: {
          orderBy: { lineOrder: "asc" },
          include: { account: { select: { code: true, name: true } } },
        },
      },
    });

    await writeAuditLog({
      tx,
      userId: actorId,
      action: "JOURNAL_UPDATE_DRAFT",
      entityType: "JournalEntry",
      entityId: entry.id,
      metadata: { entryNumber: entry.entryNumber },
    });

    return entry;
  });

  return mapJournalEntry(updated);
}

export async function postJournal(id: string, actorId: string): Promise<JournalSummaryDTO> {
  const posted = await prisma.$transaction(async (tx) => {
    const existing = await tx.journalEntry.findUnique({
      where: { id },
      include: { lines: true },
    });
    if (!existing) throw new DomainError("Jurnal tidak ditemukan.");
    if (existing.status !== "DRAFT") {
      throw new DomainError("Hanya jurnal DRAFT yang dapat diposting.");
    }

    validateJournalLines(
      existing.lines.map((l) => ({
        accountId: l.accountId,
        description: l.description,
        debit: l.debit,
        credit: l.credit,
      }))
    );

    await assertValidPostingAccounts(
      tx,
      existing.lines.map((l) => l.accountId)
    );

    const entry = await tx.journalEntry.update({
      where: { id },
      data: {
        status: "POSTED",
        postedById: actorId,
        postedAt: new Date(),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        postedBy: { select: { id: true, name: true } },
        lines: {
          orderBy: { lineOrder: "asc" },
          include: { account: { select: { code: true, name: true } } },
        },
      },
    });

    await writeAuditLog({
      tx,
      userId: actorId,
      action: "JOURNAL_POST",
      entityType: "JournalEntry",
      entityId: entry.id,
      metadata: { entryNumber: entry.entryNumber },
    });

    return entry;
  });

  return mapJournalEntry(posted);
}

export async function deleteDraftJournal(id: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.journalEntry.findUnique({ where: { id } });
    if (!existing) throw new DomainError("Jurnal tidak ditemukan.");
    if (existing.status !== "DRAFT") {
      throw new DomainError("Jurnal yang sudah diposting tidak boleh dihapus; gunakan Void/Pembalik.");
    }

    await tx.journalEntry.delete({ where: { id } });

    await writeAuditLog({
      tx,
      userId: actorId,
      action: "JOURNAL_DELETE_DRAFT",
      entityType: "JournalEntry",
      entityId: id,
      metadata: { entryNumber: existing.entryNumber },
    });
  });
}

/**
 * Voids a posted journal. History stays visible in the journal list, while all
 * accounting views filter the entry out. Linked cash/bank transactions are
 * marked reversed in the same database transaction.
 */
export async function voidJournal(
  id: string,
  reason: string,
  actorId: string
): Promise<JournalSummaryDTO> {
  const voided = await prisma.$transaction(async (tx) => {
    const existing = await tx.journalEntry.findUnique({
      where: { id },
      include: { cashBankTx: true },
    });
    if (!existing) throw new DomainError("Jurnal tidak ditemukan.");
    if (existing.status !== "POSTED") {
      throw new DomainError("Hanya jurnal berstatus POSTED yang dapat di-void.");
    }

    const entry = await tx.journalEntry.update({
      where: { id },
      data: {
        status: "VOID",
        voidedById: actorId,
        voidedAt: new Date(),
        voidReason: reason.trim(),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        postedBy: { select: { id: true, name: true } },
        lines: {
          orderBy: { lineOrder: "asc" },
          include: { account: { select: { code: true, name: true } } },
        },
      },
    });

    if (existing.cashBankTx) {
      await tx.cashBankTransaction.update({
        where: { id: existing.cashBankTx.id },
        data: {
          status: "REVERSED",
          reversedById: actorId,
          reversedAt: new Date(),
          reversalReason: reason.trim(),
        },
      });
    }

    await writeAuditLog({
      tx,
      userId: actorId,
      action: "JOURNAL_VOID",
      entityType: "JournalEntry",
      entityId: entry.id,
      metadata: {
        entryNumber: entry.entryNumber,
        reason: reason.trim(),
        cashBankTransactionNumber: existing.cashBankTx?.transactionNumber ?? null,
      },
    });

    return entry;
  });

  return mapJournalEntry(voided);
}
