import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { centsToNumber, toCents } from "@/lib/money";
import { computeNormalDeltaCents, DomainError, getPsakCodePrefixType } from "./rules";
import type { CashBankKind, CashFlowCategory, NormalBalance } from "@prisma/client";

export interface AccountWithBalance {
  id: string;
  code: string;
  name: string;
  type: string;
  normalBalance: NormalBalance;
  level: number;
  isHeader: boolean;
  isCashAccount: boolean;
  cashBankKind: CashBankKind | null;
  cashFlowCategory: CashFlowCategory;
  isSystem: boolean;
  isActive: boolean;
  description: string | null;
  parentId: string | null;
  balance: number;
}

export async function listAccountsWithBalances(includeInactive = true): Promise<AccountWithBalance[]> {
  const [accounts, postedTotals] = await Promise.all([
    prisma.account.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { code: "asc" },
    }),
    prisma.journalLine.groupBy({
      by: ["accountId"],
      where: {
        journalEntry: { status: "POSTED" },
      },
      _sum: {
        debit: true,
        credit: true,
      },
    }),
  ]);

  const totalsMap = new Map<string, { debit: bigint; credit: bigint }>();
  for (const row of postedTotals) {
    totalsMap.set(row.accountId, {
      debit: toCents(row._sum.debit),
      credit: toCents(row._sum.credit),
    });
  }

  return accounts.map((acc) => {
    const t = totalsMap.get(acc.id);
    const balCents = t
      ? computeNormalDeltaCents(acc.normalBalance, t.debit, t.credit)
      : 0n;

    return {
      id: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      normalBalance: acc.normalBalance,
      level: acc.level,
      isHeader: acc.isHeader,
      isCashAccount: acc.isCashAccount,
      cashBankKind: acc.cashBankKind,
      cashFlowCategory: acc.cashFlowCategory,
      isSystem: acc.isSystem,
      isActive: acc.isActive,
      description: acc.description,
      parentId: acc.parentId,
      balance: centsToNumber(balCents),
    };
  });
}

export async function createAccount(
  input: {
    code: string;
    name: string;
    type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
    normalBalance: NormalBalance;
    level: number;
    isHeader: boolean;
    isCashAccount: boolean;
    cashBankKind?: CashBankKind | null;
    cashFlowCategory: CashFlowCategory;
    parentId?: string | null;
    description?: string | null;
  },
  actorId: string
) {
  const expectedType = getPsakCodePrefixType(input.code);
  if (input.type !== expectedType) {
    throw new DomainError(
      `Kode akun ${input.code} harus bertipe ${expectedType} sesuai standar penomoran PSAK.`
    );
  }

  const existing = await prisma.account.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new DomainError(`Kode akun ${input.code} sudah terdaftar.`);
  }

  if (input.parentId) {
    const parent = await prisma.account.findUnique({ where: { id: input.parentId } });
    if (!parent) {
      throw new DomainError("Akun induk tidak ditemukan.");
    }
    if (!parent.isHeader) {
      throw new DomainError("Akun induk harus bertipe Header (bukan akun detail).");
    }
    if (parent.type !== input.type) {
      throw new DomainError("Tipe akun harus sama dengan akun induknya.");
    }
  }

  const account = await prisma.account.create({
    data: {
      code: input.code,
      name: input.name,
      type: input.type,
      normalBalance: input.normalBalance,
      level: input.level,
      isHeader: input.isHeader,
      isCashAccount: input.isHeader ? false : input.isCashAccount,
      cashBankKind: input.isHeader || !input.isCashAccount ? null : (input.cashBankKind ?? "CASH"),
      cashFlowCategory: input.isHeader || input.isCashAccount ? "NONE" : input.cashFlowCategory,
      parentId: input.parentId || null,
      description: input.description || null,
      isSystem: false,
      isActive: true,
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "COA_CREATE",
    entityType: "Account",
    entityId: account.id,
    metadata: { code: account.code, name: account.name },
  });

  return account;
}

export async function updateAccount(
  id: string,
  input: {
    name?: string;
    normalBalance?: NormalBalance;
    isCashAccount?: boolean;
    cashBankKind?: CashBankKind | null;
    cashFlowCategory?: CashFlowCategory;
    isActive?: boolean;
    description?: string | null;
  },
  actorId: string
) {
  const existing = await prisma.account.findUnique({ where: { id } });
  if (!existing) {
    throw new DomainError("Akun tidak ditemukan.");
  }

  if (existing.isSystem && input.isActive === false) {
    throw new DomainError("Akun sistem inti PSAK tidak boleh dinonaktifkan.");
  }

  const effectiveIsCash = existing.isHeader ? false : (input.isCashAccount ?? existing.isCashAccount);
  const updated = await prisma.account.update({
    where: { id },
    data: {
      name: input.name ?? existing.name,
      normalBalance: input.normalBalance ?? existing.normalBalance,
      isCashAccount: effectiveIsCash,
      cashBankKind: effectiveIsCash
        ? (input.cashBankKind ?? existing.cashBankKind ?? "CASH")
        : null,
      cashFlowCategory:
        existing.isHeader || effectiveIsCash
          ? "NONE"
          : (input.cashFlowCategory ?? existing.cashFlowCategory),
      isActive: input.isActive ?? existing.isActive,
      description: input.description !== undefined ? input.description : existing.description,
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "COA_UPDATE",
    entityType: "Account",
    entityId: updated.id,
    metadata: { code: updated.code, changes: input },
  });

  return updated;
}
