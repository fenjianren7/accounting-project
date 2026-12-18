import { PrismaClient, AccountType, CashBankKind, CashFlowCategory, NormalBalance, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

interface SeedAccountDef {
  code: string;
  name: string;
  type: AccountType;
  normalBalance: NormalBalance;
  level: number;
  isHeader: boolean;
  isCashAccount?: boolean;
  cashBankKind?: CashBankKind | null;
  cashFlowCategory?: CashFlowCategory;
  isSystem?: boolean;
  parentCode?: string;
  description?: string;
}

const PSAK_COA: SeedAccountDef[] = [
  // 1-0000 ASET
  { code: "1-0000", name: "ASET", type: "ASSET", normalBalance: "DEBIT", level: 1, isHeader: true, isSystem: true },
  { code: "1-1000", name: "Aset Lancar", type: "ASSET", normalBalance: "DEBIT", level: 2, isHeader: true, parentCode: "1-0000", isSystem: true },
  { code: "1-1100", name: "Kas & Setara Kas", type: "ASSET", normalBalance: "DEBIT", level: 3, isHeader: true, parentCode: "1-1000", isSystem: true },
  { code: "1-1101", name: "Kas Besar / Kas Tunai", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, isCashAccount: true, cashBankKind: "CASH", parentCode: "1-1100", isSystem: true },
  { code: "1-1102", name: "Kas Kecil (Petty Cash)", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, isCashAccount: true, cashBankKind: "CASH", parentCode: "1-1100" },
  { code: "1-1103", name: "Bank Operasional Utama", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, isCashAccount: true, cashBankKind: "BANK", parentCode: "1-1100", isSystem: true },

  { code: "1-1200", name: "Piutang Usaha & Lainnya", type: "ASSET", normalBalance: "DEBIT", level: 3, isHeader: true, parentCode: "1-1000" },
  { code: "1-1201", name: "Piutang Usaha", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-1200", isSystem: true },
  { code: "1-1202", name: "Cadangan Kerugian Piutang", type: "ASSET", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-1200", description: "Akun kontra piutang usaha" },

  { code: "1-1300", name: "Persediaan", type: "ASSET", normalBalance: "DEBIT", level: 3, isHeader: true, parentCode: "1-1000" },
  { code: "1-1301", name: "Persediaan Barang Dagang", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-1300" },

  { code: "1-1400", name: "Beban Dibayar Dimuka & Pajak", type: "ASSET", normalBalance: "DEBIT", level: 3, isHeader: true, parentCode: "1-1000" },
  { code: "1-1401", name: "Sewa & Asuransi Dibayar Dimuka", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-1400" },
  { code: "1-1402", name: "PPN Masukan / Pajak Dibayar Dimuka", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-1400" },

  { code: "1-2000", name: "Aset Tidak Lancar", type: "ASSET", normalBalance: "DEBIT", level: 2, isHeader: true, parentCode: "1-0000", isSystem: true },
  { code: "1-2100", name: "Aset Tetap", type: "ASSET", normalBalance: "DEBIT", level: 3, isHeader: true, parentCode: "1-2000" },
  { code: "1-2101", name: "Tanah", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "INVESTING", parentCode: "1-2100" },
  { code: "1-2102", name: "Bangunan", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "INVESTING", parentCode: "1-2100" },
  { code: "1-2103", name: "Peralatan & Inventaris Kantor", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "INVESTING", parentCode: "1-2100" },
  { code: "1-2104", name: "Kendaraan Operasional", type: "ASSET", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "INVESTING", parentCode: "1-2100" },

  { code: "1-2200", name: "Akumulasi Penyusutan Aset Tetap", type: "ASSET", normalBalance: "CREDIT", level: 3, isHeader: true, parentCode: "1-2000" },
  { code: "1-2201", name: "Akumulasi Penyusutan Bangunan", type: "ASSET", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-2200", description: "Penyesuaian non-kas arus kas operasi" },
  { code: "1-2202", name: "Akumulasi Penyusutan Peralatan", type: "ASSET", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-2200", description: "Penyesuaian non-kas arus kas operasi" },
  { code: "1-2203", name: "Akumulasi Penyusutan Kendaraan", type: "ASSET", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "1-2200", description: "Penyesuaian non-kas arus kas operasi" },

  // 2-0000 LIABILITAS
  { code: "2-0000", name: "LIABILITAS", type: "LIABILITY", normalBalance: "CREDIT", level: 1, isHeader: true, isSystem: true },
  { code: "2-1000", name: "Liabilitas Jangka Pendek", type: "LIABILITY", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "2-0000", isSystem: true },
  { code: "2-1101", name: "Utang Usaha", type: "LIABILITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "2-1000", isSystem: true },
  { code: "2-1201", name: "Utang Gaji & Beban YMH Dibayar", type: "LIABILITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "2-1000" },
  { code: "2-1301", name: "Utang Pajak (PPN Keluaran / PPh)", type: "LIABILITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "2-1000" },
  { code: "2-1401", name: "Pendapatan Diterima Dimuka", type: "LIABILITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "OPERATING", parentCode: "2-1000" },

  { code: "2-2000", name: "Liabilitas Jangka Panjang", type: "LIABILITY", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "2-0000" },
  { code: "2-2101", name: "Utang Bank Jangka Panjang", type: "LIABILITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "FINANCING", parentCode: "2-2000" },

  // 3-0000 EKUITAS
  { code: "3-0000", name: "EKUITAS", type: "EQUITY", normalBalance: "CREDIT", level: 1, isHeader: true, isSystem: true },
  { code: "3-1000", name: "Modal Disetor", type: "EQUITY", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "3-0000", isSystem: true },
  { code: "3-1101", name: "Modal Pemilik / Modal Saham", type: "EQUITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "FINANCING", parentCode: "3-1000", isSystem: true },
  { code: "3-2000", name: "Saldo Laba & Penarikan", type: "EQUITY", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "3-0000", isSystem: true },
  { code: "3-2101", name: "Saldo Laba Ditahan", type: "EQUITY", normalBalance: "CREDIT", level: 4, isHeader: false, cashFlowCategory: "FINANCING", parentCode: "3-2000", isSystem: true },
  { code: "3-3101", name: "Prive / Dividen", type: "EQUITY", normalBalance: "DEBIT", level: 4, isHeader: false, cashFlowCategory: "FINANCING", parentCode: "3-2000", description: "Akun kontra ekuitas" },

  // 4-0000 PENDAPATAN
  { code: "4-0000", name: "PENDAPATAN", type: "REVENUE", normalBalance: "CREDIT", level: 1, isHeader: true, isSystem: true },
  { code: "4-1000", name: "Pendapatan Usaha", type: "REVENUE", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "4-0000", isSystem: true },
  { code: "4-1101", name: "Penjualan Barang Dagang", type: "REVENUE", normalBalance: "CREDIT", level: 4, isHeader: false, parentCode: "4-1000", isSystem: true },
  { code: "4-1102", name: "Pendapatan Jasa", type: "REVENUE", normalBalance: "CREDIT", level: 4, isHeader: false, parentCode: "4-1000" },
  { code: "4-1201", name: "Retur & Potongan Penjualan", type: "REVENUE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "4-1000", description: "Akun kontra pendapatan" },
  { code: "4-2000", name: "Pendapatan Lain-lain", type: "REVENUE", normalBalance: "CREDIT", level: 2, isHeader: true, parentCode: "4-0000" },
  { code: "4-2101", name: "Pendapatan Bunga Bank & Lainnya", type: "REVENUE", normalBalance: "CREDIT", level: 4, isHeader: false, parentCode: "4-2000" },

  // 5-0000 BEBAN POKOK PENJUALAN
  { code: "5-0000", name: "BEBAN POKOK PENJUALAN", type: "EXPENSE", normalBalance: "DEBIT", level: 1, isHeader: true, isSystem: true },
  { code: "5-1101", name: "Harga Pokok Penjualan (HPP)", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "5-0000", isSystem: true },

  // 6-0000 BEBAN OPERASIONAL
  { code: "6-0000", name: "BEBAN OPERASIONAL", type: "EXPENSE", normalBalance: "DEBIT", level: 1, isHeader: true, isSystem: true },
  { code: "6-1000", name: "Beban Penjualan", type: "EXPENSE", normalBalance: "DEBIT", level: 2, isHeader: true, parentCode: "6-0000" },
  { code: "6-1101", name: "Beban Pemasaran & Promosi", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-1000" },
  { code: "6-1102", name: "Beban Pengiriman & Ekspedisi", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-1000" },

  { code: "6-2000", name: "Beban Administrasi & Umum", type: "EXPENSE", normalBalance: "DEBIT", level: 2, isHeader: true, parentCode: "6-0000", isSystem: true },
  { code: "6-2101", name: "Beban Gaji & Tunjangan Karyawan", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },
  { code: "6-2102", name: "Beban Sewa Tempat Usaha", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },
  { code: "6-2103", name: "Beban Listrik, Air & Internet", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },
  { code: "6-2104", name: "Beban Perlengkapan & ATK", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },
  { code: "6-2105", name: "Beban Penyusutan Aset Tetap", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },
  { code: "6-2106", name: "Beban Kerugian Piutang", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "6-2000" },

  // 7-0000 BEBAN LAIN-LAIN & PAJAK
  { code: "7-0000", name: "BEBAN LAIN-LAIN & PAJAK", type: "EXPENSE", normalBalance: "DEBIT", level: 1, isHeader: true, isSystem: true },
  { code: "7-1101", name: "Beban Bunga & Administrasi Bank", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "7-0000" },
  { code: "7-2101", name: "Beban Pajak Penghasilan (PPh)", type: "EXPENSE", normalBalance: "DEBIT", level: 4, isHeader: false, parentCode: "7-0000" },
];

async function main() {
  console.log("Seeding Company Profile...");
  await prisma.companyProfile.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "CV Maju Bersama Nusantara",
      legalName: "CV Maju Bersama Nusantara",
      npwp: "01.234.567.8-901.000",
      address: "Jl. Jenderal Sudirman No. 88, Jakarta Selatan",
      phone: "021-5550199",
      email: "keuangan@majubersama.co.id",
      fiscalYearStartMonth: 1,
      currency: "IDR",
    },
  });

  console.log("Seeding Default Users (Admin, Accountant, Viewer)...");
  const users: Array<{ name: string; email: string; password: string; role: Role }> = [
    {
      name: "Administrator UMKM",
      email: "admin@umkm.id",
      password: process.env.SEED_ADMIN_PASSWORD || "Admin123!",
      role: "ADMIN",
    },
    {
      name: "Staf Akuntan",
      email: "akuntan@umkm.id",
      password: process.env.SEED_ACCOUNTANT_PASSWORD || "Akuntan123!",
      role: "ACCOUNTANT",
    },
    {
      name: "Pemilik / Viewer",
      email: "viewer@umkm.id",
      password: process.env.SEED_VIEWER_PASSWORD || "Viewer123!",
      role: "VIEWER",
    },
    {
      name: "Kasir UMKM",
      email: "kasir@umkm.id",
      password: process.env.SEED_KASIR_PASSWORD || "Kasir123!",
      role: "KASIR",
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 12);
    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role },
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        isActive: true,
      },
    });
    userMap.set(u.email, saved.id);
  }

  console.log("Seeding PSAK Chart of Accounts...");
  const codeToId = new Map<string, string>();
  for (const acc of PSAK_COA) {
    const parentId = acc.parentCode ? codeToId.get(acc.parentCode) ?? null : null;
    const saved = await prisma.account.upsert({
      where: { code: acc.code },
      update: {
        name: acc.name,
        type: acc.type,
        normalBalance: acc.normalBalance,
        level: acc.level,
        isHeader: acc.isHeader,
        isCashAccount: acc.isCashAccount ?? false,
        cashBankKind: acc.cashBankKind ?? null,
        cashFlowCategory: acc.cashFlowCategory ?? "NONE",
        isSystem: acc.isSystem ?? false,
        parentId,
        description: acc.description ?? null,
      },
      create: {
        code: acc.code,
        name: acc.name,
        type: acc.type,
        normalBalance: acc.normalBalance,
        level: acc.level,
        isHeader: acc.isHeader,
        isCashAccount: acc.isCashAccount ?? false,
        cashBankKind: acc.cashBankKind ?? null,
        cashFlowCategory: acc.cashFlowCategory ?? "NONE",
        isSystem: acc.isSystem ?? false,
        parentId,
        description: acc.description ?? null,
      },
    });
    codeToId.set(acc.code, saved.id);
  }

  // Seed sample posted journals only if database has zero journals yet
  const existingJournalCount = await prisma.journalEntry.count();
  if (existingJournalCount === 0) {
    console.log("Seeding sample initial accounting journals...");
    const adminId = userMap.get("admin@umkm.id")!;
    const acc = (code: string) => codeToId.get(code)!;

    const sampleJournals = [
      {
        entryNumber: "JU-202612-0001",
        date: new Date("2026-12-01T00:00:00.000Z"),
        reference: "MOD-001",
        description: "Setoran modal awal pemilik ke rekening bank operasional",
        lines: [
          { accountId: acc("1-1103"), description: "Masuk Bank Operasional", debit: "150000000.00", credit: "0.00" },
          { accountId: acc("3-1101"), description: "Modal Disetor Pemilik", debit: "0.00", credit: "150000000.00" },
        ],
      },
      {
        entryNumber: "JU-202612-0002",
        date: new Date("2026-12-02T00:00:00.000Z"),
        reference: "INV-ASSET-01",
        description: "Pembelian peralatan kantor dan komputer secara transfer bank",
        lines: [
          { accountId: acc("1-2103"), description: "Peralatan & Komputer", debit: "24000000.00", credit: "0.00" },
          { accountId: acc("1-1103"), description: "Transfer Bank Operasional", debit: "0.00", credit: "24000000.00" },
        ],
      },
      {
        entryNumber: "JU-202612-0003",
        date: new Date("2026-12-04T00:00:00.000Z"),
        reference: "PO-2026-01",
        description: "Pembelian persediaan barang dagang secara kredit (tempo 30 hari)",
        lines: [
          { accountId: acc("1-1301"), description: "Persediaan Barang Dagang", debit: "35000000.00", credit: "0.00" },
          { accountId: acc("2-1101"), description: "Utang Usaha Supplier", debit: "0.00", credit: "35000000.00" },
        ],
      },
      {
        entryNumber: "JU-202612-0004",
        date: new Date("2026-12-10T00:00:00.000Z"),
        reference: "INV-2026-001",
        description: "Penjualan barang dagang tunai & piutang beserta pencatatan HPP",
        lines: [
          { accountId: acc("1-1103"), description: "Penerimaan Transfer Pelanggan", debit: "40000000.00", credit: "0.00" },
          { accountId: acc("1-1201"), description: "Piutang Usaha Pelanggan", debit: "15000000.00", credit: "0.00" },
          { accountId: acc("4-1101"), description: "Penjualan Barang Dagang", debit: "0.00", credit: "55000000.00" },
          { accountId: acc("5-1101"), description: "Beban Pokok Penjualan", debit: "25000000.00", credit: "0.00" },
          { accountId: acc("1-1301"), description: "Pengurangan Persediaan", debit: "0.00", credit: "25000000.00" },
        ],
      },
      {
        entryNumber: "JU-202612-0005",
        date: new Date("2026-12-15T00:00:00.000Z"),
        reference: "BKK-2026-12",
        description: "Pembayaran gaji karyawan, listrik/internet, dan penyusutan bulanan",
        lines: [
          { accountId: acc("6-2101"), description: "Gaji Karyawan Desember", debit: "12000000.00", credit: "0.00" },
          { accountId: acc("6-2103"), description: "Listrik, Air & Internet", debit: "1500000.00", credit: "0.00" },
          { accountId: acc("6-2105"), description: "Penyusutan Peralatan", debit: "500000.00", credit: "0.00" },
          { accountId: acc("1-1103"), description: "Pembayaran via Bank", debit: "0.00", credit: "13500000.00" },
          { accountId: acc("1-2202"), description: "Akumulasi Penyusutan Peralatan", debit: "0.00", credit: "500000.00" },
        ],
      },
    ];

    for (const j of sampleJournals) {
      await prisma.journalEntry.create({
        data: {
          entryNumber: j.entryNumber,
          date: j.date,
          reference: j.reference,
          description: j.description,
          status: "POSTED",
          createdById: adminId,
          postedById: adminId,
          postedAt: j.date,
          lines: {
            create: j.lines.map((l, idx) => ({
              accountId: l.accountId,
              description: l.description,
              debit: l.debit,
              credit: l.credit,
              lineOrder: idx + 1,
            })),
          },
        },
      });
    }
  }

  console.log("Seeding completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
