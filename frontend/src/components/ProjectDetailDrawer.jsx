import {
  X,
  ExternalLink,
  MapPin,
  Building2,
  Landmark,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  Link2,
} from "lucide-react";
import { formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function ProjectDetailDrawer({
  project,
  allProjects,
  onClose,
  onSelectProject,
  streamlitUrl,
}) {
  if (!project) return null;

  const style = getRiskBadgeStyles(project.riskLevel);
  const scores = [
    { label: "ML Expenditure Anomaly", value: Number(project.ml_anomaly_score) },
    { label: "Graph Collusion Score", value: Number(project.graph_collusion_score) },
    { label: "Spatial EXIF Mismatch", value: Number(project.spatial_exif_score) },
    { label: "Composite Risk Index (CRI)", value: Number(project.composite_cri), bold: true },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                {project.id} • {project.constituency}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.badge}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                {style.label}
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#0f2942] mt-1">
              {project.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {project.address} ({project.lat}, {project.lon})
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Risk Score Breakdown */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Multi-Modal Risk Breakdown
            </h4>
            {scores.map((s) => {
              const barColor =
                s.value >= 70
                  ? "bg-red-500"
                  : s.value >= 40
                  ? "bg-amber-500"
                  : "bg-teal-600";
              return (
                <div key={s.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className={s.bold ? "font-bold text-[#0f2942]" : "font-medium text-slate-700"}>
                      {s.label}
                    </span>
                    <span className="font-bold text-[#0f2942] tabular-nums">
                      {s.value} / 100
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(2, s.value))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Financial & Entity Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-medium text-slate-500">Sanctioned Amount</p>
              <p className="text-base font-bold text-[#0f2942] mt-0.5 tabular-nums">
                {formatINR(project.sanctionedAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-medium text-slate-500">Released Amount</p>
              <p
                className={`text-base font-bold mt-0.5 tabular-nums ${
                  project.releasedAmount > project.sanctionedAmount
                    ? "text-red-600"
                    : "text-teal-700"
                }`}
              >
                {formatINR(project.releasedAmount)} ({project.utilizationPct}%)
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-slate-500">Contractor / Vendor</p>
                <p className="text-xs font-semibold text-[#0f2942]">{project.vendor_name}</p>
                <p className="text-[11px] text-slate-400">{project.vendor_id}</p>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start gap-2.5">
              <Landmark className="w-4 h-4 text-[#0f2942] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-slate-500">Bank Account Hash</p>
                <p className="text-xs font-mono font-semibold text-[#0f2942] break-all">
                  {project.bank_hash}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs text-slate-600">
              <UserCheck className="w-4 h-4 text-teal-600" />
              Linked Member of Parliament
            </span>
            <span className="text-xs font-bold text-[#0f2942]">{project.linked_mp}</span>
          </div>

          {/* Audit Notes */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Automated Audit Evidence
            </h4>
            {[...(project.collusion_notes || []), ...(project.ml_notes || [])].map(
              (note, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    project.riskLevel === "High"
                      ? "bg-red-50/70 border-red-200 text-red-900"
                      : project.riskLevel === "Medium"
                      ? "bg-amber-50/70 border-amber-200 text-amber-900"
                      : "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                  }`}
                >
                  {project.riskLevel === "Low" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span>{note}</span>
                </div>
              )
            )}
          </div>

          {/* Linked Projects */}
          {(project.linked_projects || []).length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" /> Linked Network Projects
              </h4>
              <div className="flex flex-wrap gap-2">
                {project.linked_projects.map((pid) => {
                  const match = allProjects.find((item) => item.id === pid);
                  const isCurrent = pid === project.id;
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={!match || isCurrent}
                      onClick={() => match && onSelectProject(match)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        isCurrent
                          ? "bg-[#0f2942] text-white border-[#0f2942]"
                          : match
                          ? "bg-slate-50 hover:bg-teal-50 text-[#0f2942] border-slate-200 hover:border-teal-300"
                          : "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed"
                      }`}
                    >
                      {pid}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100"
          >
            Close
          </button>
          <a
            href={`${streamlitUrl}/?project_id=${encodeURIComponent(project.id)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-semibold shadow-sm transition"
          >
            Open Full Forensic Graph ({project.id})
            <ExternalLink className="w-3.5 h-3.5 text-teal-300" />
          </a>
        </div>
      </div>
    </div>
  );
}
