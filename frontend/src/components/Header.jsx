import { Menu, ExternalLink, Activity, CheckCircle2, WifiOff } from "lucide-react";

const TAB_META = {
  dashboard: {
    title: "Executive Audit Dashboard",
    subtitle: "Real-time MPLADS portfolio oversight, GIS telemetry & risk triage",
  },
  monitoring: {
    title: "Project Monitoring",
    subtitle: "Search, filter, and inspect synchronized public works across districts",
  },
  funds: {
    title: "Fund Utilization & Expenditure",
    subtitle: "Sanctioned allocations vs. disbursements and release variance tracking",
  },
  fraud: {
    title: "Fraud Detection & Collusion Alerts",
    subtitle: "Multi-modal risk tiers, shared bank-hash rings & live ML/CRI testing",
  },
  verification: {
    title: "Visual & Spatial Image Verification",
    subtitle: "Compare site evidence and verify EXIF GPS coordinates via FastAPI",
  },
  reports: {
    title: "Audit Reports & Exports",
    subtitle: "Generate district summaries, CSV datasets, and printable inspection briefs",
  },
  settings: {
    title: "System & API Connections",
    subtitle: "Manage FastAPI, Graph Engine, and Streamlit forensic endpoint connections",
  },
};

export default function Header({
  activeTab,
  onOpenMenu,
  mlHealth,
  streamlitUrl,
  projectCount,
}) {
  const meta = TAB_META[activeTab] || TAB_META.dashboard;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-[#0f2942] truncate">
            {meta.title}
          </h1>
          <p className="text-xs text-slate-500 truncate hidden sm:block">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
          title="Synchronized dataset count"
        >
          <Activity className="w-3.5 h-3.5 text-teal-600" />
          <span>{projectCount} Works Synced</span>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
            mlHealth === "online"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-600 border-slate-200"
          }`}
          title="FastAPI ML & Visual Verification endpoint status"
        >
          {mlHealth === "online" ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">FastAPI Online</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Synced Local Mode</span>
            </>
          )}
        </div>

        <a
          href={streamlitUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-semibold shadow-sm transition"
        >
          <span className="hidden sm:inline">Forensic Graph Engine</span>
          <span className="sm:hidden">Graph</span>
          <ExternalLink className="w-3.5 h-3.5 text-teal-300" />
        </a>
      </div>
    </header>
  );
}
