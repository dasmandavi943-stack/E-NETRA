import { useMemo } from "react";
import {
  Layers,
  ShieldAlert,
  Wallet,
  Activity,
  ArrowUpRight,
  Building2,
  MapPin,
} from "lucide-react";
import ChartsSection from "../components/ChartsSection";
import ProjectMap from "../components/ProjectMap";
import { formatCompactINR, formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function DashboardView({
  projects,
  allProjects,
  selectedConstituency,
  onSelectConstituency,
  activeProject,
  onSelectProject,
  onOpenForensicGraph,
  onNavigateTab,
}) {
  const stats = useMemo(() => {
    const highRisk = projects.filter((p) => p.riskLevel === "High").length;
    const watchlist = projects.filter((p) => p.riskLevel === "Medium").length;
    const totalSanctioned = projects.reduce((s, p) => s + p.sanctionedAmount, 0);
    const totalReleased = projects.reduce((s, p) => s + p.releasedAmount, 0);
    const avgCri = (
      projects.reduce((s, p) => s + Number(p.composite_cri || 0), 0) /
      (projects.length || 1)
    ).toFixed(2);
    return { highRisk, watchlist, totalSanctioned, totalReleased, avgCri };
  }, [projects]);

  const topFlagged = useMemo(() => {
    return [...projects]
      .sort((a, b) => Number(b.composite_cri) - Number(a.composite_cri))
      .slice(0, 5);
  }, [projects]);

  const kpis = [
    {
      label: "Monitored Projects",
      value: projects.length,
      sub:
        selectedConstituency === "ALL"
          ? `Across ${new Set(allProjects.map((p) => p.constituency)).size} districts`
          : `Filtered: ${selectedConstituency}`,
      icon: Layers,
      iconBg: "bg-[#0f2942]/10 text-[#0f2942]",
    },
    {
      label: "High Risk Alerts",
      value: stats.highRisk,
      sub: `${stats.watchlist} watchlist projects (CRI 40–69)`,
      icon: ShieldAlert,
      iconBg: "bg-red-50 text-red-600",
      valueColor: "text-red-600",
    },
    {
      label: "Funds Released",
      value: formatCompactINR(stats.totalReleased),
      sub: `of ${formatCompactINR(stats.totalSanctioned)} sanctioned`,
      icon: Wallet,
      iconBg: "bg-teal-50 text-teal-700",
      valueColor: "text-[#0f2942]",
    },
    {
      label: "Average Composite CRI",
      value: stats.avgCri,
      sub: "Weighted ML + Graph + Spatial score",
      icon: Activity,
      iconBg: "bg-sky-50 text-sky-700",
      valueColor: "text-teal-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p
                  className={`text-2xl sm:text-3xl font-bold mt-1.5 tabular-nums ${
                    kpi.valueColor || "text-[#0f2942]"
                  }`}
                >
                  {kpi.value}
                </p>
                <p className="text-xs text-slate-500 mt-1.5">{kpi.sub}</p>
              </div>
              <div className={`p-3 rounded-xl ${kpi.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive Analytics Charts */}
      <ChartsSection
        projects={allProjects}
        selectedConstituency={selectedConstituency}
        onSelectConstituency={onSelectConstituency}
      />

      {/* GIS Map + Priority Queue */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <ProjectMap
            projects={projects}
            activeProject={activeProject}
            onSelectProject={onSelectProject}
            onOpenForensicGraph={onOpenForensicGraph}
          />
        </div>

        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0f2942]">
                  Priority Risk Queue
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Highest Composite CRI works requiring verification
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("monitoring")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                View All <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {topFlagged.map((p) => {
                const badge = getRiskBadgeStyles(p.riskLevel);
                const isSelected = activeProject?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProject(p)}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      isSelected
                        ? "bg-teal-50/70 border-teal-300 shadow-xs"
                        : "bg-slate-50/60 hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[#0f2942]">
                            {p.id}
                          </span>
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {p.constituency}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-800 truncate mt-0.5">
                          {p.name}
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                          <Building2 className="w-3 h-3 shrink-0" />
                          {p.vendor_name} • {formatINR(p.releasedAmount)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.badge}`}
                        >
                          CRI {p.composite_cri}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">
                          ML {p.ml_anomaly_score} • Graph {p.graph_collusion_score}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Showing top {topFlagged.length} prioritized projects</span>
            <button
              type="button"
              onClick={() => onNavigateTab("fraud")}
              className="font-semibold text-[#0f2942] hover:text-teal-700"
            >
              Inspect Fraud Alerts &rarr;
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
