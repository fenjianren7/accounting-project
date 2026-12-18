import type { CashBankKind } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { CashBankReportsClient } from "@/components/CashBankReportsClient";

export default async function CashBankReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
  const sp = await searchParams;
  const initialKind: CashBankKind = sp.kind === "BANK" ? "BANK" : "CASH";
  return <CashBankReportsClient initialKind={initialKind} />;
}
