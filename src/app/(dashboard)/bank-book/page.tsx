import { requireRole } from "@/lib/auth";
import { CashBankClient } from "@/components/CashBankClient";

export default async function BankBookPage() {
  const user = await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
  return <CashBankClient bookKind="BANK" userRole={user.role} />;
}
