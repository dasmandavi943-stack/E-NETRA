import { useState } from "react";
import { Server, CheckCircle2, XCircle, RotateCcw, Save } from "lucide-react";
import {
  DEFAULT_SERVICE_URLS,
  checkGraphHealth,
  checkMlHealth,
} from "../services/api";

export default function SettingsView({
  serviceUrls,
  onSaveServiceUrls,
  onRefreshHealth,
}) {
  const [form, setForm] = useState(serviceUrls);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testResults, setTestResults] = useState({});

  const handleSave = (e) => {
    e.preventDefault();
    onSaveServiceUrls(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
    onRefreshHealth(form.mlApiUrl);
  };

  const handleReset = () => {
    setForm(DEFAULT_SERVICE_URLS);
    onSaveServiceUrls(DEFAULT_SERVICE_URLS);
    onRefreshHealth(DEFAULT_SERVICE_URLS.mlApiUrl);
  };

  const runHealthTest = async (key) => {
    setTestResults((prev) => ({ ...prev, [key]: { loading: true } }));
    try {
      if (key === "ml") {
        const res = await checkMlHealth(form.mlApiUrl);
        setTestResults((prev) => ({
          ...prev,
          ml: { ok: true, message: `Connected (${res.status})` },
        }));
      } else if (key === "graph") {
        const res = await checkGraphHealth(form.graphApiUrl);
        setTestResults((prev) => ({
          ...prev,
          graph: { ok: true, message: `Connected (${res.status})` },
        }));
      }
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [key]: { ok: false, message: `Unreachable (${err.message})` },
      }));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-2 mb-1">
          <Server className="w-5 h-5 text-teal-600" />
          <h2 className="text-base font-semibold text-[#0f2942]">
            Backend &amp; Forensic Service Endpoints
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-5">
          Configure local or deployed URLs for your existing FastAPI ML/EXIF service, Graph Engine API, and Streamlit Forensic Inspector.
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          {/* FastAPI ML & Visual Verification */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0f2942]">
                FastAPI ML &amp; Visual EXIF API (`backend/api_inference.py`)
              </label>
              <button
                type="button"
                onClick={() => runHealthTest("ml")}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                Test /health
              </button>
            </div>
            <input
              type="url"
              value={form.mlApiUrl}
              onChange={(e) => setForm({ ...form, mlApiUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            />
            {testResults.ml && !testResults.ml.loading && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  testResults.ml.ok ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {testResults.ml.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {testResults.ml.message}
              </p>
            )}
          </div>

          {/* Streamlit Forensic Dashboard */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
            <label className="text-xs font-semibold text-[#0f2942] block">
              Streamlit Forensic &amp; Graph Dashboard (`dashboard_ui/app.py`)
            </label>
            <input
              type="url"
              value={form.streamlitUrl}
              onChange={(e) => setForm({ ...form, streamlitUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            />
          </div>

          {/* Graph API */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0f2942]">
                Graph &amp; Collusion API (`graph_engine/api_graph.py`)
              </label>
              <button
                type="button"
                onClick={() => runHealthTest("graph")}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                Test /
              </button>
            </div>
            <input
              type="url"
              value={form.graphApiUrl}
              onChange={(e) => setForm({ ...form, graphApiUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            />
            {testResults.graph && !testResults.graph.loading && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  testResults.graph.ok ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {testResults.graph.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {testResults.graph.message}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
            </button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="text-xs font-semibold text-emerald-700">
                  Settings saved
                </span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-semibold shadow-sm transition"
              >
                <Save className="w-3.5 h-3.5" /> Save Settings
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Risk Scoring Reference */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#0f2942]">
          Active Risk Classification Reference
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200">
            <span className="font-bold text-red-700 block">High Risk (CRI &ge; 70)</span>
            <span className="text-red-800/80">
              Immediate physical &amp; financial audit escalation
            </span>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <span className="font-bold text-amber-700 block">Medium Risk (40–69)</span>
            <span className="text-amber-800/80">
              Secondary desk review &amp; milestone verification
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="font-bold text-emerald-700 block">Low Risk (CRI &lt; 40)</span>
            <span className="text-emerald-800/80">
              Verified safe expenditure, vendor &amp; GPS telemetry
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
