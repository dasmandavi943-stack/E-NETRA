import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { useEffect, useState } from "react";
import { MapPin, Network, Globe, Layers, Search, ExternalLink } from "lucide-react";
import { getSatelliteUrls } from "../utils/projectHelpers";

function RecenterMap({ lat, lon, zoomLevel }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lon) {
      map.setView([lat, lon], zoomLevel, { animate: true });
    }
  }, [lat, lon, zoomLevel, map]);
  return null;
}

function getMarkerColor(score) {
  const val = Number(score);
  if (val >= 70) return "#dc2626";
  if (val >= 40) return "#d97706";
  return "#0d9488";
}

export default function ProjectMap({
  projects,
  activeProject,
  onSelectProject,
  onOpenForensicGraph,
}) {
  const [mapStyle, setMapStyle] = useState("satellite");
  const [siteZoom, setSiteZoom] = useState(false);

  const centerLat = activeProject?.lat || 23.8;
  const centerLon = activeProject?.lon || 77.9;
  const targetZoom = siteZoom && activeProject ? 17 : 7;
  const satUrls = activeProject
    ? getSatelliteUrls(activeProject.lat, activeProject.lon)
    : null;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-base text-[#0f2942] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-teal-600" />
            GIS &amp; Satellite Project Risk Map
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch between Street &amp; Satellite imagery or zoom to ground level for any site
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layer Switcher */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMapStyle("street")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                mapStyle === "street"
                  ? "bg-white text-[#0f2942] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Street
            </button>
            <button
              type="button"
              onClick={() => setMapStyle("satellite")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                mapStyle === "satellite"
                  ? "bg-[#0f2942] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-teal-300" /> Satellite
            </button>
          </div>

          {/* Site Zoom Toggle */}
          <button
            type="button"
            onClick={() => setSiteZoom((prev) => !prev)}
            disabled={!activeProject}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              siteZoom
                ? "bg-teal-600 text-white border-teal-600"
                : "bg-white text-[#0f2942] border-slate-200 hover:bg-slate-50"
            }`}
            title="Zoom to ground-level satellite view of selected project"
          >
            <Search className="w-3.5 h-3.5" />
            {siteZoom ? "Overview (7x)" : "Site Zoom (17x)"}
          </button>
        </div>
      </div>

      <div className="h-[360px] w-full relative">
        <MapContainer
          center={[centerLat, centerLon]}
          zoom={6}
          maxZoom={20}
          className="h-full w-full z-0"
        >
          {mapStyle === "satellite" ? (
            <TileLayer
              attribution="Imagery &copy; Google"
              url="https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
              subdomains={["0", "1", "2", "3"]}
              maxNativeZoom={20}
              maxZoom={20}
            />
          ) : (
            <TileLayer
              attribution="&copy; OpenStreetMap &copy; CARTO"
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              maxNativeZoom={18}
              maxZoom={19}
            />
          )}
          <RecenterMap
            lat={activeProject?.lat}
            lon={activeProject?.lon}
            zoomLevel={targetZoom}
          />

          {projects.map((project) => {
            const color = getMarkerColor(project.composite_cri);
            const isSelected = activeProject?.id === project.id;
            return (
              <CircleMarker
                key={project.id}
                center={[Number(project.lat), Number(project.lon)]}
                radius={isSelected ? 12 : 9}
                pathOptions={{
                  color: isSelected ? "#0f2942" : "#ffffff",
                  weight: isSelected ? 3 : 2,
                  fillColor: color,
                  fillOpacity: 0.9,
                }}
                eventHandlers={{
                  click: () => onSelectProject(project),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1.5 min-w-[205px]">
                    <div className="font-bold text-[#0f2942]">
                      {project.id} — {project.constituency}
                    </div>
                    <div className="text-slate-700 font-medium">{project.name}</div>
                    <div className="text-slate-500">Vendor: {project.vendor_name}</div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <span>Composite CRI:</span>
                      <strong className="text-[#0f2942]">{project.composite_cri} / 100</strong>
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="flex-1 px-2.5 py-1.5 bg-[#0f2942] text-white rounded-md font-semibold text-[11px] hover:bg-[#163a5c]"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMapStyle("satellite");
                          setSiteZoom(true);
                        }}
                        className="px-2 py-1.5 bg-slate-100 text-[#0f2942] rounded-md font-semibold text-[11px] hover:bg-slate-200"
                        title="Zoom Satellite to Site"
                      >
                        17x
                      </button>
                      {onOpenForensicGraph && (
                        <button
                          type="button"
                          onClick={() => onOpenForensicGraph(project)}
                          className="px-2 py-1.5 bg-teal-50 text-teal-700 border border-teal-200 rounded-md font-semibold text-[11px] inline-flex items-center gap-1"
                          title="Open Full Forensic Graph"
                        >
                          <Network className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Legend & Historical Timeline Shortcut */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> High (70+)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Medium (40–69)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600" /> Low (&lt;40)
          </span>
        </div>

        {activeProject && satUrls && (
          <a
            href={satUrls.googleEarth}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800"
          >
            Historical Timeline ({activeProject.id})
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
