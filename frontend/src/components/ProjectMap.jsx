import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { useEffect } from "react";
import { MapPin, ExternalLink } from "lucide-react";

function RecenterMap({ lat, lon }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lon) {
      map.setView([lat, lon], 7, { animate: true });
    }
  }, [lat, lon, map]);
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
  streamlitUrl = "http://localhost:8501",
}) {
  const centerLat = activeProject?.lat || 23.8;
  const centerLon = activeProject?.lon || 77.9;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-base text-[#0f2942] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-teal-600" />
            GIS Project Risk Map
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any pin to inspect project telemetry or open the full forensic graph
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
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
      </div>

      <div className="h-[340px] w-full">
        <MapContainer
          center={[centerLat, centerLon]}
          zoom={6}
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={activeProject?.lat} lon={activeProject?.lon} />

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
                  <div className="text-xs space-y-1.5 min-w-[190px]">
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
                        Inspect Details
                      </button>
                      <a
                        href={`${streamlitUrl}/?project_id=${encodeURIComponent(project.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1.5 bg-teal-50 text-teal-700 border border-teal-200 rounded-md font-semibold text-[11px] inline-flex items-center gap-1"
                        title="Open in Forensic Engine"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
