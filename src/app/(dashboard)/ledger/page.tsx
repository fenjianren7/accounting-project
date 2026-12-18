import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { LedgerClient } from "@/components/LedgerClient";

export default async function LedgerPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  return <LedgerClient />;
}
