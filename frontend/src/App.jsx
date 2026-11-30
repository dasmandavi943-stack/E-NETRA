import { useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { ShieldAlert, Activity, Layers, Search, ExternalLink, MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { mockProjects } from "./data/mockProjects";

export default function App() {
  const [searchText, setSearchText] = useState("");
  const [selectedConstituency, setSelectedConstituency] = useState("ALL");

  const constituencies = useMemo(() => {
    const set = new Set(mockProjects.map((p) => p.constituency));
    return ["ALL", ...Array.from(set).sort()];
  }, []);

  const filteredProjects = useMemo(() => {
    return mockProjects
      .filter((p) => {
        const matchesConst = selectedConstituency === "ALL" || p.constituency === selectedConstituency;
        const q = searchText.trim().toLowerCase();
        const matchesQuery =
          !q ||
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.vendor_name.toLowerCase().includes(q) ||
          p.constituency.toLowerCase().includes(q);
        return matchesConst && matchesQuery;
      })
      .sort((a, b) => Number(b.composite_cri) - Number(a.composite_cri));
  }, [searchText, selectedConstituency]);

  const highRiskCount = useMemo(
    () => mockProjects.filter((p) => Number(p.composite_cri) >= 70).length,
    []
  );

  const avgCri = useMemo(() => {
    const sum = mockProjects.reduce((acc, p) => acc + Number(p.composite_cri || 0), 0);
    return (sum / (mockProjects.length || 1)).toFixed(2);
  }, []);

  const openProjectForensics = (projectId) => {
    window.location.href = `http://localhost:8501/?project_id=${encodeURIComponent(projectId)}`;
  };

  const getPinColor = (cri) => {
    const val = Number(cri);
    if (val >= 70) return "#ef4444";
    if (val >= 40) return "#f59e0b";
    return "#10b981";
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 font-sans">
      {/* Top Dark Header */}
      <header className="bg-[#070b14] border-b border-slate-800 px-6 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse"></span>
              E-NETRA MPLAD Monitoring Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Dark Vigilance Console ? Financial ML, Vendor Collusion Graph &amp; Spatial EXIF Verification
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="http://localhost:8501"
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 text-xs font-semibold transition flex items-center gap-1.5"
            >
              Open Full Forensic Engine <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* GIS Project Risk Map (CartoDB Dark Matter) */}
        <section className="bg-[#111827] border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400" />
                GIS Project Risk Map
              </h2>
              <p className="text-xs text-slate-400">
                Red = High Risk (70+), Amber = Watchlist (40?69), Green = Safe (&lt;40) ? Click any pin to open full forensic report
              </p>
            </div>
          </div>

          <div className="h-[340px] w-full rounded-xl overflow-hidden border border-slate-800 z-0">
            <MapContainer center={[23.6, 77.8]} zoom={6} className="h-full w-full">
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {filteredProjects.map((p) => {
                const color = getPinColor(p.composite_cri);
                return (
                  <CircleMarker
                    key={p.id}
                    center={[Number(p.lat), Number(p.lon)]}
                    radius={9}
                    pathOptions={{ color: "#0b1120", weight: 2, fillColor: color, fillOpacity: 0.9 }}
                    eventHandlers={{
                      click: () => openProjectForensics(p.id),
                    }}
                  >
                    <Popup>
                      <div className="text-slate-900 text-xs space-y-1">
                        <div className="font-bold">{p.id} ? {p.constituency}</div>
                        <div>{p.name} ({p.vendor_name})</div>
                        <div>CRI Score: <strong>{p.composite_cri}</strong></div>
                        <button
                          onClick={() => openProjectForensics(p.id)}
                          className="mt-1 px-2 py-1 bg-slate-900 text-white rounded text-[11px] font-semibold"
                        >
                          Inspect Project ?
                        </button>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </section>

        {/* 3 KPI Summary Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Monitored Projects</p>
              <p className="text-3xl font-bold text-white mt-1">{mockProjects.length}</p>
              <p className="text-xs text-slate-500 mt-1">Active synchronized records</p>
            </div>
            <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <Layers className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">High Risk Flags</p>
              <p className="text-3xl font-bold text-red-400 mt-1">{highRiskCount}</p>
              <p className="text-xs text-slate-500 mt-1">Score threshold ? 70</p>
            </div>
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Average Composite CRI</p>
              <p className="text-3xl font-bold text-emerald-400 mt-1">{avgCri}</p>
              <p className="text-xs text-slate-500 mt-1">Combined multi-modal risk index</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Activity className="w-6 h-6" />
            </div>
          </div>
        </section>

        {/* Full-Width Projects & Risk Overview Table */}
        <section className="bg-[#111827] border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Projects &amp; Risk Overview</h2>
              <p className="text-xs text-slate-400">
                Click any <span className="text-sky-400 font-medium">Project ID</span> to open its full-screen forensic graph &amp; EXIF report in this tab
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search ID, vendor, district..."
                  className="bg-[#0b1120] border border-slate-700 text-slate-200 text-xs rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-sky-500"
                />
              </div>

              <select
                value={selectedConstituency}
                onChange={(e) => setSelectedConstituency(e.target.value)}
                className="bg-[#0b1120] border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500"
              >
                {constituencies.map((c) => (
                  <option key={c} value={c}>
                    {c === "ALL" ? "All Districts" : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Project ID</th>
                  <th className="py-3 px-4">District</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">ML Score</th>
                  <th className="py-3 px-4">Collusion</th>
                  <th className="py-3 px-4">Composite CRI</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredProjects.map((p) => {
                  const cri = Number(p.composite_cri);
                  const colScore = Number(p.graph_collusion_score);
                  const isHigh = cri >= 70;
                  const isMed = cri >= 40 && cri < 70;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => openProjectForensics(p.id)}
                      className="hover:bg-slate-800/60 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-sky-400 group-hover:underline flex items-center gap-1.5">
                          {p.id}
                          <ExternalLink className="w-3.5 h-3.5 opacity-70 group-hover:opacity-100" />
                        </span>
                        <span className="text-xs text-slate-400 block">{p.name}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 text-xs">{p.constituency}</td>
                      <td className="py-3.5 px-4">
                        <span className="text-slate-200 font-medium">{p.vendor_name}</span>
                        <span className="text-xs text-slate-500 block">{p.vendor_id}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 font-mono text-xs">{p.ml_anomaly_score}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            colScore >= 70
                              ? "bg-red-500/15 text-red-400 border border-red-500/30"
                              : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          }`}
                        >
                          {colScore} / 100
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-bold ${
                            isHigh ? "text-red-400" : isMed ? "text-amber-400" : "text-emerald-400"
                          }`}
                        >
                          {cri}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-800 group-hover:bg-sky-500/20 group-hover:text-sky-300 text-slate-300 text-xs font-medium border border-slate-700 transition">
                          Inspect &rarr;
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
