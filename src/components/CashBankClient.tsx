"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Search,
  Wallet,
  Landmark,
  FileBarChart2,
} from "lucide-react";
import type { CashBankDirection, CashBankKind, CashBankStatus, Role } from "@prisma/client";
import { formatDateID, formatIDR } from "@/lib/format";

interface CashBankAccountOption {
  id: string;
  code: string;
  name: string;
  cashBankKind: CashBankKind | null;
  balance: number;
}

interface CounterAccountOption {
  id: string;
  code: string;
  name: string;
  type: string;
}

interface CashBankTxDTO {
  id: string;
  transactionNumber: string;
  bookKind: CashBankKind;
  date: string;
  direction: CashBankDirection;
  amount: number;
  description: string;
  reference: string | null;
  status: CashBankStatus;
  cashBankAccount: { id: string; code: string; name: string };
  counterAccount: { id: string; code: string; name: string };
  journalEntry: { id: string; entryNumber: string; status: string };
  createdBy: { id: string; name: string };
  reversedBy: { id: string; name: string } | null;
  reversalReason: string | null;
}

export function CashBankClient({
  bookKind,
  userRole,
}: {
  bookKind: CashBankKind;
  userRole: Role;
}) {
  const canCreate = userRole === "ADMIN" || userRole === "ACCOUNTANT" || userRole === "KASIR";
  const canViewJournals = userRole !== "KASIR";

  const title = bookKind === "CASH" ? "Buku Kas" : "Buku Bank";
  const subtitle =
    bookKind === "CASH"
      ? "Pencatatan cepat pemasukan dan pengeluaran Kas Tunai (Cash on Hand) dengan jurnal otomatis."
      : "Pencatatan cepat mutasi rekening Bank dengan jurnal double-entry otomatis.";

  const [cashBankAccounts, setCashBankAccounts] = useState<CashBankAccountOption[]>([]);
  const [counterAccounts, setCounterAccounts] = useState<CounterAccountOption[]>([]);
  const [transactions, setTransactions] = useState<CashBankTxDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterAccountId, setFilterAccountId] = useState("");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Quick-entry form state
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [direction, setDirection] = useState<CashBankDirection>("IN");
  const [cashBankAccountId, setCashBankAccountId] = useState("");
  const [counterAccountId, setCounterAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    transactionNumber: string;
    journalEntryNumber: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ kind: bookKind });
      if (filterAccountId) qs.set("cashBankAccountId", filterAccountId);
      if (search.trim()) qs.set("search", search.trim());
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);

      const [optRes, txRes] = await Promise.all([
        fetch(`/api/cash-bank/options?kind=${bookKind}`),
        fetch(`/api/cash-bank?${qs.toString()}`),
      ]);
      const [optJson, txJson] = await Promise.all([optRes.json(), txRes.json()]);
      if (!optRes.ok) throw new Error(optJson.error || "Gagal memuat opsi akun.");
      if (!txRes.ok) throw new Error(txJson.error || "Gagal memuat transaksi.");

      setCashBankAccounts(optJson.cashBankAccounts);
      setCounterAccounts(optJson.counterAccounts);
      setTransactions(txJson.transactions);

      if (optJson.cashBankAccounts.length > 0) {
        setCashBankAccountId((prev) =>
          prev && optJson.cashBankAccounts.some((a: CashBankAccountOption) => a.id === prev)
            ? prev
            : optJson.cashBankAccounts[0].id
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [bookKind, filterAccountId, search, startDate, endDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const availableCounterAccounts = useMemo(
    () => counterAccounts.filter((a) => a.id !== cashBankAccountId),
    [counterAccounts, cashBankAccountId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setSuccessInfo(null);
    try {
      const res = await fetch("/api/cash-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookKind,
          date,
          direction,
          cashBankAccountId,
          counterAccountId,
          amount: Number(amount),
          description,
          reference: reference || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan transaksi.");

      setSuccessInfo({
        transactionNumber: json.transaction.transactionNumber,
        journalEntryNumber: json.transaction.journalEntry.entryNumber,
      });
      setAmount("");
      setDescription("");
      setReference("");
      await loadAll();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <Link
          href={`/cash-bank-reports?kind=${bookKind}`}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <FileBarChart2 className="h-4 w-4 text-brand-600" />
          Laporan {title}
        </Link>
      </div>

      {/* Balances per Cash/Bank Account */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cashBankAccounts.map((acc) => (
          <div
            key={acc.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="min-w-0">
              <p className="font-mono text-xs text-slate-400">{acc.code}</p>
              <p className="truncate text-sm font-semibold text-slate-800">{acc.name}</p>
              <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                {formatIDR(acc.balance)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 text-brand-600">
              {bookKind === "CASH" ? (
                <Wallet className="h-5 w-5" />
              ) : (
                <Landmark className="h-5 w-5" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Entry Form */}
      {canCreate && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Input Transaksi {title} Cepat
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setDirection("IN")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  direction === "IN"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5" /> Pemasukan
              </button>
              <button
                type="button"
                onClick={() => setDirection("OUT")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  direction === "OUT"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" /> Pengeluaran
              </button>
            </div>
          </div>

          {successInfo && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Transaksi <strong>{successInfo.transactionNumber}</strong> berhasil disimpan dan
                otomatis dijurnal dengan nomor{" "}
                <strong className="font-mono">{successInfo.journalEntryNumber}</strong>.
              </span>
            </div>
          )}

          {formError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tanggal Transaksi
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Akun {bookKind === "CASH" ? "Kas" : "Bank"}
              </label>
              <select
                required
                value={cashBankAccountId}
                onChange={(e) => setCashBankAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {cashBankAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} - {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Akun Lawan (Postable COA)
              </label>
              <select
                required
                value={counterAccountId}
                onChange={(e) => setCounterAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Akun Lawan --</option>
                {availableCounterAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} - {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Jumlah (Rp)
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 250000"
                className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Keterangan / Deskripsi
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Pembayaran penjualan tunai / Beli ATK"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nomor Referensi (Opsional)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="No. Bukti / Kwitansi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-3">
              <p className="text-xs text-slate-500">
                Jurnal otomatis:{" "}
                {direction === "IN" ? (
                  <span>
                    <strong>Debit</strong> Akun {bookKind === "CASH" ? "Kas" : "Bank"} •{" "}
                    <strong>Kredit</strong> Akun Lawan
                  </span>
                ) : (
                  <span>
                    <strong>Debit</strong> Akun Lawan • <strong>Kredit</strong> Akun{" "}
                    {bookKind === "CASH" ? "Kas" : "Bank"}
                  </span>
                )}
              </p>
              <button
                type="submit"
                disabled={submitting || !cashBankAccountId}
                className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {submitting ? "Menyimpan & Menjurnal..." : "Simpan Transaksi"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter & Transaction List */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. bukti, no. jurnal, atau keterangan..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={filterAccountId}
          onChange={(e) => setFilterAccountId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">Semua Akun {bookKind === "CASH" ? "Kas" : "Bank"}</option>
          {cashBankAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} - {a.name}
            </option>
          ))}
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

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Transaksi</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Akun {bookKind === "CASH" ? "Kas" : "Bank"}</th>
                <th className="px-4 py-3">Akun Lawan</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Jumlah</th>
                <th className="px-4 py-3">Status & Jurnal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Memuat transaksi {title}...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Belum ada transaksi {title.toLowerCase()}.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-600">{formatDateID(tx.date)}</td>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800">
                      {tx.transactionNumber}
                      {tx.reference && (
                        <div className="font-sans text-[11px] font-normal text-slate-400">
                          Ref: {tx.reference}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {tx.direction === "IN" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <ArrowDownLeft className="h-3 w-3" /> Masuk
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          <ArrowUpRight className="h-3 w-3" /> Keluar
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">
                      <span className="font-mono text-slate-500">{tx.cashBankAccount.code}</span>{" "}
                      {tx.cashBankAccount.name}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">
                      <span className="font-mono text-slate-500">{tx.counterAccount.code}</span>{" "}
                      {tx.counterAccount.name}
                    </td>
                    <td className="max-w-xs px-4 py-2.5 text-slate-800">
                      <div className="truncate">{tx.description}</div>
                        {tx.reversalReason && (
                        <div className="text-[11px] text-rose-600">
                          Alasan void: {tx.reversalReason}
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatIDR(tx.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            tx.journalEntry.status === "POSTED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {tx.journalEntry.status === "POSTED" ? "Sudah dijurnal" : "VOID"}
                        </span>
                        {canViewJournals ? (
                          <Link
                            href={`/journals?search=${tx.journalEntry.entryNumber}`}
                            className="font-mono text-[11px] font-medium text-brand-600 hover:underline"
                          >
                            {tx.journalEntry.entryNumber}
                          </Link>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-500">
                            {tx.journalEntry.entryNumber}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
