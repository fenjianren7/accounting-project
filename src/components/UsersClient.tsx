"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, UserCheck, UserX } from "lucide-react";
import type { Role } from "@prisma/client";
import { RoleBadge } from "./StatusBadge";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

interface CompanyData {
  name: string;
  legalName: string | null;
  npwp: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  fiscalYearStartMonth: number;
}

export function UsersClient({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [company, setCompany] = useState<CompanyData>({
    name: "",
    legalName: "",
    npwp: "",
    address: "",
    phone: "",
    email: "",
    fiscalYearStartMonth: 1,
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create user modal
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("ACCOUNTANT");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, cRes] = await Promise.all([fetch("/api/users"), fetch("/api/company")]);
      const [uJson, cJson] = await Promise.all([uRes.json(), cRes.json()]);
      if (!uRes.ok) throw new Error(uJson.error || "Gagal memuat pengguna.");
      if (!cRes.ok) throw new Error(cJson.error || "Gagal memuat profil usaha.");
      setUsers(uJson.users);
      setCompany({
        name: cJson.company.name || "",
        legalName: cJson.company.legalName || "",
        npwp: cJson.company.npwp || "",
        address: cJson.company.address || "",
        phone: cJson.company.phone || "",
        email: cJson.company.email || "",
        fiscalYearStartMonth: cJson.company.fiscalYearStartMonth || 1,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const res = await fetch("/api/company", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(company),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Gagal menyimpan profil usaha.");
      return;
    }
    setMessage("Profil usaha berhasil diperbarui.");
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Gagal menambah user.");
      return;
    }
    setShowCreate(false);
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    await loadAll();
  }

  async function updateUser(id: string, patch: { role?: Role; isActive?: boolean }) {
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Gagal memperbarui pengguna.");
      return;
    }
    await loadAll();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengguna & Profil UMKM</h1>
        <p className="text-sm text-slate-500">
          Kelola hak akses multi-user (Admin, Accountant, Viewer) serta identitas perusahaan untuk kop laporan.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Company Settings */}
      <form
        onSubmit={handleSaveCompany}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="mb-4 text-base font-bold text-slate-900">Profil Perusahaan / UMKM</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Nama Usaha</label>
            <input
              type="text"
              required
              value={company.name}
              onChange={(e) => setCompany({ ...company, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">NPWP (Opsional)</label>
            <input
              type="text"
              value={company.npwp || ""}
              onChange={(e) => setCompany({ ...company, npwp: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email Perusahaan</label>
            <input
              type="email"
              value={company.email || ""}
              onChange={(e) => setCompany({ ...company, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">No. Telepon</label>
            <input
              type="text"
              value={company.phone || ""}
              onChange={(e) => setCompany({ ...company, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">Alamat</label>
            <input
              type="text"
              value={company.address || ""}
              onChange={(e) => setCompany({ ...company, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Save className="h-3.5 w-3.5" /> Simpan Profil Usaha
          </button>
        </div>
      </form>

      {/* Users Management */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Pengguna</h2>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah Pengguna
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Nama</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Ubah Role / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    Memuat pengguna...
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id}>
                      <td className="px-6 py-3 font-medium text-slate-900">
                        {u.name} {isSelf && <span className="text-xs text-slate-400">(Anda)</span>}
                      </td>
                      <td className="px-6 py-3 text-slate-600">{u.email}</td>
                      <td className="px-6 py-3">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-6 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) => updateUser(u.id, { role: e.target.value as Role })}
                            className="rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="ACCOUNTANT">ACCOUNTANT</option>
                            <option value="KASIR">KASIR</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                          {!isSelf && (
                            <button
                              onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                              className="rounded border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                              title={u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            >
                              {u.isActive ? (
                                <UserX className="h-3.5 w-3.5 text-rose-600" />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Tambah Pengguna Baru</h2>
            <form onSubmit={handleCreateUser} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nama</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password (min. 8 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="ADMIN">ADMIN (Akses Penuh)</option>
                  <option value="ACCOUNTANT">ACCOUNTANT (COA, Jurnal, Laporan)</option>
                  <option value="KASIR">KASIR (Buku Kas, Buku Bank & Laporan Kas/Bank)</option>
                  <option value="VIEWER">VIEWER (Hanya Lihat & Export)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
