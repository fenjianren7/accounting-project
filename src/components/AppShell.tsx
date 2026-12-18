"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  Users,
  X,
  Building2,
  Banknote,
  Landmark,
  FileBarChart2,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { RoleBadge } from "./StatusBadge";

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  companyName: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}> = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "ACCOUNTANT", "VIEWER"] },
  { href: "/cash-book", label: "Buku Kas", icon: Banknote, roles: ["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"] },
  { href: "/bank-book", label: "Buku Bank", icon: Landmark, roles: ["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"] },
  { href: "/cash-bank-reports", label: "Laporan Kas & Bank", icon: FileBarChart2, roles: ["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"] },
  { href: "/coa", label: "Chart of Accounts", icon: FolderTree, roles: ["ADMIN", "ACCOUNTANT", "VIEWER"] },
  { href: "/journals", label: "Jurnal Umum", icon: NotebookPen, roles: ["ADMIN", "ACCOUNTANT", "VIEWER"] },
  { href: "/ledger", label: "Buku Besar", icon: BookOpen, roles: ["ADMIN", "ACCOUNTANT", "VIEWER"] },
  { href: "/reports", label: "Laporan Keuangan", icon: FileSpreadsheet, roles: ["ADMIN", "ACCOUNTANT", "VIEWER"] },
  { href: "/users", label: "Pengguna & Profil", icon: Users, roles: ["ADMIN"] },
];

export function AppShell({ user, companyName, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{companyName}</p>
          <p className="text-[11px] text-slate-400">Akuntansi UMKM • PSAK</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {visibleNav.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-900 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <RoleBadge role={user.role} />
          </div>
          <p className="mt-1 truncate text-xs text-slate-400">{user.email}</p>
        </div>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden print:hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-slate-400 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur print:hidden lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-600">
              Standar PSAK Umum / SAK Entitas Privat
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="hidden sm:inline">Mata Uang: IDR (Rp)</span>
            <RoleBadge role={user.role} />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
