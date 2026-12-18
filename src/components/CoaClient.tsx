"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Pencil, Check, X } from "lucide-react";
import type { CashBankKind, CashFlowCategory, NormalBalance, Role } from "@prisma/client";
import { formatIDR } from "@/lib/format";

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
  normalBalance: NormalBalance;
  level: number;
  isHeader: boolean;
  isCashAccount: boolean;
  cashBankKind: CashBankKind | null;
  cashFlowCategory: CashFlowCategory;
  isSystem: boolean;
  isActive: boolean;
  description: string | null;
  parentId: string | null;
  balance: number;
}

const TYPE_LABELS: Record<string, string> = {
  ALL: "Semua Tipe",
  ASSET: "1 - Aset",
  LIABILITY: "2 - Liabilitas",
  EQUITY: "3 - Ekuitas",
  REVENUE: "4 - Pendapatan",
  EXPENSE: "5-7 - Beban & HPP",
};

export function CoaClient({ userRole }: { userRole: Role }) {
  const canEdit = userRole === "ADMIN" || userRole === "ACCOUNTANT";
  const [accounts, setAccounts] = useState<CoaAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CoaAccount | null>(null);

  // Form state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<CoaAccount["type"]>("ASSET");
  const [normalBalance, setNormalBalance] = useState<NormalBalance>("DEBIT");
  const [level, setLevel] = useState(4);
  const [isHeader, setIsHeader] = useState(false);
  const [isCashAccount, setIsCashAccount] = useState(false);
  const [cashBankKind, setCashBankKind] = useState<CashBankKind>("CASH");
  const [cashFlowCategory, setCashFlowCategory] = useState<CashFlowCategory>("OPERATING");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/coa");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat COA.");
      setAccounts(json.accounts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const headerOptions = useMemo(
    () => accounts.filter((a) => a.isHeader && a.type === type),
    [accounts, type]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (typeFilter !== "ALL" && acc.type !== typeFilter) return false;
      if (q && !acc.code.toLowerCase().includes(q) && !acc.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [accounts, typeFilter, search]);

  function openCreate() {
    setEditing(null);
    setCode("");
    setName("");
    setType("ASSET");
    setNormalBalance("DEBIT");
    setLevel(4);
    setIsHeader(false);
    setIsCashAccount(false);
    setCashBankKind("CASH");
    setCashFlowCategory("OPERATING");
    setParentId("");
    setDescription("");
    setFormError(null);
    setShowModal(true);
  }

  function openEdit(acc: CoaAccount) {
    setEditing(acc);
    setCode(acc.code);
    setName(acc.name);
    setType(acc.type);
    setNormalBalance(acc.normalBalance);
    setLevel(acc.level);
    setIsHeader(acc.isHeader);
    setIsCashAccount(acc.isCashAccount);
    setCashBankKind(acc.cashBankKind || "CASH");
    setCashFlowCategory(acc.cashFlowCategory);
    setParentId(acc.parentId || "");
    setDescription(acc.description || "");
    setFormError(null);
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const url = editing ? `/api/coa/${editing.id}` : "/api/coa";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? {
            name,
            normalBalance,
            isCashAccount,
            cashBankKind: isCashAccount ? cashBankKind : null,
            cashFlowCategory,
            description: description || null,
          }
        : {
            code,
            name,
            type,
            normalBalance,
            level,
            isHeader,
            isCashAccount,
            cashBankKind: isCashAccount ? cashBankKind : null,
            cashFlowCategory,
            parentId: parentId || null,
            description: description || null,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan akun.");
      setShowModal(false);
      await loadAccounts();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(acc: CoaAccount) {
    try {
      const res = await fetch(`/api/coa/${acc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !acc.isActive }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengubah status akun.");
      await loadAccounts();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal mengubah status akun.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Chart of Accounts (PSAK)</h1>
          <p className="text-sm text-slate-500">
            Struktur bagan akun standar PSAK Umum / SAK Entitas Privat. Hanya akun detail yang dapat diposting.
          </p>
        </div>
        {canEdit && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Tambah Akun
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau nama akun..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(TYPE_LABELS).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTypeFilter(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === k
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Akun</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3">Saldo Normal</th>
                <th className="px-4 py-3">Kategori Arus Kas</th>
                <th className="px-4 py-3 text-right">Saldo Terposting</th>
                <th className="px-4 py-3 text-center">Status</th>
                {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                    Memuat bagan akun...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada akun yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => (
                  <tr
                    key={acc.id}
                    className={`${acc.isHeader ? "bg-slate-50/80 font-semibold" : "hover:bg-slate-50"} ${
                      !acc.isActive ? "opacity-55" : ""
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{acc.code}</td>
                    <td className="px-4 py-2.5">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${(acc.level - 1) * 16}px` }}
                      >
                        <span className={acc.isHeader ? "text-slate-900" : "text-slate-800"}>
                          {acc.name}
                        </span>
                        {acc.isHeader && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            HEADER
                          </span>
                        )}
                        {acc.isCashAccount && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            KAS/BANK
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{acc.type}</td>
                    <td className="px-4 py-2.5 text-xs">
                      <span
                        className={`rounded px-2 py-0.5 font-medium ${
                          acc.normalBalance === "DEBIT"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-purple-50 text-purple-700"
                        }`}
                      >
                        {acc.normalBalance}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {acc.isCashAccount ? "Kas & Setara Kas" : acc.cashFlowCategory}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-medium text-slate-900">
                      {acc.isHeader ? "-" : formatIDR(acc.balance)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          acc.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {acc.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(acc)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Edit akun"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {!acc.isSystem && (
                            <button
                              onClick={() => toggleActive(acc)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title={acc.isActive ? "Nonaktifkan" : "Aktifkan"}
                            >
                              {acc.isActive ? (
                                <X className="h-3.5 w-3.5 text-rose-600" />
                              ) : (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              {editing ? `Edit Akun ${editing.code}` : "Tambah Akun PSAK Baru"}
            </h2>
            {formError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-sm">
              {!editing && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Kode Akun (mis. 6-2109)
                    </label>
                    <input
                      type="text"
                      required
                      value={code}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCode(val);
                        const first = val.charAt(0);
                        if (first === "1") {
                          setType("ASSET");
                          setNormalBalance("DEBIT");
                        } else if (first === "2") {
                          setType("LIABILITY");
                          setNormalBalance("CREDIT");
                        } else if (first === "3") {
                          setType("EQUITY");
                          setNormalBalance("CREDIT");
                        } else if (first === "4") {
                          setType("REVENUE");
                          setNormalBalance("CREDIT");
                        } else if (["5", "6", "7"].includes(first)) {
                          setType("EXPENSE");
                          setNormalBalance("DEBIT");
                        }
                      }}
                      placeholder="1-1104"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Tipe</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as CoaAccount["type"])}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    >
                      <option value="ASSET">ASSET</option>
                      <option value="LIABILITY">LIABILITY</option>
                      <option value="EQUITY">EQUITY</option>
                      <option value="REVENUE">REVENUE</option>
                      <option value="EXPENSE">EXPENSE</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nama Akun</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Saldo Normal
                  </label>
                  <select
                    value={normalBalance}
                    onChange={(e) => setNormalBalance(e.target.value as NormalBalance)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="DEBIT">DEBIT</option>
                    <option value="CREDIT">CREDIT</option>
                  </select>
                </div>

                {!editing && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Akun Induk (Header)
                    </label>
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    >
                      <option value="">-- Tanpa Induk --</option>
                      {headerOptions.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.code} - {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {!isHeader && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Kategori Arus Kas
                    </label>
                    <select
                      value={isCashAccount ? "NONE" : cashFlowCategory}
                      disabled={isCashAccount}
                      onChange={(e) => setCashFlowCategory(e.target.value as CashFlowCategory)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                    >
                      <option value="NONE">NONE (Laba Rugi / Kas)</option>
                      <option value="OPERATING">OPERATING (Operasi)</option>
                      <option value="INVESTING">INVESTING (Investasi)</option>
                      <option value="FINANCING">FINANCING (Pendanaan)</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={isCashAccount}
                        onChange={(e) => setIsCashAccount(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Akun Kas / Setara Kas
                    </label>
                    {isCashAccount && (
                      <select
                        value={cashBankKind}
                        onChange={(e) => setCashBankKind(e.target.value as CashBankKind)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      >
                        <option value="CASH">Jenis: Kas (Buku Kas)</option>
                        <option value="BANK">Jenis: Bank (Buku Bank)</option>
                      </select>
                    )}
                  </div>
                </div>
              )}

              {!editing && (
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isHeader}
                      onChange={(e) => {
                        setIsHeader(e.target.checked);
                        setLevel(e.target.checked ? 3 : 4);
                      }}
                      className="rounded border-slate-300"
                    />
                    Jadikan Akun Header (Tidak bisa diposting langsung)
                  </label>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
