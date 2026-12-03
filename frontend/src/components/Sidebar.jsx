import {
  LayoutDashboard,
  FolderKanban,
  Wallet,
  ShieldAlert,
  ImageCheck,
  FileBarChart2,
  Settings,
  Eye,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "monitoring", label: "Project Monitoring", icon: FolderKanban },
  { id: "funds", label: "Fund Utilization", icon: Wallet },
  { id: "fraud", label: "Fraud Detection", icon: ShieldAlert },
  { id: "verification", label: "Image Verification", icon: ImageCheck },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  highRiskCount,
  isOpen,
  onClose,
}) {
  const handleSelect = (id) => {
    onSelectTab(id);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0f2942] text-slate-100 flex flex-col border-r border-[#1a3a5c] transition-transform duration-200 ease-out lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shadow-sm">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-wide text-white text-base block leading-tight">
                E-NETRA
              </span>
              <span className="text-[11px] text-teal-300/90 font-medium tracking-wider uppercase block">
                MPLADS VigilAI
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Audit Console
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/8 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? "text-white" : "text-teal-300/80"
                    }`}
                  />
                  {item.label}
                </span>

                {item.id === "fraud" && highRiskCount > 0 && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-red-500/20 text-red-300 border border-red-400/30"
                    }`}
                  >
                    {highRiskCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Governance Notice Footer */}
        <div className="p-4 border-t border-white/10">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3">
            <p className="text-[11px] font-semibold text-teal-300 uppercase tracking-wider">
              Multi-Modal Engine
            </p>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              ML Anomaly + Vendor Graph + Spatial EXIF GPS Verification
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
