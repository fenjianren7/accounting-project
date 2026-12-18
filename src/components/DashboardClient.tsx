"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  TrendingUp,
  Landmark,
  ReceiptText,
} from "lucide-react";
import { formatDateID, formatIDR } from "@/lib/format";
import { JournalStatusBadge } from "./StatusBadge";
import type { JournalStatus } from "@prisma/client";

interface DashboardData {
  period: { startDate: string; endDate: string };
  kpis: {
    cashBalance: number;
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
    totalRevenue: number;
    totalExpenses: number;
    netIncome: number;
    isBalanceSheetBalanced: boolean;
  };
  counts: { draft: number; posted: number; void: number };
  recentJournals: Array<{
    id: string;
    entryNumber: string;
    date: string;
    description: string;
    status: JournalStatus;
    totalAmount: number;
  }>;
}

export function DashboardClient() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const [startDate, setStartDate] = useState(`${year}-01-01`);
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard?startDate=${startDate}&endDate=${endDate}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal memuat dashboard.");
        if (active) setData(json);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [startDate, endDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Keuangan</h1>
          <p className="text-sm text-slate-500">
            Ringkasan posisi keuangan dan kinerja usaha berdasarkan jurnal terposting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <span className="text-xs text-slate-500">s.d.</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                title="Kas & Setara Kas"
                value={formatIDR(data.kpis.cashBalance)}
                icon={<Wallet className="h-5 w-5 text-brand-600" />}
                subtitle="Saldo per tanggal akhir"
              />
              <KpiCard
                title="Total Aset"
                value={formatIDR(data.kpis.totalAssets)}
                icon={<Landmark className="h-5 w-5 text-indigo-600" />}
                subtitle={`Liabilitas: ${formatIDR(data.kpis.totalLiabilities)}`}
              />
              <KpiCard
                title="Total Pendapatan"
                value={formatIDR(data.kpis.totalRevenue)}
                icon={<TrendingUp className="h-5 w-5 text-emerald-600" />}
                subtitle={`Beban & HPP: ${formatIDR(data.kpis.totalExpenses)}`}
              />
              <KpiCard
                title="Laba (Rugi) Bersih"
                value={formatIDR(data.kpis.netIncome)}
                icon={<ReceiptText className="h-5 w-5 text-amber-600" />}
                subtitle={`Ekuitas: ${formatIDR(data.kpis.totalEquity)}`}
                highlight={data.kpis.netIncome >= 0 ? "positive" : "negative"}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Jurnal Terbaru</h2>
                  <Link
                    href="/journals"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {data.recentJournals.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Belum ada transaksi jurnal tercatat.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">No. Jurnal</th>
                          <th className="py-2 pr-3">Tanggal</th>
                          <th className="py-2 pr-3">Deskripsi</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Nilai</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.recentJournals.map((j) => (
                          <tr key={j.id} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-mono text-xs font-medium text-slate-800">
                              {j.entryNumber}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">{formatDateID(j.date)}</td>
                            <td className="max-w-xs truncate py-2.5 pr-3 text-slate-800">
                              {j.description}
                            </td>
                            <td className="py-2.5 pr-3">
                              <JournalStatusBadge status={j.status} />
                            </td>
                            <td className="tabular-nums py-2.5 text-right font-medium text-slate-900">
                              {formatIDR(j.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-semibold text-slate-900">
                    Integritas Pembukuan
                  </h2>
                  <div
                    className={`flex items-start gap-3 rounded-lg border p-3 ${
                      data.kpis.isBalanceSheetBalanced
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                  >
                    {data.kpis.isBalanceSheetBalanced ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    )}
                    <div className="text-xs">
                      <p className="font-semibold">
                        {data.kpis.isBalanceSheetBalanced
                          ? "Neraca Seimbang (Balanced)"
                          : "Neraca Tidak Seimbang"}
                      </p>
                      <p className="mt-0.5 opacity-90">
                        Total Aset = Liabilitas + Ekuitas terverifikasi.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-emerald-50 p-2.5">
                      <p className="text-lg font-bold text-emerald-700">{data.counts.posted}</p>
                      <p className="text-[11px] font-medium text-emerald-600">Posted</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2.5">
                      <p className="text-lg font-bold text-amber-700">{data.counts.draft}</p>
                      <p className="text-[11px] font-medium text-amber-600">Draft</p>
                    </div>
                    <div className="rounded-lg bg-rose-50 p-2.5">
                      <p className="text-lg font-bold text-rose-700">{data.counts.void}</p>
                      <p className="text-[11px] font-medium text-rose-600">Void</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-semibold text-slate-900">Akses Cepat</h2>
                  <div className="space-y-2">
                    <Link
                      href="/journals"
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Catat Jurnal Umum</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </Link>
                    <Link
                      href="/ledger"
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Cek Buku Besar</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </Link>
                    <Link
                      href="/reports"
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Laporan & Export PDF/Excel</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  highlight,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  highlight?: "positive" | "negative";
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {title}
        </span>
        <div className="rounded-lg bg-slate-50 p-2">{icon}</div>
      </div>
      <p
        className={`tabular-nums mt-3 text-xl font-bold ${
          highlight === "positive"
            ? "text-emerald-700"
            : highlight === "negative"
            ? "text-rose-700"
            : "text-slate-900"
        }`}
      >
        {value}
      </p>
      <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}
