import { requireRole } from "@/lib/auth";
import { CashBankClient } from "@/components/CashBankClient";

export default async function CashBookPage() {
  const user = await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
  return <CashBankClient bookKind="CASH" userRole={user.role} />;
}
