-- CreateEnum
CREATE TYPE "CashBankKind" AS ENUM ('CASH', 'BANK');

-- CreateEnum
CREATE TYPE "CashBankDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashBankStatus" AS ENUM ('POSTED', 'REVERSED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'KASIR';

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "cashBankKind" "CashBankKind";

-- CreateTable
CREATE TABLE "CashBankTransaction" (
    "id" TEXT NOT NULL,
    "transactionNumber" TEXT NOT NULL,
    "bookKind" "CashBankKind" NOT NULL,
    "date" DATE NOT NULL,
    "direction" "CashBankDirection" NOT NULL,
    "cashBankAccountId" TEXT NOT NULL,
    "counterAccountId" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT,
    "status" "CashBankStatus" NOT NULL DEFAULT 'POSTED',
    "journalEntryId" TEXT NOT NULL,
    "reversalJournalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "reversedById" TEXT,
    "reversedAt" TIMESTAMPTZ(6),
    "reversalReason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "CashBankTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CashBankTransaction_transactionNumber_key" ON "CashBankTransaction"("transactionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CashBankTransaction_journalEntryId_key" ON "CashBankTransaction"("journalEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "CashBankTransaction_reversalJournalEntryId_key" ON "CashBankTransaction"("reversalJournalEntryId");

-- CreateIndex
CREATE INDEX "CashBankTransaction_bookKind_date_idx" ON "CashBankTransaction"("bookKind", "date");

-- CreateIndex
CREATE INDEX "CashBankTransaction_cashBankAccountId_date_idx" ON "CashBankTransaction"("cashBankAccountId", "date");

-- CreateIndex
CREATE INDEX "CashBankTransaction_status_idx" ON "CashBankTransaction"("status");

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_cashBankAccountId_fkey" FOREIGN KEY ("cashBankAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_counterAccountId_fkey" FOREIGN KEY ("counterAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_reversalJournalEntryId_fkey" FOREIGN KEY ("reversalJournalEntryId") REFERENCES "JournalEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashBankTransaction" ADD CONSTRAINT "CashBankTransaction_reversedById_fkey" FOREIGN KEY ("reversedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
