import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { JournalsClient } from "@/components/JournalsClient";

export default async function JournalsPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  return <JournalsClient userRole={user.role} />;
}
