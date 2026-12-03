import { useMemo } from "react";
import { Download, Printer, FileText } from "lucide-react";
import {
  exportProjectsCsv,
  formatCompactINR,
  formatINR,
  getRiskBadgeStyles,
} from "../utils/projectHelpers";

export default function ReportsView({ projects }) {
  const districtSummary = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => {
      const curr = map.get(p.constituency) || {
        constituency: p.constituency,
        count: 0,
        high: 0,
        medium: 0,
        low: 0,
        sanctioned: 0,
        released: 0,
        criSum: 0,
      };
      curr.count += 1;
      if (p.riskLevel === "High") curr.high += 1;
      else if (p.riskLevel === "Medium") curr.medium += 1;
      else curr.low += 1;
      curr.sanctioned += p.sanctionedAmount;
      curr.released += p.releasedAmount;
      curr.criSum += Number(p.composite_cri || 0);
      map.set(p.constituency, curr);
    });
    return Array.from(map.values()).map((d) => ({
      ...d,
      avgCri: (d.criSum / (d.count || 1)).toFixed(2),
    }));
  }, [projects]);

  const highRiskProjects = useMemo(
    () =>
      projects
        .filter((p) => p.riskLevel === "High")
        .sort((a, b) => Number(b.composite_cri) - Number(a.composite_cri)),
    [projects]
  );

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            MPLADS VigilAI Audit Briefing
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Export synchronized multi-modal audit findings for district collectors and review boards
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportProjectsCsv(projects)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition"
          >
            <Download className="w-4 h-4" /> Export CSV ({projects.length} records)
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-semibold shadow-sm transition"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        </div>
      </section>

      {/* District Summary Report */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-[#0f2942]">
            Constituency Risk &amp; Financial Summary
          </h3>
          <p className="text-xs text-slate-500">
            Aggregated directly from the {projects.length} monitored MPLADS projects
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">Constituency</th>
                <th className="py-3 px-4">Works</th>
                <th className="py-3 px-4">High / Med / Low</th>
                <th className="py-3 px-4">Sanctioned</th>
                <th className="py-3 px-4">Released</th>
                <th className="py-3 px-4">Avg CRI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {districtSummary.map((d) => (
                <tr key={d.constituency}>
                  <td className="py-3 px-4 font-bold text-[#0f2942]">{d.constituency}</td>
                  <td className="py-3 px-4">{d.count}</td>
                  <td className="py-3 px-4">
                    <span className="text-red-600 font-semibold">{d.high}</span> /{" "}
                    <span className="text-amber-600 font-semibold">{d.medium}</span> /{" "}
                    <span className="text-teal-700 font-semibold">{d.low}</span>
                  </td>
                  <td className="py-3 px-4 tabular-nums font-medium">
                    {formatCompactINR(d.sanctioned)}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-medium">
                    {formatCompactINR(d.released)}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#0f2942] tabular-nums">
                    {d.avgCri}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* High-Risk Escalation Roster */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-[#0f2942]">
            High-Risk Escalation Roster (CRI &ge; 70)
          </h3>
          <p className="text-xs text-slate-500">
            Works flagged for immediate financial and physical field inspection
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {highRiskProjects.map((p) => {
            const badge = getRiskBadgeStyles(p.riskLevel);
            return (
              <div key={p.id} className="p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0f2942]">
                    {p.id} — {p.name} ({p.constituency})
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold border ${badge.badge}`}>
                    CRI {p.composite_cri}
                  </span>
                </div>
                <p className="text-slate-600">
                  Vendor: <strong>{p.vendor_name}</strong> ({p.vendor_id}) | Bank Hash:{" "}
                  <code className="bg-slate-100 px-1 rounded">{p.bank_hash}</code> | MP: {p.linked_mp}
                </p>
                <p className="text-slate-600">
                  Sanctioned: {formatINR(p.sanctionedAmount)} | Released:{" "}
                  {formatINR(p.releasedAmount)} ({p.utilizationPct}%)
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
