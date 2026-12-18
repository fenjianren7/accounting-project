"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import type { CashBankKind } from "@prisma/client";
import { formatDateID, formatIDR } from "@/lib/format";
import type { CashBankPeriodMode, CashBankReportResult } from "@/services/accounting/cash-bank-rules";

interface AccountOption {
  id: string;
  code: string;
  name: string;
}

const MONTHS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

export function CashBankReportsClient({ initialKind = "CASH" }: { initialKind?: CashBankKind }) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const [bookKind, setBookKind] = useState<CashBankKind>(initialKind);
  const [mode, setMode] = useState<CashBankPeriodMode>("monthly");
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [cashBankAccountId, setCashBankAccountId] = useState("");

  const [date, setDate] = useState(today);
  const [weekStart, setWeekStart] = useState(today);
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());

  const [report, setReport] = useState<CashBankReportResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadAccounts() {
      const res = await fetch(`/api/cash-bank/options?kind=${bookKind}`);
      const json = await res.json();
      if (res.ok) {
        setAccounts(json.cashBankAccounts);
        setCashBankAccountId("");
      }
    }
    loadAccounts();
  }, [bookKind]);

  const buildQuery = useCallback(() => {
    const qs = new URLSearchParams({
      kind: bookKind,
      mode,
      date,
      weekStart,
      month: String(month),
      year: String(year),
    });
    if (cashBankAccountId) qs.set("cashBankAccountId", cashBankAccountId);
    return qs;
  }, [bookKind, mode, cashBankAccountId, date, weekStart, month, year]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/cash-bank/reports?${buildQuery().toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat laporan.");
      setReport(json.report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleExport(format: "pdf" | "xlsx") {
    const qs = buildQuery();
    qs.set("format", format);
    window.open(`/api/cash-bank/reports/export?${qs.toString()}`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 print:hidden sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laporan Buku Kas & Buku Bank</h1>
          <p className="text-sm text-slate-500">
            Pantau mutasi pemasukan, pengeluaran, saldo awal, dan saldo berjalan harian, mingguan, maupun bulanan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export PDF
          </button>
          <button
            onClick={() => handleExport("xlsx")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setBookKind("CASH")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                bookKind === "CASH"
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Buku Kas
            </button>
            <button
              onClick={() => setBookKind("BANK")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                bookKind === "BANK"
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Buku Bank
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1">
            {[
              { id: "daily", label: "Harian" },
              { id: "weekly", label: "Mingguan (7 Hari)" },
              { id: "monthly", label: "Bulanan" },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id as CashBankPeriodMode)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  mode === m.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Akun {bookKind === "CASH" ? "Kas" : "Bank"}
            </label>
            <select
              value={cashBankAccountId}
              onChange={(e) => setCashBankAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">
                Semua Akun {bookKind === "CASH" ? "Kas" : "Bank"}
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} - {a.name}
                </option>
              ))}
            </select>
          </div>

          {mode === "daily" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {mode === "weekly" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Tanggal Mulai (7 Hari)
              </label>
              <input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {mode === "monthly" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Bulan</label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tahun</label>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Menghitung laporan {bookKind === "CASH" ? "Buku Kas" : "Buku Bank"}...
        </div>
      ) : (
        report && (
          <div className="space-y-4">
            <div className="hidden print:block">
              <h2 className="text-xl font-bold text-slate-900">
                LAPORAN {report.bookKind === "CASH" ? "BUKU KAS" : "BUKU BANK"}
              </h2>
              <p className="text-xs text-slate-600">
                {report.accountFilterLabel} • Periode {formatDateID(report.startDate)} s.d.{" "}
                {formatDateID(report.endDate)}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <SummaryCard label="Saldo Awal" value={formatIDR(report.openingBalance)} />
              <SummaryCard
                label="Total Pemasukan"
                value={formatIDR(report.totalCashIn)}
                tone="emerald"
              />
              <SummaryCard
                label="Total Pengeluaran"
                value={formatIDR(report.totalCashOut)}
                tone="rose"
              />
              <SummaryCard
                label="Saldo Akhir Periode"
                value={formatIDR(report.closingBalance)}
                tone="brand"
              />
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-800">
                {report.accountFilterLabel} — {formatDateID(report.startDate)} s.d.{" "}
                {formatDateID(report.endDate)}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">No. Bukti / Jurnal</th>
                      <th className="px-4 py-3">Keterangan</th>
                      <th className="px-4 py-3">Akun Lawan</th>
                      <th className="px-4 py-3 text-right">Pemasukan</th>
                      <th className="px-4 py-3 text-right">Pengeluaran</th>
                      <th className="px-4 py-3 text-right">Saldo Berjalan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-slate-50/60 italic text-slate-600">
                      <td className="px-4 py-2.5" colSpan={6}>
                        Saldo Awal Sebelum {formatDateID(report.startDate)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                        {formatIDR(report.openingBalance)}
                      </td>
                    </tr>
                    {report.entries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                          Tidak ada transaksi pada periode ini.
                        </td>
                      </tr>
                    ) : (
                      report.entries.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 text-slate-600">{formatDateID(row.date)}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                            {row.transactionNumber && (
                              <div className="font-semibold text-slate-900">
                                {row.transactionNumber}
                              </div>
                            )}
                            <div className="text-slate-500">{row.entryNumber}</div>
                          </td>
                          <td className="px-4 py-2.5 text-slate-800">
                            <div>{row.description}</div>
                            {row.status === "REVERSAL" && (
                              <span className="mt-1 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                Jurnal pembalik
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-700">
                            {row.counterAccountLabel}
                          </td>
                          <td className="tabular-nums px-4 py-2.5 text-right text-emerald-700">
                            {row.cashIn > 0 ? formatIDR(row.cashIn) : "-"}
                          </td>
                          <td className="tabular-nums px-4 py-2.5 text-right text-rose-700">
                            {row.cashOut > 0 ? formatIDR(row.cashOut) : "-"}
                          </td>
                          <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                            {formatIDR(row.runningBalance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-right">
                        Total Pemasukan, Pengeluaran & Saldo Akhir
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-emerald-700">
                        {formatIDR(report.totalCashIn)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-rose-700">
                        {formatIDR(report.totalCashOut)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatIDR(report.closingBalance)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "emerald" | "rose" | "brand";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50/50 text-emerald-800"
      : tone === "rose"
      ? "border-rose-200 bg-rose-50/50 text-rose-800"
      : tone === "brand"
      ? "border-brand-200 bg-brand-50/50 text-brand-950"
      : "border-slate-200 bg-white text-slate-900";

  return (
    <div className={`rounded-xl border p-4 shadow-sm ${toneClass}`}>
      <p className="text-xs font-medium opacity-80">{label}</p>
      <p className="tabular-nums mt-1 text-lg font-bold">{value}</p>
    </div>
  );
}
