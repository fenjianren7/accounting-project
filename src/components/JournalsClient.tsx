"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Ban,
  Send,
  Pencil,
  Scale,
} from "lucide-react";
import type { JournalStatus, Role } from "@prisma/client";
import { formatDateID, formatIDR } from "@/lib/format";
import { JournalStatusBadge } from "./StatusBadge";

interface AccountOption {
  id: string;
  code: string;
  name: string;
  isHeader: boolean;
  isActive: boolean;
}

interface JournalDTO {
  id: string;
  entryNumber: string;
  date: string;
  reference: string | null;
  description: string;
  status: JournalStatus;
  totalDebit: number;
  totalCredit: number;
  createdBy: { id: string; name: string };
  postedBy: { id: string; name: string } | null;
  voidReason: string | null;
  lines: Array<{
    id: string;
    accountId: string;
    accountCode: string;
    accountName: string;
    description: string | null;
    debit: number;
    credit: number;
  }>;
}

interface DraftLine {
  accountId: string;
  description: string;
  debit: string;
  credit: string;
}

export function JournalsClient({ userRole }: { userRole: Role }) {
  const canWrite = userRole === "ADMIN" || userRole === "ACCOUNTANT";
  const [journals, setJournals] = useState<JournalDTO[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Builder Modal state
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([
    { accountId: "", description: "", debit: "", credit: "" },
    { accountId: "", description: "", debit: "", credit: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // Void modal
  const [voidTarget, setVoidTarget] = useState<JournalDTO | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);

      const [jRes, cRes] = await Promise.all([
        fetch(`/api/journals?${qs.toString()}`),
        fetch("/api/coa?includeInactive=false"),
      ]);
      const [jJson, cJson] = await Promise.all([jRes.json(), cRes.json()]);
      if (!jRes.ok) throw new Error(jJson.error || "Gagal memuat jurnal.");
      if (!cRes.ok) throw new Error(cJson.error || "Gagal memuat COA.");
      setJournals(jJson.journals);
      setAccounts(cJson.accounts.filter((a: AccountOption) => !a.isHeader && a.isActive));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    const debitCents = lines.reduce(
      (sum, l) => sum + Math.round((parseFloat(l.debit || "0") || 0) * 100),
      0
    );
    const creditCents = lines.reduce(
      (sum, l) => sum + Math.round((parseFloat(l.credit || "0") || 0) * 100),
      0
    );
    const diffCents = debitCents - creditCents;
    return {
      debit: debitCents / 100,
      credit: creditCents / 100,
      diff: Math.abs(diffCents) / 100,
      rawDiffCents: diffCents,
      isBalanced: debitCents > 0 && debitCents === creditCents,
    };
  }, [lines]);

  function openNewJournal() {
    setEditingId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setReference("");
    setDescription("");
    setLines([
      { accountId: "", description: "", debit: "", credit: "" },
      { accountId: "", description: "", debit: "", credit: "" },
    ]);
    setBuilderError(null);
    setShowBuilder(true);
  }

  function openEditDraft(j: JournalDTO) {
    setEditingId(j.id);
    setDate(j.date);
    setReference(j.reference || "");
    setDescription(j.description);
    setLines(
      j.lines.map((l) => ({
        accountId: l.accountId,
        description: l.description || "",
        debit: l.debit > 0 ? String(l.debit) : "",
        credit: l.credit > 0 ? String(l.credit) : "",
      }))
    );
    setBuilderError(null);
    setShowBuilder(true);
  }

  function updateLine(idx: number, field: keyof DraftLine, value: string) {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        if (field === "debit" && Number(value) > 0) {
          return { ...l, debit: value, credit: "" };
        }
        if (field === "credit" && Number(value) > 0) {
          return { ...l, credit: value, debit: "" };
        }
        return { ...l, [field]: value };
      })
    );
  }

  function autoBalanceLastLine() {
    if (lines.length === 0 || totals.rawDiffCents === 0) return;
    const lastIdx = lines.length - 1;
    const target = lines[lastIdx];
    const currentLineDiff =
      Math.round((parseFloat(target.debit || "0") || 0) * 100) -
      Math.round((parseFloat(target.credit || "0") || 0) * 100);
    const otherNet = totals.rawDiffCents - currentLineDiff;

    setLines((prev) =>
      prev.map((l, idx) => {
        if (idx !== lastIdx) return l;
        if (otherNet > 0) {
          return { ...l, debit: "", credit: (otherNet / 100).toFixed(2).replace(/\.00$/, "") };
        }
        if (otherNet < 0) {
          return { ...l, debit: (Math.abs(otherNet) / 100).toFixed(2).replace(/\.00$/, ""), credit: "" };
        }
        return l;
      })
    );
  }

  async function saveJournal(postImmediately: boolean) {
    setSubmitting(true);
    setBuilderError(null);
    try {
      const payloadLines = lines.map((l) => ({
        accountId: l.accountId,
        description: l.description || null,
        debit: l.debit ? Number(l.debit) : 0,
        credit: l.credit ? Number(l.credit) : 0,
      }));

      const url = editingId ? `/api/journals/${editingId}` : "/api/journals";
      const method = editingId ? "PATCH" : "POST";
      const body = editingId
        ? { date, reference: reference || null, description, lines: payloadLines }
        : {
            date,
            reference: reference || null,
            description,
            postImmediately,
            lines: payloadLines,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan jurnal.");

      if (editingId && postImmediately) {
        const pRes = await fetch(`/api/journals/${editingId}/post`, { method: "POST" });
        const pJson = await pRes.json();
        if (!pRes.ok) throw new Error(pJson.error || "Draft tersimpan, gagal posting.");
      }

      setShowBuilder(false);
      await loadData();
    } catch (e) {
      setBuilderError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePost(id: string) {
    if (!confirm("Posting jurnal ini? Setelah diposting, jurnal tidak dapat diubah.")) return;
    const res = await fetch(`/api/journals/${id}/post`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Gagal posting jurnal.");
      return;
    }
    await loadData();
  }

  async function handleDeleteDraft(id: string) {
    if (!confirm("Hapus draft jurnal ini?")) return;
    const res = await fetch(`/api/journals/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Gagal menghapus draft.");
      return;
    }
    await loadData();
  }

  async function handleConfirmVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!voidTarget) return;
    const res = await fetch(`/api/journals/${voidTarget.id}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: voidReason }),
    });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Gagal mem-void jurnal.");
      return;
    }
    setVoidTarget(null);
    setVoidReason("");
    await loadData();
  }

  function exportJournals(format: "pdf" | "xlsx") {
    const qs = new URLSearchParams({ type: "journals", format });
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    window.open(`/api/reports/export?${qs.toString()}`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Jurnal Umum</h1>
          <p className="text-sm text-slate-500">
            Pencatatan transaksi double-entry dengan validasi keseimbangan debit & kredit otomatis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportJournals("pdf")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
          <button
            onClick={() => exportJournals("xlsx")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          {canWrite && (
            <button
              onClick={openNewJournal}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Buat Jurnal
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. jurnal, referensi, atau deskripsi..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="ALL">Semua Status</option>
          <option value="POSTED">POSTED</option>
          <option value="DRAFT">DRAFT</option>
          <option value="VOID">VOID</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Memuat daftar jurnal...
          </div>
        ) : journals.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada jurnal yang sesuai filter.
          </div>
        ) : (
          journals.map((j) => (
            <div key={j.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {j.entryNumber}
                  </span>
                  <JournalStatusBadge status={j.status} />
                  <span className="text-xs text-slate-500">{formatDateID(j.date)}</span>
                  {j.reference && (
                    <span className="rounded bg-slate-200/70 px-2 py-0.5 text-xs text-slate-700">
                      Ref: {j.reference}
                    </span>
                  )}
                </div>

                {canWrite && (
                  <div className="flex items-center gap-2">
                    {j.status === "DRAFT" && (
                      <>
                        <button
                          onClick={() => openEditDraft(j)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          onClick={() => handlePost(j.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Send className="h-3 w-3" /> Posting
                        </button>
                        <button
                          onClick={() => handleDeleteDraft(j.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" /> Hapus
                        </button>
                      </>
                    )}
                    {j.status === "POSTED" && (
                      <button
                        onClick={() => {
                          setVoidTarget(j);
                          setVoidReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Ban className="h-3 w-3" /> Void
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="px-5 py-3">
                <p className="mb-2 text-sm font-medium text-slate-800">{j.description}</p>
                {j.voidReason && (
                  <p className="mb-2 rounded bg-rose-50 px-2.5 py-1 text-xs text-rose-700">
                    Alasan Void: {j.voidReason}
                  </p>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="py-1.5 pr-3">Kode</th>
                        <th className="py-1.5 pr-3">Nama Akun</th>
                        <th className="py-1.5 pr-3">Keterangan Baris</th>
                        <th className="py-1.5 pr-3 text-right">Debit</th>
                        <th className="py-1.5 text-right">Kredit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {j.lines.map((l) => (
                        <tr key={l.id}>
                          <td className="py-1.5 pr-3 font-mono text-slate-600">{l.accountCode}</td>
                          <td className="py-1.5 pr-3 font-medium text-slate-800">{l.accountName}</td>
                          <td className="py-1.5 pr-3 text-slate-500">{l.description || "-"}</td>
                          <td className="tabular-nums py-1.5 pr-3 text-right text-slate-900">
                            {l.debit > 0 ? formatIDR(l.debit) : "-"}
                          </td>
                          <td className="tabular-nums py-1.5 text-right text-slate-900">
                            {l.credit > 0 ? formatIDR(l.credit) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-slate-200 font-semibold text-slate-900">
                      <tr>
                        <td colSpan={3} className="py-2 text-right pr-3">
                          Total
                        </td>
                        <td className="tabular-nums py-2 pr-3 text-right">
                          {formatIDR(j.totalDebit)}
                        </td>
                        <td className="tabular-nums py-2 text-right">
                          {formatIDR(j.totalCredit)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Journal Builder Modal */}
      {showBuilder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Edit Draft Jurnal Umum" : "Buat Jurnal Umum Baru"}
            </h2>

            {builderError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {builderError}
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  No. Bukti / Referensi (Opsional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="INV-001 / BKK-12"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Deskripsi Transaksi
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Pembayaran sewa ruko bulan ini"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Akun PSAK</th>
                    <th className="px-3 py-2.5">Keterangan Baris</th>
                    <th className="px-3 py-2.5 text-right">Debit (Rp)</th>
                    <th className="px-3 py-2.5 text-right">Kredit (Rp)</th>
                    <th className="px-2 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="px-2 py-2">
                        <select
                          value={line.accountId}
                          onChange={(e) => updateLine(idx, "accountId", e.target.value)}
                          className="w-full min-w-[220px] rounded border border-slate-300 px-2 py-1.5 text-xs"
                        >
                          <option value="">-- Pilih Akun --</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={line.description}
                          onChange={(e) => updateLine(idx, "description", e.target.value)}
                          placeholder="Opsional"
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.debit}
                          onChange={(e) => updateLine(idx, "debit", e.target.value)}
                          placeholder="0"
                          className="tabular-nums w-32 rounded border border-slate-300 px-2 py-1.5 text-right text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.credit}
                          onChange={(e) => updateLine(idx, "credit", e.target.value)}
                          placeholder="0"
                          className="tabular-nums w-32 rounded border border-slate-300 px-2 py-1.5 text-right text-xs"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        {lines.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="rounded p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { accountId: "", description: "", debit: "", credit: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Baris
                </button>
                {totals.diff > 0 && (
                  <button
                    type="button"
                    onClick={autoBalanceLastLine}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    <Scale className="h-3.5 w-3.5" /> Seimbangkan Baris Terakhir
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span>
                  Total Debit:{" "}
                  <strong className="tabular-nums text-slate-900">{formatIDR(totals.debit)}</strong>
                </span>
                <span>
                  Total Kredit:{" "}
                  <strong className="tabular-nums text-slate-900">{formatIDR(totals.credit)}</strong>
                </span>
                {totals.isBalanced ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> SEIMBANG
                  </span>
                ) : (
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                    Selisih: {formatIDR(totals.diff)}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting || !totals.isBalanced}
                onClick={() => saveJournal(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                disabled={submitting || !totals.isBalanced}
                onClick={() => saveJournal(true)}
                className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "Simpan & Posting"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Void Jurnal {voidTarget.entryNumber}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Jurnal yang di-void akan dikeluarkan dari Buku Besar dan Laporan Keuangan namun tetap tersimpan dalam jejak audit.
            </p>
            <form onSubmit={handleConfirmVoid} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Alasan Void (Wajib)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Contoh: Kesalahan nominal / salah pilih akun"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Konfirmasi Void
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
