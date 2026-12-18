import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { UsersClient } from "@/components/UsersClient";

export default async function UsersPage() {
  const user = await requireAuth();
  if (user.role === "KASIR") {
    redirect("/cash-book");
  }
  if (user.role !== "ADMIN") {
    redirect("/");
  }
  return <UsersClient currentUserId={user.id} />;
}
