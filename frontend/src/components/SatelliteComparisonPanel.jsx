import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import { Globe, ExternalLink, Upload, X, Layers, AlertCircle } from "lucide-react";
import { getSatelliteUrls } from "../utils/projectHelpers";

function SyncSatelliteView({ center, zoom, onViewportChange }) {
  const map = useMap();

  useEffect(() => {
    if (center?.[0] && center?.[1]) {
      const curr = map.getCenter();
      const currZoom = map.getZoom();
      const dist =
        Math.abs(curr.lat - center[0]) + Math.abs(curr.lng - center[1]);
      if (dist > 0.00001 || currZoom !== zoom) {
        map.setView(center, zoom, { animate: false });
      }
    }
    const t1 = setTimeout(() => map.invalidateSize(), 60);
    const t2 = setTimeout(() => map.invalidateSize(), 260);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [center, zoom, map]);

  useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      onViewportChange?.([Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6))], map.getZoom());
    },
  });

  return null;
}

const PRE_LAYERS = {
  wayback2023: {
    label: "Wayback 2023",
    desc: "Historical Esri Wayback HD (2023-08-31 archive)",
    url: "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/64776/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri Wayback (2023-08-31)",
    maxNativeZoom: 18,
  },
  wayback2020: {
    label: "Wayback 2020",
    desc: "Historical Esri Wayback (2020-10-14 archive)",
    url: "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/119/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri Wayback (2020-10-14)",
    maxNativeZoom: 17,
  },
  wayback2014: {
    label: "Wayback 2014",
    desc: "Historical Esri Wayback (2014-02-20 archive)",
    url: "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri Wayback (2014-02-20)",
    maxNativeZoom: 17,
  },
  street: {
    label: "Street Map",
    desc: "Baseline street & footprint map (Carto)",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
    maxNativeZoom: 18,
  },
};

export default function SatelliteComparisonPanel({ project }) {
  const [zoom, setZoom] = useState(17);
  const [viewCenter, setViewCenter] = useState(null);
  const [preLayer, setPreLayer] = useState("wayback2023");
  const [postProvider, setPostProvider] = useState("google");
  const [preTileFallback, setPreTileFallback] = useState(false);
  const [preSatelliteSnapshot, setPreSatelliteSnapshot] = useState(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    if (project) {
      setViewCenter([Number(project.lat), Number(project.lon)]);
    }
    setPreTileFallback(false);
  }, [project?.id, project?.lat, project?.lon]);

  useEffect(() => {
    setPreTileFallback(false);
  }, [preLayer]);

  if (!project) return null;

  const lat = Number(project.lat);
  const lon = Number(project.lon);
  const activeCenter = viewCenter || [lat, lon];
  const satUrls = getSatelliteUrls(lat, lon);
  const activePreConfig = PRE_LAYERS[preLayer] || PRE_LAYERS.wayback2023;

  const handleViewportChange = (nextCenter, nextZoom) => {
    setViewCenter(nextCenter);
    if (typeof nextZoom === "number" && nextZoom !== zoom) {
      setZoom(nextZoom);
    }
  };

  const handleUploadPreSat = (file) => {
    if (!file) return;
    setUploadError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreSatelliteSnapshot({
          url: reader.result,
          name: file.name,
        });
      }
    };
    reader.onerror = () => {
      setUploadError("Could not read the selected pre-work image file.");
    };
    reader.readAsDataURL(file);
  };

  const cyclePreLayer = () => {
    setPreTileFallback(false);
    setPreLayer((prev) =>
      prev === "wayback2023"
        ? "wayback2020"
        : prev === "wayback2020"
        ? "wayback2014"
        : prev === "wayback2014"
        ? "street"
        : "wayback2023"
    );
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0f2942] flex items-center gap-2">
            <Globe className="w-4 h-4 text-teal-600" />
            Pre-Work vs. Post-Work Satellite Comparison ({project.id})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Synced HD satellite view at {lat}, {lon} — pan or zoom either map to inspect structures
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {[15, 17, 18, 19].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => {
                  setViewCenter([lat, lon]);
                  setZoom(z);
                }}
                className={`px-2.5 py-1 rounded-lg transition ${
                  zoom === z
                    ? "bg-[#0f2942] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {z}x
              </button>
            ))}
          </div>

          <a
            href={satUrls.googleEarth}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-[#0f2942]"
          >
            Google Earth Historical <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
          </a>

          <a
            href="https://livingatlas.arcgis.com/wayback/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-[#0f2942]"
          >
            Esri Wayback <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
          </a>
        </div>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pre-Work Satellite / Baseline Footprint */}
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col">
          <div className="px-3.5 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[#0f2942] block">
                Pre-Work (Before) Baseline
              </span>
              <span className="text-[11px] text-slate-500">
                {preSatelliteSnapshot
                  ? `Uploaded Pre-Work Image: ${preSatelliteSnapshot.name}`
                  : preTileFallback
                  ? "Fallback Esri Topo Baseline Map"
                  : activePreConfig.desc}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {!preSatelliteSnapshot && (
                <button
                  type="button"
                  onClick={cyclePreLayer}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-teal-400 text-[11px] font-semibold text-[#0f2942]"
                  title="Switch between Wayback 2023, 2020, 2014, and Street Map"
                >
                  <Layers className="w-3 h-3 text-teal-600" />
                  {activePreConfig.label}
                </button>
              )}
              {preSatelliteSnapshot && (
                <button
                  type="button"
                  onClick={() => setPreSatelliteSnapshot(null)}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-red-600"
                  title="Remove uploaded image and show satellite baseline"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-teal-400 text-[11px] font-semibold text-[#0f2942] cursor-pointer">
                <Upload className="w-3 h-3 text-teal-600" />
                Upload Pre-Work Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    handleUploadPreSat(file);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="h-80 w-full relative">
            {preSatelliteSnapshot ? (
              <img
                src={preSatelliteSnapshot.url}
                alt="Pre-work historical satellite"
                onError={() => {
                  setPreSatelliteSnapshot(null);
                  setUploadError("Unsupported image format. Please upload a valid JPG/PNG image.");
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <MapContainer
                key={`pre-map-${project.id}-${preLayer}-${preTileFallback ? "fb" : "main"}`}
                center={activeCenter}
                zoom={zoom}
                maxZoom={20}
                className="h-full w-full z-0"
                whenReady={(ctx) => setTimeout(() => ctx.target.invalidateSize(), 80)}
              >
                <TileLayer
                  attribution={
                    preTileFallback
                      ? "&copy; Esri World Topo"
                      : activePreConfig.attribution
                  }
                  url={
                    preTileFallback
                      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
                      : activePreConfig.url
                  }
                  maxNativeZoom={preTileFallback ? 17 : activePreConfig.maxNativeZoom}
                  maxZoom={20}
                  eventHandlers={{
                    tileerror: () => {
                      if (!preTileFallback) setPreTileFallback(true);
                    },
                  }}
                />
                {preLayer !== "street" && !preTileFallback && (
                  <TileLayer
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                    maxNativeZoom={17}
                    maxZoom={20}
                  />
                )}
                <SyncSatelliteView
                  center={activeCenter}
                  zoom={zoom}
                  onViewportChange={handleViewportChange}
                />
                <CircleMarker
                  center={[lat, lon]}
                  radius={9}
                  pathOptions={{
                    color: "#0f2942",
                    weight: 2.5,
                    fillColor: "#f59e0b",
                    fillOpacity: 0.7,
                  }}
                >
                  <Popup>
                    <div className="text-xs font-semibold">
                      {project.id} Pre-Work Baseline ({lat}, {lon})
                    </div>
                  </Popup>
                </CircleMarker>
              </MapContainer>
            )}
          </div>
        </div>

        {/* Post-Work Current Satellite */}
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col">
          <div className="px-3.5 py-2.5 bg-[#0f2942] text-white border-b border-[#1a3a5c] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold block">
                Post-Work (Current) Satellite Imagery
              </span>
              <span className="text-[11px] text-teal-300">
                {postProvider === "google"
                  ? `HD Google Hybrid Satellite at ${zoom}x`
                  : `Esri World Imagery at ${zoom}x`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setPostProvider((prev) => (prev === "google" ? "esri" : "google"))
                }
                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-semibold text-white cursor-pointer"
                title="Switch Post-Work satellite provider"
              >
                {postProvider === "google" ? "Google HD" : "Esri Sat"}
              </button>
              <span className="px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-[10px] font-semibold text-teal-200">
                Live Aerial
              </span>
            </div>
          </div>

          <div className="h-80 w-full">
            <MapContainer
              key={`post-map-${project.id}-${postProvider}`}
              center={activeCenter}
              zoom={zoom}
              maxZoom={20}
              className="h-full w-full z-0"
              whenReady={(ctx) => setTimeout(() => ctx.target.invalidateSize(), 80)}
            >
              {postProvider === "google" ? (
                <TileLayer
                  attribution="Imagery &copy; Google"
                  url="https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
                  subdomains={["0", "1", "2", "3"]}
                  maxNativeZoom={20}
                  maxZoom={20}
                  eventHandlers={{
                    tileerror: () => setPostProvider("esri"),
                  }}
                />
              ) : (
                <>
                  <TileLayer
                    attribution="Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics"
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                    maxNativeZoom={18}
                    maxZoom={20}
                  />
                  <TileLayer
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                    maxNativeZoom={17}
                    maxZoom={20}
                  />
                </>
              )}
              <SyncSatelliteView
                center={activeCenter}
                zoom={zoom}
                onViewportChange={handleViewportChange}
              />
              <CircleMarker
                center={[lat, lon]}
                radius={9}
                pathOptions={{
                  color: "#ffffff",
                  weight: 2.5,
                  fillColor: project.riskLevel === "High" ? "#dc2626" : "#0d9488",
                  fillOpacity: 0.85,
                }}
              >
                <Popup>
                  <div className="text-xs font-semibold">
                    {project.id} — {project.name} ({lat}, {lon})
                  </div>
                </Popup>
              </CircleMarker>
            </MapContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
