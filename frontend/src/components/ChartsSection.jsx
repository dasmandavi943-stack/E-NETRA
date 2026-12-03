import { useMemo, useState } from "react";
import { BarChart3, PieChart } from "lucide-react";
import { formatCompactINR } from "../utils/projectHelpers";

export default function ChartsSection({
  projects,
  selectedConstituency,
  onSelectConstituency,
}) {
  const [hoveredDistrict, setHoveredDistrict] = useState(null);
  const [hoveredRisk, setHoveredRisk] = useState(null);

  const districtStats = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => {
      const key = p.constituency;
      const entry = map.get(key) || {
        district: key,
        sanctioned: 0,
        released: 0,
        count: 0,
      };
      entry.sanctioned += p.sanctionedAmount;
      entry.released += p.releasedAmount;
      entry.count += 1;
      map.set(key, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.sanctioned - a.sanctioned);
  }, [projects]);

  const maxAmount = useMemo(() => {
    return Math.max(
      1,
      ...districtStats.map((d) => Math.max(d.sanctioned, d.released))
    );
  }, [districtStats]);

  const riskSegments = useMemo(() => {
    const high = projects.filter((p) => p.riskLevel === "High").length;
    const medium = projects.filter((p) => p.riskLevel === "Medium").length;
    const low = projects.filter((p) => p.riskLevel === "Low").length;
    const total = projects.length || 1;
    return [
      { label: "High Risk (70+)", key: "High", count: high, pct: Math.round((high / total) * 100), color: "#dc2626" },
      { label: "Medium Risk (40–69)", key: "Medium", count: medium, pct: Math.round((medium / total) * 100), color: "#d97706" },
      { label: "Low Risk (<40)", key: "Low", count: low, pct: Math.round((low / total) * 100), color: "#0d9488" },
    ];
  }, [projects]);

  const categoryProgress = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => {
      const entry = map.get(p.category) || { category: p.category, count: 0, sanctioned: 0, released: 0 };
      entry.count += 1;
      entry.sanctioned += p.sanctionedAmount;
      entry.released += p.releasedAmount;
      map.set(p.category, entry);
    });
    return Array.from(map.values()).map((c) => ({
      ...c,
      ratio: c.sanctioned > 0 ? Math.round((c.released / c.sanctioned) * 100) : 0,
    }));
  }, [projects]);

  // SVG Donut calculations
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const totalCount = projects.length || 1;
  let runningOffset = 0;

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Fund Allocation vs Expenditure by Constituency */}
      <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              Fund Allocation vs. Expenditure by Constituency
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click a district bar to filter dashboard metrics (click again to reset)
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

        <div className="space-y-3.5">
          {districtStats.map((d) => {
            const sancPct = Math.max(4, Math.round((d.sanctioned / maxAmount) * 100));
            const relPct = Math.max(4, Math.round((d.released / maxAmount) * 100));
            const isSelected = selectedConstituency === d.district;
            const overReleased = d.released > d.sanctioned;

            return (
              <div
                key={d.district}
                role="button"
                tabIndex={0}
                onClick={() =>
                  onSelectConstituency(isSelected ? "ALL" : d.district)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    onSelectConstituency(isSelected ? "ALL" : d.district);
                  }
                }}
                onMouseEnter={() => setHoveredDistrict(d.district)}
                onMouseLeave={() => setHoveredDistrict(null)}
                className={`p-3 rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? "bg-teal-50/60 border-teal-300"
                    : hoveredDistrict === d.district
                    ? "bg-slate-50 border-slate-300"
                    : "border-slate-100 hover:border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0f2942]">
                      {d.district}
                    </span>
                    <span className="text-slate-400">({d.count} works)</span>
                    {overReleased && (
                      <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-semibold border border-red-200">
                        Over-released
                      </span>
                    )}
                  </div>
                  <div className="text-slate-600 font-medium tabular-nums">
                    {formatCompactINR(d.released)} / {formatCompactINR(d.sanctioned)}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0f2942] rounded-full transition-all duration-300"
                      style={{ width: `${sancPct}%` }}
                    />
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        overReleased ? "bg-amber-500" : "bg-teal-500"
                      }`}
                      style={{ width: `${relPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Risk Distribution Donut & Work Category Progress */}
      <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-5">
        <div>
          <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
            <PieChart className="w-4 h-4 text-teal-600" />
            Risk Distribution &amp; Category Progress
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Composite CRI segmentation and fund utilization by work category
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative w-36 h-36 shrink-0">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="16"
              />
              {riskSegments.map((seg) => {
                const segLength = (seg.count / totalCount) * circumference;
                const dashArray = `${segLength} ${circumference - segLength}`;
                const dashOffset = -runningOffset;
                runningOffset += segLength;
                const active = hoveredRisk === seg.key;

                return (
                  <circle
                    key={seg.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={active ? "20" : "16"}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredRisk(seg.key)}
                    onMouseLeave={() => setHoveredRisk(null)}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold text-[#0f2942] tabular-nums">
                {projects.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Projects
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2.5">
            {riskSegments.map((seg) => (
              <div
                key={seg.key}
                onMouseEnter={() => setHoveredRisk(seg.key)}
                onMouseLeave={() => setHoveredRisk(null)}
                className={`flex items-center justify-between p-2 rounded-lg border text-xs transition ${
                  hoveredRisk === seg.key
                    ? "bg-slate-50 border-slate-300"
                    : "border-slate-100"
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  {seg.label}
                </span>
                <span className="font-bold text-[#0f2942] tabular-nums">
                  {seg.count} ({seg.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Expenditure Ratio by Work Type
          </p>
          {categoryProgress.map((c) => {
            const barWidth = Math.min(100, c.ratio);
            return (
              <div key={c.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {c.category} ({c.count})
                  </span>
                  <span className="font-semibold text-[#0f2942] tabular-nums">
                    {c.ratio}% released
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      c.ratio > 100 ? "bg-red-500" : "bg-teal-600"
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
