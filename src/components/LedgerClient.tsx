"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { formatDateID, formatIDR } from "@/lib/format";

interface AccountOption {
  id: string;
  code: string;
  name: string;
  isHeader: boolean;
}

interface LedgerData {
  account: {
    id: string;
    code: string;
    name: string;
    type: string;
    normalBalance: string;
  };
  startDate: string;
  endDate: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  entries: Array<{
    lineId: string;
    journalId: string;
    entryNumber: string;
    date: string;
    reference: string | null;
    journalDescription: string;
    lineDescription: string | null;
    debit: number;
    credit: number;
    runningBalance: number;
  }>;
}

export function LedgerClient() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [accountId, setAccountId] = useState("");
  const [startDate, setStartDate] = useState(`${year}-01-01`);
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [ledger, setLedger] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadAccounts() {
      const res = await fetch("/api/coa");
      const json = await res.json();
      if (res.ok) {
        const detailAccounts = json.accounts.filter((a: AccountOption) => !a.isHeader);
        setAccounts(detailAccounts);
        if (detailAccounts.length > 0) {
          const defaultCash = detailAccounts.find((a: AccountOption) => a.code === "1-1103") || detailAccounts[0];
          setAccountId(defaultCash.id);
        }
      }
    }
    loadAccounts();
  }, []);

  const loadLedger = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ accountId, startDate, endDate });
      const res = await fetch(`/api/ledger?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat buku besar.");
      setLedger(json.ledger);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [accountId, startDate, endDate]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  function exportLedger(format: "pdf" | "xlsx") {
    if (!accountId) return;
    const qs = new URLSearchParams({
      type: "ledger",
      format,
      accountId,
      startDate,
      endDate,
    });
    window.open(`/api/reports/export?${qs.toString()}`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Buku Besar (General Ledger)</h1>
          <p className="text-sm text-slate-500">
            Rincian mutasi debit, kredit, dan saldo berjalan per akun berdasarkan jurnal terposting.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportLedger("pdf")}
            disabled={!accountId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export PDF
          </button>
          <button
            onClick={() => exportLedger("xlsx")}
            disabled={!accountId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
          </button>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Pilih Akun</label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} - {a.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Dari Tanggal</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Sampai Tanggal</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {ledger && !loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <SummaryBox label="Saldo Awal" value={formatIDR(ledger.openingBalance)} />
            <SummaryBox label="Total Mutasi Debit" value={formatIDR(ledger.totalDebit)} />
            <SummaryBox label="Total Mutasi Kredit" value={formatIDR(ledger.totalCredit)} />
            <SummaryBox
              label="Saldo Akhir"
              value={formatIDR(ledger.closingBalance)}
              highlight
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-800">
              {ledger.account.code} — {ledger.account.name}{" "}
              <span className="ml-2 text-xs font-normal text-slate-500">
                (Saldo Normal: {ledger.account.normalBalance})
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">No. Jurnal</th>
                    <th className="px-4 py-3">Referensi</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Kredit</th>
                    <th className="px-4 py-3 text-right">Saldo Berjalan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/50 italic text-slate-600">
                    <td className="px-4 py-2.5" colSpan={6}>
                      Saldo Awal Sebelum {formatDateID(ledger.startDate)}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatIDR(ledger.openingBalance)}
                    </td>
                  </tr>
                  {ledger.entries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Tidak ada mutasi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    ledger.entries.map((row) => (
                      <tr key={row.lineId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-600">{formatDateID(row.date)}</td>
                        <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-800">
                          {row.entryNumber}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {row.reference || "-"}
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {row.lineDescription || row.journalDescription}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right text-slate-900">
                          {row.debit > 0 ? formatIDR(row.debit) : "-"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right text-slate-900">
                          {row.credit > 0 ? formatIDR(row.credit) : "-"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                          {formatIDR(row.runningBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SummaryBox({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${
        highlight ? "border-brand-200 bg-brand-50/50" : "border-slate-200 bg-white"
      }`}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
