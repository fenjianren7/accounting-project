import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { ReportsClient } from "@/components/ReportsClient";

export default async function ReportsPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  return <ReportsClient />;
}
