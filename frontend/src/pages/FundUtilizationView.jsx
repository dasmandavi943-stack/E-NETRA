import { useMemo } from "react";
import { Wallet, TrendingUp, AlertCircle, CheckCircle2 } from "lucide-react";
import { formatCompactINR, formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function FundUtilizationView({ projects, onSelectProject }) {
  const totals = useMemo(() => {
    const sanctioned = projects.reduce((sum, p) => sum + p.sanctionedAmount, 0);
    const released = projects.reduce((sum, p) => sum + p.releasedAmount, 0);
    const overReleasedList = projects.filter((p) => p.releasedAmount > p.sanctionedAmount);
    const overallRatio = sanctioned > 0 ? Math.round((released / sanctioned) * 100) : 0;
    return {
      sanctioned,
      released,
      variance: released - sanctioned,
      overReleasedCount: overReleasedList.length,
      overallRatio,
    };
  }, [projects]);

  const byCategory = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => {
      const curr = map.get(p.category) || {
        category: p.category,
        sanctioned: 0,
        released: 0,
        count: 0,
      };
      curr.sanctioned += p.sanctionedAmount;
      curr.released += p.releasedAmount;
      curr.count += 1;
      map.set(p.category, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.released - a.released);
  }, [projects]);

  const maxCatVal = useMemo(
    () => Math.max(1, ...byCategory.map((c) => Math.max(c.sanctioned, c.released))),
    [byCategory]
  );

  const sortedByUtilization = useMemo(() => {
    return [...projects].sort((a, b) => b.utilizationPct - a.utilizationPct);
  }, [projects]);

  return (
    <div className="space-y-6">
      {/* Financial KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Sanctioned</p>
            <Wallet className="w-4 h-4 text-[#0f2942]" />
          </div>
          <p className="text-2xl font-bold text-[#0f2942] mt-2 tabular-nums">
            {formatCompactINR(totals.sanctioned)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{formatINR(totals.sanctioned)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Disbursed</p>
            <TrendingUp className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-teal-700 mt-2 tabular-nums">
            {formatCompactINR(totals.released)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {totals.overallRatio}% portfolio utilization
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Over-Release Flags</p>
            <AlertCircle className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-2xl font-bold text-red-600 mt-2 tabular-nums">
            {totals.overReleasedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Works where released &gt; sanctioned
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Net Unspent / Variance</p>
            <CheckCircle2 className="w-4 h-4 text-sky-600" />
          </div>
          <p
            className={`text-2xl font-bold mt-2 tabular-nums ${
              totals.variance > 0 ? "text-amber-600" : "text-[#0f2942]"
            }`}
          >
            {totals.variance > 0 ? "+" : ""}
            {formatCompactINR(totals.variance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {totals.variance > 0 ? "Net excess disbursement" : "Remaining balance"}
          </p>
        </div>
      </section>

      {/* Category Fund Allocation Chart */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#0f2942]">
              Allocation vs. Disbursement by Work Category
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares sanctioned budget against actual released funds per public work type
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0f2942]" /> Sanctioned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" /> Released
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {byCategory.map((c) => {
            const sancWidth = Math.max(4, Math.round((c.sanctioned / maxCatVal) * 100));
            const relWidth = Math.max(4, Math.round((c.released / maxCatVal) * 100));
            const pct = c.sanctioned > 0 ? Math.round((c.released / c.sanctioned) * 100) : 0;
            return (
              <div
                key={c.category}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0f2942]">
                    {c.category} <span className="text-xs text-slate-500">({c.count})</span>
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      pct > 100
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-teal-50 text-teal-700 border border-teal-200"
                    }`}
                  >
                    {pct}% utilized
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Sanctioned</span>
                    <span className="font-semibold tabular-nums">{formatINR(c.sanctioned)}</span>
                  </div>
                  <div className="h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0f2942] rounded-full"
                      style={{ width: `${sancWidth}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-slate-600 pt-1">
                    <span>Released</span>
                    <span className="font-semibold tabular-nums">{formatINR(c.released)}</span>
                  </div>
                  <div className="h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct > 100 ? "bg-red-500" : "bg-teal-500"
                      }`}
                      style={{ width: `${relWidth}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Project Disbursement Ledger */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Project-Level Fund Utilization Ledger
          </h2>
          <p className="text-xs text-slate-500">
            Sorted by highest release-to-sanction ratio to surface abnormal payouts first
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Constituency</th>
                <th className="py-3 px-4">Sanctioned</th>
                <th className="py-3 px-4">Released</th>
                <th className="py-3 px-4 w-52">Utilization Ratio</th>
                <th className="py-3 px-4">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedByUtilization.map((p) => {
                const badge = getRiskBadgeStyles(p.riskLevel);
                const over = p.utilizationPct > 100;
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectProject(p)}
                    className="hover:bg-slate-50 cursor-pointer transition"
                  >
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#0f2942] block">{p.id}</span>
                      <span className="text-slate-500">{p.name}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {p.constituency}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 tabular-nums">
                      {formatINR(p.sanctionedAmount)}
                    </td>
                    <td
                      className={`py-3 px-4 font-semibold tabular-nums ${
                        over ? "text-red-600" : "text-teal-700"
                      }`}
                    >
                      {formatINR(p.releasedAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              over ? "bg-red-500" : "bg-teal-600"
                            }`}
                            style={{ width: `${Math.min(100, p.utilizationPct)}%` }}
                          />
                        </div>
                        <span
                          className={`font-bold tabular-nums w-12 text-right ${
                            over ? "text-red-600" : "text-slate-700"
                          }`}
                        >
                          {p.utilizationPct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.badge}`}
                      >
                        {p.riskLevel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
