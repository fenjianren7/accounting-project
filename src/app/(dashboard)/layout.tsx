import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const company = await prisma.companyProfile.findUnique({
    where: { id: "default" },
    select: { name: true },
  });

  return (
    <AppShell user={user} companyName={company?.name || "UMKM Indonesia"}>
      {children}
    </AppShell>
  );
}
