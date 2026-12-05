import { useMemo, useState } from "react";
import {
  ShieldAlert,
  Network,
  Cpu,
  Play,
  AlertTriangle,
} from "lucide-react";
import {
  calculateCompositeRisk,
  evaluateVendorGroup,
  predictFinancialAnomaly,
} from "../services/api";
import { formatINR, getRiskBadgeStyles } from "../utils/projectHelpers";

export default function FraudDetectionView({
  projects,
  onSelectProject,
  onOpenForensicGraph,
  mlApiUrl,
}) {
  const [selectedRisk, setSelectedRisk] = useState("ALL");
  const [clusterFilter, setClusterFilter] = useState("MULTI");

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

  // Interactive Parent ID / 4-Manager Shared-Bank Evaluator
  const [groupForm, setGroupForm] = useState({
    parent_id: "OWNER_VERMA_01",
    bank_hash: "BANK_HASH_OWNER_VERMA_01",
    vendor_count: 4,
    same_tender: false,
  });
  const [groupResult, setGroupResult] = useState(null);
  const [groupLoading, setGroupLoading] = useState(false);

  const handleEvaluateParentGroup = async (e) => {
    e.preventDefault();
    setGroupLoading(true);
    const cnt = Math.max(2, Math.min(8, Number(groupForm.vendor_count) || 4));
    const cleanParent = groupForm.parent_id.trim() || null;
    const records = Array.from({ length: cnt }, (_, idx) => ({
      project_id: groupForm.same_tender ? "MPLAD_TENDER_SAME" : `MPLAD_PROJ_${idx + 1}`,
      tender_id: groupForm.same_tender ? "TEND_SAME_01" : `TEND_DIFF_${idx + 1}`,
      vendor_id: `V_MGR_${idx + 1}`,
      bank_hash: groupForm.bank_hash.trim() || "BANK_SHARED_01",
      declared_parent_id: cleanParent,
      parent_id: cleanParent,
    }));

    try {
      const apiRes = await evaluateVendorGroup(mlApiUrl, records);
      setGroupResult({ source: "fastapi", detail: apiRes.details?.[0] });
    } catch {
      const isDeclared = Boolean(cleanParent);
      let classification = "UNDECLARED_DESK_REVIEW";
      let graph_score = 45;
      let is_fraud = false;
      let reason =
        "Watchlist (Desk Review): Undeclared relationship between vendors sharing a bank account on separate projects.";
      if (groupForm.same_tender && !isDeclared) {
        classification = "CARTEL_BID_RIGGING";
        graph_score = 95;
        is_fraud = true;
        reason =
          "High Fraud Risk: Undeclared vendors sharing a bank account competed on the same tender.";
      } else if (groupForm.same_tender && isDeclared) {
        classification = "CONFLICT_OF_INTEREST";
        graph_score = 75;
        is_fraud = true;
        reason = `Conflict of Interest: Declared sister-concerns under ${cleanParent} bid against each other on the same tender.`;
      } else if (isDeclared && !groupForm.same_tender) {
        classification = "VERIFIED_OWNER_GROUP";
        graph_score = 5;
        is_fraud = false;
        reason = `Verified Owner Group (${cleanParent}): ${cnt} managers share owner bank account across separate projects (Not Fraud).`;
      }
      setGroupResult({
        source: "local",
        detail: {
          declared_parent_id: cleanParent,
          bank_hash: records[0].bank_hash,
          graph_score,
          classification,
          is_fraud,
          reason,
        },
      });
    } finally {
      setGroupLoading(false);
    }
  };

  const applyProjectPreset = (projectId) => {
    const match = projects.find((p) => p.id === projectId);
    if (!match) return;
    setSimForm((prev) => ({
      ...prev,
      project_id: match.id,
      sanctioned_amount: match.sanctionedAmount || prev.sanctioned_amount,
      estimated_cost: match.sanctionedAmount || prev.estimated_cost,
      disbursed_amount: match.releasedAmount || prev.disbursed_amount,
      graph_score: Number(match.graph_collusion_score) || 0,
      visual_score: Number(match.spatial_exif_score) || 0,
    }));
  };

  const computeLocalFallback = () => {
    const sanctioned = Math.max(1, Number(simForm.sanctioned_amount) || 1);
    const disbursed = Math.max(0, Number(simForm.disbursed_amount) || 0);
    const billed = Math.max(0, Number(simForm.unit_rate_billed) || 0);
    const sor = Math.max(1, Number(simForm.sor_benchmark_rate) || 1);
    const graphScore = Math.min(100, Math.max(0, Number(simForm.graph_score) || 0));
    const visualScore = Math.min(100, Math.max(0, Number(simForm.visual_score) || 0));

    const overrunRatio = disbursed / sanctioned;
    const sorRatio = billed / sor;
    const reasons = [];
    let finScore = 12;

    if (overrunRatio > 1.2) {
      finScore += Math.min(50, (overrunRatio - 1) * 35);
      reasons.push(`Disbursement is ${overrunRatio.toFixed(2)}x of sanctioned amount`);
    }
    if (sorRatio > 1.15) {
      finScore += Math.min(35, (sorRatio - 1) * 40);
      reasons.push(`Billed unit rate is ${sorRatio.toFixed(2)}x SoR benchmark`);
    }
    if (Number(simForm.actual_days_elapsed) <= 7 && overrunRatio >= 0.85) {
      finScore += 15;
      reasons.push(`Rapid fund release within ${simForm.actual_days_elapsed} days`);
    }
    if (reasons.length === 0) {
      reasons.push("Financial ratios within normal baseline thresholds");
    }

    const financialScore = Number(Math.min(100, finScore).toFixed(2));
    const criScore = Number(
      (0.4 * financialScore + 0.3 * graphScore + 0.3 * visualScore).toFixed(2)
    );
    const riskBand = criScore >= 60 ? "RED" : criScore >= 35 ? "YELLOW" : "GREEN";
    const action =
      riskBand === "RED"
        ? "Immediate physical site audit & financial freeze recommended."
        : riskBand === "YELLOW"
        ? "Secondary desk review and milestone verification required."
        : "Normal parameters; routine monitoring only.";

    return {
      source: "offline_fallback",
      ml: {
        financial_risk_score: financialScore,
        is_anomaly: financialScore >= 70,
        top_reasons: reasons,
      },
      cri: {
        cri_score: criScore,
        risk_band: riskBand,
        recommended_action: action,
      },
    };
  };

  const counts = useMemo(() => {
    return {
      ALL: projects.length,
      High: projects.filter((p) => p.riskLevel === "High").length,
      Medium: projects.filter((p) => p.riskLevel === "Medium").length,
      Low: projects.filter((p) => p.riskLevel === "Low").length,
      OWNER_GROUP: projects.filter((p) => p.owner_group_status === "Verified Owner Group").length,
    };
  }, [projects]);

  const filteredAlerts = useMemo(() => {
    return projects
      .filter((p) => {
        if (selectedRisk === "OWNER_GROUP") {
          return p.owner_group_status === "Verified Owner Group";
        }
        return selectedRisk === "ALL" || p.riskLevel === selectedRisk;
      })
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
      .map(([bankHash, list]) => {
        const parents = Array.from(
          new Set(list.map((i) => i.declared_parent_id).filter(Boolean))
        );
        const allVerifiedOwnerGroup =
          parents.length === 1 &&
          list.every(
            (i) =>
              i.declared_parent_id === parents[0] &&
              i.owner_group_status === "Verified Owner Group"
          );
        return {
          bankHash,
          projects: list,
          uniqueVendors: new Set(list.map((i) => i.vendor_id)).size,
          parentId: parents.length === 1 ? parents[0] : null,
          isVerifiedOwnerGroup: allVerifiedOwnerGroup,
          maxCri: Math.max(...list.map((i) => Number(i.composite_cri))),
        };
      })
      .sort((a, b) => {
        const aMulti = a.uniqueVendors > 1 ? 1 : 0;
        const bMulti = b.uniqueVendors > 1 ? 1 : 0;
        if (bMulti !== aMulti) return bMulti - aMulti;
        return b.maxCri - a.maxCri;
      });
  }, [projects]);

  const visibleClusters = useMemo(() => {
    if (clusterFilter === "OWNER_GROUP") {
      return bankClusters.filter((c) => c.isVerifiedOwnerGroup);
    }
    if (clusterFilter === "MULTI") {
      return bankClusters.filter((c) => c.uniqueVendors > 1);
    }
    return bankClusters;
  }, [bankClusters, clusterFilter]);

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

      setSimResult({ source: "fastapi", ml: mlResponse, cri: criResponse });
    } catch (err) {
      setSimError(
        `FastAPI backend (${mlApiUrl}) unreachable — showing local CRI estimate instead. (${err.message})`
      );
      setSimResult(computeLocalFallback());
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
            { id: "OWNER_GROUP", label: "Verified Owner Groups" },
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

        <button
          type="button"
          onClick={() => onOpenForensicGraph(filteredAlerts[0] || projects[0])}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
        >
          Launch Full Network Graph <Network className="w-3.5 h-3.5" />
        </button>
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
                      {p.declared_parent_id ? ` • Owner: ${p.declared_parent_id}` : ""}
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
              Bank-Hash &amp; Contractor Network Clusters
            </h2>
            <p className="text-xs text-slate-500">
              Separates undeclared multi-vendor cartel rings from verified single-owner multi-business groups
            </p>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "MULTI", label: "Shared Multi-Vendor" },
                { id: "OWNER_GROUP", label: "Verified Owner Groups" },
                { id: "ALL", label: `All (${bankClusters.length})` },
              ].map((cTab) => (
                <button
                  key={cTab.id}
                  type="button"
                  onClick={() => setClusterFilter(cTab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    clusterFilter === cTab.id
                      ? "bg-[#0f2942] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cTab.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {visibleClusters.map((cluster) => {
                const isMultiVendor = cluster.uniqueVendors > 1;
                const isVerifiedGroup = cluster.isVerifiedOwnerGroup;
                return (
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
                          isVerifiedGroup
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : isMultiVendor
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-teal-50 text-teal-700 border-teal-200"
                        }`}
                      >
                        {isVerifiedGroup
                          ? `Verified Owner Group (${cluster.uniqueVendors} managers • ${cluster.parentId})`
                          : isMultiVendor
                          ? `Multi-Vendor Ring (${cluster.uniqueVendors} vendors)`
                          : `Single Contractor (${cluster.projects.length} works)`}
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
                );
              })}
            </div>
          </div>

          {/* Parent ID / Multi-Business Owner Simulator */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-teal-600" />
              Parent ID &amp; Shared-Bank Rule Tester
            </h2>
            <p className="text-xs text-slate-500">
              Test 1 businessman (<code className="bg-slate-100 px-1 rounded">parent_id</code>) with 4 managers sharing one bank across different projects vs. undeclared cartel fraud.
            </p>

            <form onSubmit={handleEvaluateParentGroup} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-slate-600 font-medium">Parent ID (Owner)</span>
                  <input
                    type="text"
                    value={groupForm.parent_id}
                    placeholder="Leave blank if undeclared"
                    onChange={(e) =>
                      setGroupForm({ ...groupForm, parent_id: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Shared Bank Hash</span>
                  <input
                    type="text"
                    value={groupForm.bank_hash}
                    onChange={(e) =>
                      setGroupForm({ ...groupForm, bank_hash: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">Managers / Vendors</span>
                  <input
                    type="number"
                    min="2"
                    max="8"
                    value={groupForm.vendor_count}
                    onChange={(e) =>
                      setGroupForm({ ...groupForm, vendor_count: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={groupForm.same_tender}
                    onChange={(e) =>
                      setGroupForm({ ...groupForm, same_tender: e.target.checked })
                    }
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-slate-700 font-medium">Same tender bid?</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={groupLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] disabled:opacity-60 text-white font-semibold transition"
              >
                {groupLoading ? "Checking Parent Group..." : "Check Shared-Bank Verdict"}
              </button>
            </form>

            {groupResult?.detail && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  groupResult.detail.is_fraud
                    ? "bg-red-50 border-red-200 text-red-900"
                    : groupResult.detail.classification === "VERIFIED_OWNER_GROUP"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>
                    {groupResult.detail.classification} (Graph Score:{" "}
                    {groupResult.detail.graph_score})
                  </span>
                  <span>{groupResult.detail.is_fraud ? "FRAUD" : "NOT FRAUD"}</span>
                </div>
                <p>{groupResult.detail.reason}</p>
              </div>
            )}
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
              <label className="block">
                <span className="text-slate-600 font-medium">Load Project Preset</span>
                <select
                  value={simForm.project_id}
                  onChange={(e) => applyProjectPreset(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-800 font-medium"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.name} ({p.constituency})
                    </option>
                  ))}
                </select>
              </label>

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
                <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Evaluation Mode
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      simResult.source === "fastapi"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {simResult.source === "fastapi" ? "Live FastAPI ML" : "Local Fallback Estimate"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Financial ML Score:</span>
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
