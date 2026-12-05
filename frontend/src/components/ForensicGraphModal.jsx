import { X, ExternalLink, Network, AlertTriangle, CheckCircle2, Info, Globe } from "lucide-react";
import CollusionNetworkGraph from "./CollusionNetworkGraph";
import {
  findNearestProjectOverlap,
  formatINR,
  getMpVendorConcentration,
  getRiskBadgeStyles,
  getSatelliteUrls,
} from "../utils/projectHelpers";

export default function ForensicGraphModal({
  isOpen,
  project,
  allProjects,
  onClose,
  onSelectProject,
  streamlitUrl,
}) {
  if (!isOpen || !project) return null;

  const sortedProjects = [...allProjects].sort(
    (a, b) => Number(b.composite_cri) - Number(a.composite_cri)
  );
  const sampleOwnerGroupProject = allProjects.find(
    (p) => p.owner_group_status === "Verified Owner Group"
  );
  const badge = getRiskBadgeStyles(project.riskLevel);
  const sharedBankPeers = allProjects.filter(
    (p) => p.bank_hash === project.bank_hash && p.id !== project.id
  );
  const uniqueBankVendors = new Set(
    [project, ...sharedBankPeers].map((p) => p.vendor_id)
  ).size;
  const isVerifiedOwnerGroup =
    Boolean(project.declared_parent_id) &&
    project.owner_group_status === "Verified Owner Group" &&
    [project, ...sharedBankPeers].every(
      (p) => p.declared_parent_id === project.declared_parent_id
    );
  const nearestOverlap = findNearestProjectOverlap(project, allProjects);
  const mpConc = getMpVendorConcentration(project, allProjects);
  const satUrls = getSatelliteUrls(project.lat, project.lon);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-6xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#0f2942] text-teal-300">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0f2942]">
                E-NETRA | Multi-Modal Forensic &amp; Collusion Inspector
              </h2>
              <p className="text-xs text-slate-500">
                Interactive entity graph linking Projects, Contractors, Parent Owners, Shared Bank Hashes &amp; MPs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {sampleOwnerGroupProject &&
              project.id !== sampleOwnerGroupProject.id && (
                <button
                  type="button"
                  onClick={() => onSelectProject(sampleOwnerGroupProject)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 cursor-pointer"
                  title="Jump to 1 Businessman / 4 Managers Verified Owner Group example"
                >
                  View Owner Group ({sampleOwnerGroupProject.declared_parent_id})
                </button>
              )}

            <select
              value={project.id}
              onChange={(e) => {
                const next = allProjects.find((p) => p.id === e.target.value);
                if (next) onSelectProject(next);
              }}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-[#0f2942] focus:outline-none focus:border-teal-500"
            >
              {sortedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.constituency} (CRI {p.composite_cri})
                  {p.owner_group_status === "Verified Owner Group"
                    ? ` [${p.declared_parent_id}]`
                    : !p.declared_parent_id
                    ? " [No Parent ID]"
                    : ""}
                </option>
              ))}
            </select>

            <a
              href={`${streamlitUrl}/?project_id=${encodeURIComponent(project.id)}`}
              target="_blank"
              rel="noreferrer"
              title="Open external Streamlit dashboard (requires port 8501 running)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-[#0f2942]"
            >
              Streamlit (:8501) <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close forensic inspector"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Selected Project Banner */}
          <div
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ borderLeft: `5px solid ${badge.hex}` }}
          >
            <div>
              <span className="text-xs font-bold text-teal-700 uppercase">
                {project.id} • {project.constituency}
              </span>
              <h3 className="text-base font-bold text-[#0f2942] mt-0.5">
                {project.name} — {project.vendor_name} ({project.vendor_id})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Location: {project.address} ({project.lat}, {project.lon}) | MP: {project.linked_mp}
                {project.declared_parent_id ? ` | Parent Owner: ${project.declared_parent_id}` : ""}
              </p>
            </div>

            <span
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${badge.badge}`}
            >
              {badge.label.toUpperCase()} • CRI {project.composite_cri}
            </span>
          </div>

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "ML Expenditure Anomaly", value: `${project.ml_anomaly_score} / 100` },
              { label: "Graph Collusion Score", value: `${project.graph_collusion_score} / 100` },
              { label: "Spatial EXIF Score", value: `${project.spatial_exif_score} / 100` },
              { label: "Composite Risk Index (CRI)", value: `${project.composite_cri} / 100` },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                <p className="text-lg sm:text-xl font-bold text-[#0f2942] mt-1 tabular-nums">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Graph + Findings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-[#0f2942]">
                  Relational Entity &amp; Collusion Network
                </h4>
                <span className="text-[11px] text-slate-500">
                  Click any linked project node to pivot
                </span>
              </div>
              <CollusionNetworkGraph
                project={project}
                allProjects={allProjects}
                onSelectProject={onSelectProject}
              />
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h4 className="text-sm font-semibold text-[#0f2942]">
                Automated Audit Findings
              </h4>

              {isVerifiedOwnerGroup ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Verified Multi-Business Owner Group ({project.declared_parent_id}):</strong>{" "}
                    Bank hash <code className="bg-white/70 px-1 rounded">{project.bank_hash}</code>{" "}
                    is legitimately shared across {uniqueBankVendors} managers on{" "}
                    {sharedBankPeers.length + 1} separate projects (Not Fraud).
                  </div>
                </div>
              ) : uniqueBankVendors > 1 || Number(project.graph_collusion_score) >= 70 ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Collusion / Ring Signal:</strong> Bank hash{" "}
                    <code className="bg-white/70 px-1 rounded">{project.bank_hash}</code>{" "}
                    is shared across {uniqueBankVendors} vendor(s) and {sharedBankPeers.length + 1} project(s).
                  </div>
                </div>
              ) : sharedBankPeers.length > 0 ? (
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Single Contractor Repeat Account:</strong>{" "}
                    <code className="bg-white/70 px-1 rounded">{project.bank_hash}</code>{" "}
                    belongs solely to {project.vendor_name} across {sharedBankPeers.length + 1} separate works (no multi-vendor cartel).
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Clean Entity Graph:</strong>{" "}
                    <code className="bg-white/70 px-1 rounded">{project.bank_hash}</code>{" "}
                    maps cleanly without multi-vendor cartel overlap.
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Financial Disbursement:</strong> Sanctioned{" "}
                  {formatINR(project.sanctionedAmount)} | Released{" "}
                  {formatINR(project.releasedAmount)} ({project.utilizationPct}%)
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Baseline Spatial Check:</strong> Recorded GPS deviation is{" "}
                  <code className="bg-white/70 px-1 rounded">{project.gpsMismatchKm} km</code>{" "}
                  from sanctioned coordinates. Nearest other asset:{" "}
                  <code className="bg-white/70 px-1 rounded">
                    {nearestOverlap ? `${nearestOverlap.project.id} (${nearestOverlap.distanceKm} km)` : "N/A"}
                  </code>
                  .
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>MP–Vendor Concentration:</strong> {mpConc.vendorCount} of{" "}
                  {mpConc.mpTotal} works ({mpConc.pct}%)
                </div>
                <a
                  href={satUrls.googleEarth}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                >
                  <Globe className="w-3.5 h-3.5" /> Check Historical Satellite
                </a>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Recorded Audit Notes
                </p>
                {[...(project.collusion_notes || []), ...(project.ml_notes || [])].map(
                  (note, i) => (
                    <p key={i} className="text-xs text-slate-700 leading-relaxed">
                      • {note}
                    </p>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
