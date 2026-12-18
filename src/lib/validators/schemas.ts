import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z.string().min(8, "Password minimal 8 karakter").max(100),
  role: z.enum(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100).optional(),
  role: z.enum(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, "Password minimal 8 karakter").max(100).optional(),
});

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama usaha wajib diisi").max(150),
  legalName: z.string().trim().max(150).optional().nullable(),
  npwp: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")).nullable(),
  fiscalYearStartMonth: z.number().int().min(1).max(12).default(1),
});

export const createAccountSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[1-7]-\d{4}$/, "Kode akun harus berformat PSAK seperti 1-1101 atau 6-2101"),
  name: z.string().trim().min(2, "Nama akun minimal 2 karakter").max(120),
  type: z.enum(["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"]),
  normalBalance: z.enum(["DEBIT", "CREDIT"]),
  level: z.number().int().min(1).max(4).default(3),
  isHeader: z.boolean().default(false),
  isCashAccount: z.boolean().default(false),
  cashBankKind: z.enum(["CASH", "BANK"]).optional().nullable(),
  cashFlowCategory: z.enum(["NONE", "OPERATING", "INVESTING", "FINANCING"]).default("NONE"),
  parentId: z.string().trim().optional().nullable(),
  description: z.string().trim().max(300).optional().nullable(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2, "Nama akun minimal 2 karakter").max(120).optional(),
  normalBalance: z.enum(["DEBIT", "CREDIT"]).optional(),
  isCashAccount: z.boolean().optional(),
  cashBankKind: z.enum(["CASH", "BANK"]).optional().nullable(),
  cashFlowCategory: z.enum(["NONE", "OPERATING", "INVESTING", "FINANCING"]).optional(),
  isActive: z.boolean().optional(),
  description: z.string().trim().max(300).optional().nullable(),
});

export const journalLineInputSchema = z.object({
  accountId: z.string().trim().min(1, "Akun wajib dipilih"),
  description: z.string().trim().max(250).optional().nullable(),
  debit: z.union([z.number(), z.string()]).transform((v) => String(v)),
  credit: z.union([z.number(), z.string()]).transform((v) => String(v)),
});

export const createJournalSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  reference: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().min(3, "Deskripsi transaksi minimal 3 karakter").max(300),
  postImmediately: z.boolean().default(false),
  lines: z.array(journalLineInputSchema).min(2, "Jurnal minimal memiliki 2 baris (debit & kredit)"),
});

export const voidJournalSchema = z.object({
  reason: z.string().trim().min(3, "Alasan void minimal 3 karakter").max(250),
});

export const createCashBankTxSchema = z.object({
  bookKind: z.enum(["CASH", "BANK"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  direction: z.enum(["IN", "OUT"]),
  cashBankAccountId: z.string().trim().min(1, "Akun Kas/Bank wajib dipilih"),
  counterAccountId: z.string().trim().min(1, "Akun Lawan wajib dipilih"),
  amount: z.union([z.number(), z.string()]).transform((v) => String(v)),
  description: z.string().trim().min(3, "Keterangan transaksi minimal 3 karakter").max(300),
  reference: z.string().trim().max(80).optional().nullable(),
});

