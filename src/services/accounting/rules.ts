import { AccountType, CashFlowCategory, NormalBalance } from "@prisma/client";
import { MoneyInput, toCents } from "@/lib/money";

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface RawJournalLineInput {
  accountId: string;
  description?: string | null;
  debit: MoneyInput;
  credit: MoneyInput;
}

export interface ValidatedJournalLine {
  accountId: string;
  description: string | null;
  debitCents: bigint;
  creditCents: bigint;
  lineOrder: number;
}

export interface JournalValidationResult {
  lines: ValidatedJournalLine[];
  totalDebitCents: bigint;
  totalCreditCents: bigint;
}

/**
 * Validates double-entry invariants:
 * - Minimum 2 lines
 * - No negative numbers
 * - Each line has either debit > 0 OR credit > 0 (never both, never both 0)
 * - Total debit === Total credit > 0
 */
export function validateJournalLines(rawLines: RawJournalLineInput[]): JournalValidationResult {
  if (!rawLines || rawLines.length < 2) {
    throw new DomainError("Jurnal umum harus memiliki minimal 2 baris (debit dan kredit).");
  }

  const lines: ValidatedJournalLine[] = [];
  let totalDebitCents = 0n;
  let totalCreditCents = 0n;

  rawLines.forEach((line, index) => {
    const debitCents = toCents(line.debit);
    const creditCents = toCents(line.credit);

    if (debitCents < 0n || creditCents < 0n) {
      throw new DomainError(`Baris ${index + 1}: Nilai debit/kredit tidak boleh negatif.`);
    }

    if (debitCents === 0n && creditCents === 0n) {
      throw new DomainError(`Baris ${index + 1}: Harus mengisi nilai debit atau kredit lebih dari 0.`);
    }

    if (debitCents > 0n && creditCents > 0n) {
      throw new DomainError(`Baris ${index + 1}: Tidak boleh mengisi debit dan kredit secara bersamaan.`);
    }

    totalDebitCents += debitCents;
    totalCreditCents += creditCents;

    lines.push({
      accountId: line.accountId,
      description: line.description?.trim() || null,
      debitCents,
      creditCents,
      lineOrder: index + 1,
    });
  });

  if (totalDebitCents <= 0n) {
    throw new DomainError("Total nilai jurnal harus lebih dari Rp 0.");
  }

  if (totalDebitCents !== totalCreditCents) {
    const diff =
      totalDebitCents > totalCreditCents
        ? totalDebitCents - totalCreditCents
        : totalCreditCents - totalDebitCents;
    throw new DomainError(
      `Jurnal tidak seimbang (unbalanced). Selisih sebesar Rp ${(Number(diff) / 100).toLocaleString("id-ID")}.`
    );
  }

  return { lines, totalDebitCents, totalCreditCents };
}

/**
 * Computes movement in an account's own normal balance direction.
 */
export function computeNormalDeltaCents(
  normalBalance: NormalBalance,
  debitCents: bigint,
  creditCents: bigint
): bigint {
  return normalBalance === "DEBIT"
    ? debitCents - creditCents
    : creditCents - debitCents;
}

/**
 * Computes signed contribution of an account's debits/credits toward its financial statement section:
 * - ASSET / EXPENSE sections are Debit-oriented (debit - credit), so contra-assets (CREDIT normal) reduce total assets.
 * - LIABILITY / EQUITY / REVENUE sections are Credit-oriented (credit - debit), so contra-equity (Prive) or contra-revenue (Retur) reduce totals.
 */
export function computeSectionSignedCents(
  accountType: AccountType,
  debitCents: bigint,
  creditCents: bigint
): bigint {
  if (accountType === "ASSET" || accountType === "EXPENSE") {
    return debitCents - creditCents;
  }
  return creditCents - debitCents;
}

/**
 * Computes Cash Flow effect (indirect method PSAK 2) from a non-cash Balance Sheet account's period movement:
 * ΔCash = NetIncome - ΔNonCashAsset + ΔLiability + ΔEquity(non-income)
 */
export function computeCashFlowMovementCents(
  accountType: AccountType,
  debitCents: bigint,
  creditCents: bigint
): bigint {
  if (accountType === "ASSET") {
    // Increase in non-cash asset (debit > credit) uses cash (-); increase in contra-asset (credit > debit) adds back cash (+).
    return creditCents - debitCents;
  }
  // Increase in liability or equity (credit > debit) provides cash (+); decrease / Prive (debit > credit) uses cash (-).
  return creditCents - debitCents;
}

export function resolveEffectiveCashFlowCategory(
  isCashAccount: boolean,
  accountType: AccountType,
  category: CashFlowCategory
): CashFlowCategory {
  if (isCashAccount) return "NONE";
  if (accountType === "REVENUE" || accountType === "EXPENSE") return "NONE";
  return category === "NONE" ? "OPERATING" : category;
}

export function getPsakCodePrefixType(code: string): AccountType {
  const firstDigit = code.charAt(0);
  switch (firstDigit) {
    case "1":
      return "ASSET";
    case "2":
      return "LIABILITY";
    case "3":
      return "EQUITY";
    case "4":
      return "REVENUE";
    case "5":
    case "6":
    case "7":
      return "EXPENSE";
    default:
      throw new DomainError("Kode akun PSAK harus diawali angka 1 s.d. 7.");
  }
}
