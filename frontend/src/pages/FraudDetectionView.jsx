import { useMemo, useState } from "react";
import {
  ShieldAlert,
  Network,
  Cpu,
  Play,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import {
  calculateCompositeRisk,
  predictFinancialAnomaly,
} from "../services/api";
import { formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function FraudDetectionView({
  projects,
  onSelectProject,
  mlApiUrl,
  streamlitUrl,
}) {
  const [selectedRisk, setSelectedRisk] = useState("ALL");

  // Live Backend ML + CRI Tester state (uses real backend endpoints)
  const [simForm, setSimForm] = useState({
    project_id: "MPLAD_057",
    sanctioned_amount: 490000,
    estimated_cost: 450000,
    disbursed_amount: 1445000,
    unit_rate_billed: 1850,
    sor_benchmark_rate: 1000,
    planned_days: 120,
    actual_days_elapsed: 5,
    physical_progress_pct: 95,
    graph_score: 82,
    visual_score: 0.23,
  });
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [simError, setSimError] = useState("");

  const counts = useMemo(() => {
    return {
      ALL: projects.length,
      High: projects.filter((p) => p.riskLevel === "High").length,
      Medium: projects.filter((p) => p.riskLevel === "Medium").length,
      Low: projects.filter((p) => p.riskLevel === "Low").length,
    };
  }, [projects]);

  const filteredAlerts = useMemo(() => {
    return projects
      .filter((p) => selectedRisk === "ALL" || p.riskLevel === selectedRisk)
      .sort((a, b) => Number(b.composite_cri) - Number(a.composite_cri));
  }, [projects, selectedRisk]);

  // Identify shared bank hash clusters directly from synchronized project records
  const bankClusters = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => {
      const arr = map.get(p.bank_hash) || [];
      arr.push(p);
      map.set(p.bank_hash, arr);
    });
    return Array.from(map.entries())
      .filter(([, list]) => list.length > 1)
      .map(([bankHash, list]) => ({
        bankHash,
        projects: list,
        uniqueVendors: new Set(list.map((i) => i.vendor_id)).size,
        maxCri: Math.max(...list.map((i) => Number(i.composite_cri))),
      }))
      .sort((a, b) => b.maxCri - a.maxCri);
  }, [projects]);

  const handleRunBackendEvaluation = async (e) => {
    e.preventDefault();
    setSimLoading(true);
    setSimError("");
    setSimResult(null);

    try {
      const mlResponse = await predictFinancialAnomaly(mlApiUrl, {
        project_id: simForm.project_id,
        sanctioned_amount: Number(simForm.sanctioned_amount),
        estimated_cost: Number(simForm.estimated_cost),
        disbursed_amount: Number(simForm.disbursed_amount),
        unit_rate_billed: Number(simForm.unit_rate_billed),
        sor_benchmark_rate: Number(simForm.sor_benchmark_rate),
        planned_days: Number(simForm.planned_days),
        actual_days_elapsed: Number(simForm.actual_days_elapsed),
        physical_progress_pct: Number(simForm.physical_progress_pct),
      });

      const criResponse = await calculateCompositeRisk(mlApiUrl, {
        project_id: simForm.project_id,
        financial_score: Number(mlResponse.financial_risk_score),
        graph_score: Number(simForm.graph_score),
        visual_score: Number(simForm.visual_score),
      });

      setSimResult({ ml: mlResponse, cri: criResponse });
    } catch (err) {
      setSimError(
        `Could not reach FastAPI backend at ${mlApiUrl}. Start backend/api_inference.py (uvicorn) to run live ML + CRI scoring. (${err.message})`
      );
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Risk Level Tabs */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "ALL", label: "All Alerts" },
            { id: "High", label: "High Risk (70+)" },
            { id: "Medium", label: "Medium Risk (40–69)" },
            { id: "Low", label: "Low Risk (<40)" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedRisk(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 ${
                selectedRisk === tab.id
                  ? "bg-[#0f2942] text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                  selectedRisk === tab.id
                    ? "bg-white/20 text-white"
                    : "bg-white text-slate-700"
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          ))}
        </div>

        <a
          href={streamlitUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          Launch Full Plotly Network Graph <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </section>

      {/* Main Split: Alerts Feed + Clusters & Live Scorer */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Alert Cards */}
        <div className="xl:col-span-7 space-y-3">
          {filteredAlerts.map((p) => {
            const badge = getRiskBadgeStyles(p.riskLevel);
            return (
              <div
                key={p.id}
                onClick={() => onSelectProject(p)}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:border-teal-300 transition cursor-pointer"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0f2942]">{p.id}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                        {badge.label} • CRI {p.composite_cri}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 mt-1">
                      {p.name} — {p.constituency}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Vendor: {p.vendor_name} ({p.vendor_id}) • Bank: <span className="font-mono">{p.bank_hash}</span>
                    </p>
                  </div>

                  <div className="text-right text-xs tabular-nums">
                    <span className="text-slate-500 block">Released / Sanctioned</span>
                    <span className="font-bold text-[#0f2942]">
                      {formatINR(p.releasedAmount)} / {formatINR(p.sanctionedAmount)}
                    </span>
                  </div>
                </div>

                {/* 3 Modality Mini Scores */}
                <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500 block text-[11px]">ML Anomaly</span>
                    <span className="font-bold text-[#0f2942]">{p.ml_anomaly_score}</span>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500 block text-[11px]">Graph Collusion</span>
                    <span className="font-bold text-[#0f2942]">{p.graph_collusion_score}</span>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500 block text-[11px]">Spatial EXIF</span>
                    <span className="font-bold text-[#0f2942]">{p.spatial_exif_score}</span>
                  </div>
                </div>

                {p.collusion_notes?.[0] && (
                  <p className="mt-2.5 text-xs text-slate-600 flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{p.collusion_notes[0]}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Column: Shared Bank Clusters & Live FastAPI Tester */}
        <div className="xl:col-span-5 space-y-5">
          {/* Shared Bank-Hash Rings */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
              <Network className="w-4 h-4 text-teal-600" />
              Shared Bank-Hash Collusion Rings
            </h2>
            <p className="text-xs text-slate-500">
              Bank hashes linked to multiple works or distinct contractors in the active dataset
            </p>

            <div className="space-y-2.5">
              {bankClusters.map((cluster) => (
                <div
                  key={cluster.bankHash}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0f2942]">
                      {cluster.bankHash}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        cluster.uniqueVendors > 1
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {cluster.uniqueVendors} vendor(s) • {cluster.projects.length} works
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cluster.projects.map((cp) => (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => onSelectProject(cp)}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-semibold text-[#0f2942] hover:border-teal-400"
                      >
                        {cp.id} ({cp.composite_cri})
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live FastAPI ML + CRI Evaluator */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-teal-600" />
              Live Backend ML &amp; CRI Scorer
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Calls <code className="text-[11px] bg-slate-100 px-1 rounded">POST /predict/financial-anomaly</code> and <code className="text-[11px] bg-slate-100 px-1 rounded">POST /calculate-risk-score</code>
            </p>

            <form onSubmit={handleRunBackendEvaluation} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-slate-600 font-medium">Project ID</span>
                  <input
                    type="text"
                    value={simForm.project_id}
                    onChange={(e) => setSimForm({ ...simForm, project_id: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Sanctioned (INR)</span>
                  <input
                    type="number"
                    value={simForm.sanctioned_amount}
                    onChange={(e) => setSimForm({ ...simForm, sanctioned_amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Disbursed (INR)</span>
                  <input
                    type="number"
                    value={simForm.disbursed_amount}
                    onChange={(e) => setSimForm({ ...simForm, disbursed_amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Billed Rate (SoR 1000)</span>
                  <input
                    type="number"
                    value={simForm.unit_rate_billed}
                    onChange={(e) => setSimForm({ ...simForm, unit_rate_billed: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Graph Score (0–100)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={simForm.graph_score}
                    onChange={(e) => setSimForm({ ...simForm, graph_score: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Visual Score (0–100)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={simForm.visual_score}
                    onChange={(e) => setSimForm({ ...simForm, visual_score: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={simLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold transition"
              >
                <Play className="w-3.5 h-3.5" />
                {simLoading ? "Evaluating via FastAPI..." : "Run Live Risk Evaluation"}
              </button>
            </form>

            {simError && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{simError}</span>
              </div>
            )}

            {simResult && (
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Live ML Score:</span>
                  <span className="font-bold text-[#0f2942]">
                    {simResult.ml.financial_risk_score} / 100{" "}
                    {simResult.ml.is_anomaly ? "(Anomaly)" : "(Normal)"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Composite CRI:</span>
                  <span className="font-bold text-teal-700">
                    {simResult.cri.cri_score} ({simResult.cri.risk_band})
                  </span>
                </div>
                <p className="text-slate-600 pt-1 border-t border-slate-200">
                  {simResult.cri.recommended_action}
                </p>
                {simResult.ml.top_reasons?.length > 0 && (
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {simResult.ml.top_reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
