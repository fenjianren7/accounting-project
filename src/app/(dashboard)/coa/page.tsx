import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { CoaClient } from "@/components/CoaClient";

export default async function CoaPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  return <CoaClient userRole={user.role} />;
}
