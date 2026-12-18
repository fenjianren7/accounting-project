# Aplikasi Akuntansi UMKM Indonesia (PSAK)

Aplikasi akuntansi berbasis web untuk UMKM Indonesia menggunakan **Next.js (App Router, TypeScript)**, **Prisma ORM**, **PostgreSQL**, dan **Tailwind CSS** dengan acuan **PSAK Umum / SAK Entitas Privat**.

## Fitur Utama

- **Chart of Accounts (COA) PSAK**: Struktur akun hierarkis 4 level (`1-xxxx` Aset hingga `7-xxxx` Beban Lain-lain & Pajak), mendukung akun kontra (Akumulasi Penyusutan, Retur Penjualan, Prive) dan kategori Arus Kas.
- **Jurnal Umum (Double-Entry)**: Validasi otomatis keseimbangan Debit = Kredit (aritmatika presisi `BigInt` sen & `Decimal(18,2)`), status `DRAFT`, `POSTED` (immutable), dan `VOID`.
- **Buku Besar (General Ledger)**: Saldo awal sebelum periode, mutasi kronologis, dan saldo berjalan per akun.
- **Laporan Keuangan PSAK**:
  - Laporan Laba Rugi (Pendapatan Neto, HPP, Laba Kotor, Beban Operasional, Laba Usaha, Laba Bersih)
  - Neraca / Laporan Posisi Keuangan (`Aset = Liabilitas + Ekuitas`)
  - Laporan Arus Kas metode tidak langsung (PSAK 2) dengan rekonsiliasi saldo kas awal & akhir
- **Multi-User & RBAC**: `ADMIN`, `ACCOUNTANT`, dan `VIEWER`, dilengkapi pencatatan `AuditLog`.
- **Export PDF & Excel**: Unduh `.pdf` (`jspdf`) dan `.xlsx` (`exceljs`) untuk Laba Rugi, Neraca, Arus Kas, Buku Besar, dan Jurnal Umum.

## Menjalankan Secara Lokal

1. Salin konfigurasi environment:
   ```bash
   cp .env.example .env
   ```
2. Jalankan PostgreSQL menggunakan Docker Compose (atau pastikan PostgreSQL aktif sesuai `DATABASE_URL` di `.env`):
   ```bash
   docker compose up -d
   ```
3. Install dependencies, generate Prisma Client, jalankan migrasi, dan seed data PSAK:
   ```bash
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Jalankan server development:
   ```bash
   npm run dev
   ```

## Akun Demo Seed

- **Admin**: `admin@umkm.id` / `Admin123!`
- **Accountant**: `akuntan@umkm.id` / `Akuntan123!`
- **Viewer**: `viewer@umkm.id` / `Viewer123!`

> Segera ubah password default dan `AUTH_SECRET` sebelum deployment production.
