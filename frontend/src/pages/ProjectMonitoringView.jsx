import { useMemo, useState } from "react";
import { Search, Network, Eye, SlidersHorizontal, ArrowUpDown } from "lucide-react";
import { formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function ProjectMonitoringView({
  projects,
  selectedConstituency,
  onSelectConstituency,
  onSelectProject,
  onOpenForensicGraph,
}) {
  const [searchText, setSearchText] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("cri_desc");

  const constituencies = useMemo(() => {
    const set = new Set(projects.map((p) => p.constituency));
    return ["ALL", ...Array.from(set).sort()];
  }, [projects]);

  const categories = useMemo(() => {
    const set = new Set(projects.map((p) => p.category));
    return ["ALL", ...Array.from(set).sort()];
  }, [projects]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return projects
      .filter((p) => {
        const matchesConst =
          selectedConstituency === "ALL" || p.constituency === selectedConstituency;
        const matchesRisk = riskFilter === "ALL" || p.riskLevel === riskFilter;
        const matchesCat = categoryFilter === "ALL" || p.category === categoryFilter;
        const matchesQuery =
          !q ||
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.vendor_name.toLowerCase().includes(q) ||
          p.constituency.toLowerCase().includes(q) ||
          p.linked_mp.toLowerCase().includes(q) ||
          p.bank_hash.toLowerCase().includes(q) ||
          (p.declared_parent_id || "").toLowerCase().includes(q);
        return matchesConst && matchesRisk && matchesCat && matchesQuery;
      })
      .sort((a, b) => {
        if (sortBy === "cri_asc") return Number(a.composite_cri) - Number(b.composite_cri);
        if (sortBy === "sanctioned_desc") return b.sanctionedAmount - a.sanctionedAmount;
        if (sortBy === "released_desc") return b.releasedAmount - a.releasedAmount;
        return Number(b.composite_cri) - Number(a.composite_cri);
      });
  }, [projects, selectedConstituency, riskFilter, categoryFilter, searchText, sortBy]);

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search Project ID, work, vendor, parent ID, MP, or bank hash..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
            </span>

            <select
              value={selectedConstituency}
              onChange={(e) => onSelectConstituency(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-teal-500"
            >
              {constituencies.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All Constituencies" : c}
                </option>
              ))}
            </select>

            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-teal-500"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="High">High Risk (70+)</option>
              <option value="Medium">Medium Risk (40–69)</option>
              <option value="Low">Low Risk (&lt;40)</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-teal-500"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "ALL" ? "All Categories" : cat}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent text-slate-700 text-xs font-medium focus:outline-none"
              >
                <option value="cri_desc">Highest CRI First</option>
                <option value="cri_asc">Lowest CRI First</option>
                <option value="sanctioned_desc">Highest Sanctioned</option>
                <option value="released_desc">Highest Released</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Desktop Table */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0f2942]">
              Monitored MPLADS Works
            </h2>
            <p className="text-xs text-slate-500">
              Showing {filtered.length} of {projects.length} synchronized projects
            </p>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Project &amp; Work</th>
                <th className="py-3.5 px-4">District / MP</th>
                <th className="py-3.5 px-4">Contractor</th>
                <th className="py-3.5 px-4">Sanctioned / Released</th>
                <th className="py-3.5 px-4">ML / Graph / EXIF</th>
                <th className="py-3.5 px-4">Composite CRI</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((p) => {
                const badge = getRiskBadgeStyles(p.riskLevel);
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectProject(p)}
                    className="hover:bg-slate-50/90 transition cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-[#0f2942] text-xs block">
                        {p.id}
                      </span>
                      <span className="text-xs font-medium text-slate-700">
                        {p.name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold text-slate-800 block">
                        {p.constituency}
                      </span>
                      <span className="text-[11px] text-slate-500">{p.linked_mp}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-medium text-slate-800 block">
                        {p.vendor_name}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {p.vendor_id}
                      </span>
                      {p.declared_parent_id && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                          Parent: {p.declared_parent_id}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      <span className="text-xs font-semibold text-[#0f2942] block">
                        {formatINR(p.sanctionedAmount)}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          p.releasedAmount > p.sanctionedAmount
                            ? "text-red-600"
                            : "text-slate-500"
                        }`}
                      >
                        Rel: {formatINR(p.releasedAmount)} ({p.utilizationPct}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {p.ml_anomaly_score} / {p.graph_collusion_score} / {p.spatial_exif_score}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                        {p.composite_cri} ({p.riskLevel})
                      </span>
                    </td>
                    <td
                      className="py-3.5 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectProject(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-[#0f2942] hover:text-teal-700 text-xs font-semibold transition"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenForensicGraph(p)}
                          title="Open Full Forensic Graph"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-teal-700 hover:bg-teal-50"
                        >
                          <Network className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    No matching MPLADS projects found for the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.map((p) => {
            const badge = getRiskBadgeStyles(p.riskLevel);
            return (
              <div
                key={p.id}
                onClick={() => onSelectProject(p)}
                className="p-4 space-y-2.5 hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#0f2942]">{p.id}</span>
                    <h3 className="text-sm font-semibold text-slate-800">{p.name}</h3>
                    <p className="text-xs text-slate-500">
                      {p.constituency} • {p.vendor_name}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.badge}`}
                  >
                    CRI {p.composite_cri}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <span>Sanctioned: {formatINR(p.sanctionedAmount)}</span>
                  <span>Released: {formatINR(p.releasedAmount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
