import { JournalStatus, Role } from "@prisma/client";

export function RoleBadge({ role }: { role: Role }) {
  const styles: Record<Role, string> = {
    ADMIN: "bg-indigo-50 text-indigo-700 border-indigo-200",
    ACCOUNTANT: "bg-sky-50 text-sky-700 border-sky-200",
    VIEWER: "bg-slate-100 text-slate-700 border-slate-200",
    KASIR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
  const labels: Record<Role, string> = {
    ADMIN: "Admin",
    ACCOUNTANT: "Akuntan",
    VIEWER: "Viewer",
    KASIR: "Kasir",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[role]}`}
    >
      {labels[role]}
    </span>
  );
}

export function JournalStatusBadge({ status }: { status: JournalStatus }) {
  const styles: Record<JournalStatus, string> = {
    DRAFT: "bg-amber-50 text-amber-700 border-amber-200",
    POSTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    VOID: "bg-rose-50 text-rose-700 border-rose-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}
