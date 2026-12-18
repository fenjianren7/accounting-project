import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { DashboardClient } from "@/components/DashboardClient";

export default async function DashboardPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  return <DashboardClient />;
}
