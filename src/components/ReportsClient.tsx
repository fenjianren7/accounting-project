"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Download, FileSpreadsheet } from "lucide-react";
import { formatDateID, formatIDR } from "@/lib/format";
import type {
  BalanceSheetReport,
  CashFlowReport,
  IncomeStatementReport,
  ReportLineItem,
} from "@/services/accounting/report-calculator";

type ReportTab = "income-statement" | "balance-sheet" | "cash-flow";

export function ReportsClient() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const [tab, setTab] = useState<ReportTab>("income-statement");
  const [startDate, setStartDate] = useState(`${year}-01-01`);
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [asOfDate, setAsOfDate] = useState(now.toISOString().slice(0, 10));

  const [incomeReport, setIncomeReport] = useState<IncomeStatementReport | null>(null);
  const [balanceReport, setBalanceReport] = useState<BalanceSheetReport | null>(null);
  const [cashFlowReport, setCashFlowReport] = useState<CashFlowReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        type: tab,
        startDate,
        endDate,
        asOfDate,
      });
      const res = await fetch(`/api/reports?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat laporan.");
      if (tab === "income-statement") setIncomeReport(json.report);
      if (tab === "balance-sheet") setBalanceReport(json.report);
      if (tab === "cash-flow") setCashFlowReport(json.report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [tab, startDate, endDate, asOfDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleExport(format: "pdf" | "xlsx") {
    const qs = new URLSearchParams({
      type: tab,
      format,
      startDate,
      endDate,
      asOfDate,
    });
    window.open(`/api/reports/export?${qs.toString()}`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laporan Keuangan (PSAK)</h1>
          <p className="text-sm text-slate-500">
            Laporan Laba Rugi, Neraca (Posisi Keuangan), dan Arus Kas Metode Tidak Langsung.
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "income-statement", label: "Laba Rugi" },
            { id: "balance-sheet", label: "Neraca" },
            { id: "cash-flow", label: "Arus Kas" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as ReportTab)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === item.id
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {tab === "balance-sheet" ? (
            <>
              <span className="text-xs font-medium text-slate-600">Per Tanggal:</span>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </>
          ) : (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <span className="text-xs text-slate-500">s.d.</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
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
          Menghitung laporan keuangan...
        </div>
      ) : (
        <>
          {tab === "income-statement" && incomeReport && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 border-b border-slate-200 pb-3">
                <h2 className="text-lg font-bold text-slate-900">Laporan Laba Rugi</h2>
                <p className="text-xs text-slate-500">
                  Periode {formatDateID(incomeReport.startDate)} s.d.{" "}
                  {formatDateID(incomeReport.endDate)}
                </p>
              </div>
              <div className="space-y-4 text-sm">
                <ReportSection
                  title="Pendapatan Usaha"
                  items={incomeReport.operatingRevenue}
                  totalLabel="Total Pendapatan Usaha"
                  totalAmount={incomeReport.totalOperatingRevenue}
                />
                <ReportSection
                  title="Beban Pokok Penjualan (HPP)"
                  items={incomeReport.costOfGoodsSold}
                  totalLabel="Total Beban Pokok Penjualan"
                  totalAmount={incomeReport.totalCostOfGoodsSold}
                />
                <HighlightRow label="LABA KOTOR" amount={incomeReport.grossProfit} />

                <ReportSection
                  title="Beban Operasional"
                  items={incomeReport.operatingExpenses}
                  totalLabel="Total Beban Operasional"
                  totalAmount={incomeReport.totalOperatingExpenses}
                />
                <HighlightRow label="LABA USAHA (OPERASIONAL)" amount={incomeReport.operatingProfit} />

                <ReportSection
                  title="Pendapatan Lain-lain"
                  items={incomeReport.otherRevenue}
                  totalLabel="Total Pendapatan Lain-lain"
                  totalAmount={incomeReport.totalOtherRevenue}
                />
                <ReportSection
                  title="Beban Lain-lain"
                  items={incomeReport.otherExpenses}
                  totalLabel="Total Beban Lain-lain"
                  totalAmount={incomeReport.totalOtherExpenses}
                />
                <HighlightRow label="LABA SEBELUM PAJAK" amount={incomeReport.profitBeforeTax} />

                <ReportSection
                  title="Beban Pajak Penghasilan"
                  items={incomeReport.incomeTaxExpenses}
                  totalLabel="Total Beban Pajak"
                  totalAmount={incomeReport.totalIncomeTax}
                />
                <HighlightRow
                  label="LABA (RUGI) BERSIH PERIODE BERJALAN"
                  amount={incomeReport.netIncome}
                  grand
                />
              </div>
            </div>
          )}

          {tab === "balance-sheet" && balanceReport && (
            <div className="space-y-4">
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
                  balanceReport.isBalanced
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {balanceReport.isBalanced ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <span>
                  {balanceReport.isBalanced
                    ? "Neraca Seimbang: Total Aset = Total Liabilitas + Ekuitas"
                    : "Peringatan: Neraca belum seimbang."}
                </span>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 border-b border-slate-200 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Aset</h2>
                    <p className="text-xs text-slate-500">
                      Per {formatDateID(balanceReport.asOfDate)}
                    </p>
                  </div>
                  <div className="space-y-4 text-sm">
                    <ReportSection
                      title="Aset Lancar"
                      items={balanceReport.currentAssets}
                      totalLabel="Total Aset Lancar"
                      totalAmount={balanceReport.totalCurrentAssets}
                    />
                    <ReportSection
                      title="Aset Tidak Lancar"
                      items={balanceReport.nonCurrentAssets}
                      totalLabel="Total Aset Tidak Lancar"
                      totalAmount={balanceReport.totalNonCurrentAssets}
                    />
                    <HighlightRow label="TOTAL ASET" amount={balanceReport.totalAssets} grand />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 border-b border-slate-200 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Liabilitas & Ekuitas</h2>
                    <p className="text-xs text-slate-500">
                      Per {formatDateID(balanceReport.asOfDate)}
                    </p>
                  </div>
                  <div className="space-y-4 text-sm">
                    <ReportSection
                      title="Liabilitas Jangka Pendek"
                      items={balanceReport.currentLiabilities}
                      totalLabel="Total Liabilitas Jangka Pendek"
                      totalAmount={balanceReport.totalCurrentLiabilities}
                    />
                    <ReportSection
                      title="Liabilitas Jangka Panjang"
                      items={balanceReport.nonCurrentLiabilities}
                      totalLabel="Total Liabilitas Jangka Panjang"
                      totalAmount={balanceReport.totalNonCurrentLiabilities}
                    />
                    <HighlightRow label="TOTAL LIABILITAS" amount={balanceReport.totalLiabilities} />

                    <ReportSection
                      title="Ekuitas"
                      items={[
                        ...balanceReport.equityItems,
                        {
                          accountId: "net-income",
                          code: "3-9999",
                          name: "Laba (Rugi) Periode Berjalan",
                          amount: balanceReport.currentPeriodNetIncome,
                        },
                      ]}
                      totalLabel="Total Ekuitas"
                      totalAmount={balanceReport.totalEquity}
                    />
                    <HighlightRow
                      label="TOTAL LIABILITAS & EKUITAS"
                      amount={balanceReport.totalLiabilitiesAndEquity}
                      grand
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "cash-flow" && cashFlowReport && (
            <div className="space-y-4">
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
                  cashFlowReport.isReconciled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {cashFlowReport.isReconciled ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <span>
                  {cashFlowReport.isReconciled
                    ? `Arus Kas Terekonsiliasi dengan Saldo Kas Neraca (${formatIDR(
                        cashFlowReport.endingCashActual
                      )})`
                    : "Selisih rekonsiliasi kas terdeteksi."}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-bold text-slate-900">
                    Laporan Arus Kas (Metode Tidak Langsung - PSAK 2)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Periode {formatDateID(cashFlowReport.startDate)} s.d.{" "}
                    {formatDateID(cashFlowReport.endDate)}
                  </p>
                </div>

                <div className="space-y-4 text-sm">
                  <ReportSection
                    title="Arus Kas dari Aktivitas Operasi"
                    items={[
                      {
                        accountId: "ni",
                        code: "-",
                        name: "Laba Bersih Periode Berjalan",
                        amount: cashFlowReport.netIncome,
                      },
                      ...cashFlowReport.operatingAdjustments,
                    ]}
                    totalLabel="Arus Kas Bersih dari Aktivitas Operasi"
                    totalAmount={cashFlowReport.netCashFromOperating}
                  />
                  <ReportSection
                    title="Arus Kas dari Aktivitas Investasi"
                    items={cashFlowReport.investingActivities}
                    totalLabel="Arus Kas Bersih dari Aktivitas Investasi"
                    totalAmount={cashFlowReport.netCashFromInvesting}
                  />
                  <ReportSection
                    title="Arus Kas dari Aktivitas Pendanaan"
                    items={cashFlowReport.financingActivities}
                    totalLabel="Arus Kas Bersih dari Aktivitas Pendanaan"
                    totalAmount={cashFlowReport.netCashFromFinancing}
                  />

                  <HighlightRow
                    label="Kenaikan (Penurunan) Kas Bersih"
                    amount={cashFlowReport.netCashChange}
                  />
                  <div className="flex items-center justify-between px-3 py-1.5 text-slate-700">
                    <span>Kas & Setara Kas Awal Periode</span>
                    <span className="tabular-nums font-medium">
                      {formatIDR(cashFlowReport.beginningCash)}
                    </span>
                  </div>
                  <HighlightRow
                    label="KAS & SETARA KAS AKHIR PERIODE"
                    amount={cashFlowReport.endingCashCalculated}
                    grand
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ReportSection({
  title,
  items,
  totalLabel,
  totalAmount,
}: {
  title: string;
  items: ReportLineItem[];
  totalLabel: string;
  totalAmount: number;
}) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
        {items.length === 0 ? (
          <div className="px-3 py-2 text-xs italic text-slate-400">Tidak ada transaksi</div>
        ) : (
          items.map((item) => (
            <div key={item.accountId} className="flex items-center justify-between px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-400">{item.code}</span>
                <span className="text-slate-800">{item.name}</span>
              </div>
              <span className="tabular-nums font-medium text-slate-900">
                {formatIDR(item.amount)}
              </span>
            </div>
          ))
        )}
        <div className="flex items-center justify-between bg-slate-50 px-3 py-2 font-semibold text-slate-900">
          <span>{totalLabel}</span>
          <span className="tabular-nums">{formatIDR(totalAmount)}</span>
        </div>
      </div>
    </div>
  );
}

function HighlightRow({
  label,
  amount,
  grand,
}: {
  label: string;
  amount: number;
  grand?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg px-4 py-2.5 font-bold ${
        grand
          ? "border border-brand-200 bg-brand-50 text-brand-950"
          : "bg-slate-100 text-slate-900"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{formatIDR(amount)}</span>
    </div>
  );
}
