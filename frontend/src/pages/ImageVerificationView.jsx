import { useMemo, useState } from "react";
import {
  Upload,
  Columns2,
  SlidersHorizontal,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Camera,
  ShieldCheck,
  Globe,
  X,
} from "lucide-react";
import { verifyVisualEvidence } from "../services/api";
import SatelliteComparisonPanel from "../components/SatelliteComparisonPanel";
import {
  findNearestProjectOverlap,
  getSatelliteUrls,
  haversineKm,
  parseExifGps,
} from "../utils/projectHelpers";

export default function ImageVerificationView({ projects, mlApiUrl }) {
  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id || "MPLAD_057"
  );
  const [viewMode, setViewMode] = useState("side-by-side");
  const [sliderPos, setSliderPos] = useState(50);

  const [baselineImage, setBaselineImage] = useState(null);
  const [inspectionImage, setInspectionImage] = useState(null);

  const [verifyingSlot, setVerifyingSlot] = useState(null);
  const [baselineExif, setBaselineExif] = useState(null);
  const [inspectionExif, setInspectionExif] = useState(null);
  const [apiError, setApiError] = useState("");

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0],
    [projects, selectedProjectId]
  );

  const nearestOverlap = useMemo(
    () => findNearestProjectOverlap(selectedProject, projects),
    [selectedProject, projects]
  );

  const satUrls = useMemo(
    () => (selectedProject ? getSatelliteUrls(selectedProject.lat, selectedProject.lon) : null),
    [selectedProject]
  );

  const handleClearImage = (slot) => {
    setApiError("");
    if (slot === "baseline") {
      setBaselineImage(null);
      setBaselineExif(null);
    } else {
      setInspectionImage(null);
      setInspectionExif(null);
    }
  };

  const handleFileUpload = (slot, file) => {
    if (!file) return;
    setApiError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const next = { file, url: reader.result, name: file.name, size: file.size };
      if (slot === "baseline") {
        setBaselineImage(next);
        setBaselineExif(null);
      } else {
        setInspectionImage(next);
        setInspectionExif(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const runExifAudit = async (slot) => {
    const target = slot === "baseline" ? baselineImage : inspectionImage;
    if (!target?.file) return;
    setVerifyingSlot(slot);
    setApiError("");

    try {
      const res = await verifyVisualEvidence(mlApiUrl, target.file);
      const parsedCoords = parseExifGps(res.exif_data);
      const distanceKm =
        parsedCoords && selectedProject
          ? haversineKm(
              Number(selectedProject.lat),
              Number(selectedProject.lon),
              parsedCoords.lat,
              parsedCoords.lon
            )
          : null;

      const enriched = { ...res, parsedCoords, distanceKm };
      if (slot === "baseline") setBaselineExif(enriched);
      else setInspectionExif(enriched);
    } catch (err) {
      setApiError(
        `Failed to call POST ${mlApiUrl}/verify/visual. Ensure FastAPI (backend/api_inference.py) is running. (${err.message})`
      );
    } finally {
      setVerifyingSlot(null);
    }
  };

  const renderExifSummary = (exifRes, label) => {
    if (!exifRes) return null;
    const hasGps = Boolean(exifRes.has_gps && exifRes.parsedCoords);
    const mismatch = exifRes.distanceKm !== null && exifRes.distanceKm > 2.0;

    return (
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-bold text-[#0f2942]">{label} EXIF Audit</span>
          {hasGps ? (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${
                mismatch
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              {mismatch ? (
                <>
                  <AlertTriangle className="w-3 h-3" /> Spatial Mismatch ({exifRes.distanceKm} km)
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3 h-3" /> GPS Verified ({exifRes.distanceKm} km)
                </>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="w-3 h-3" /> No GPS EXIF Found
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 text-slate-600 pt-1">
          <div>
            <span className="text-slate-400 block">Camera / Device</span>
            <span className="font-medium text-slate-800">
              {exifRes.exif_data?.Make || "Unknown"} {exifRes.exif_data?.Model || ""}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Timestamp</span>
            <span className="font-medium text-slate-800">
              {exifRes.exif_data?.DateTimeOriginal || exifRes.exif_data?.DateTime || "Not present"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Photo Coordinates</span>
            <span className="font-mono text-slate-800">
              {exifRes.parsedCoords
                ? `${exifRes.parsedCoords.lat}, ${exifRes.parsedCoords.lon}`
                : "Unavailable"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Sanctioned Site</span>
            <span className="font-mono text-slate-800">
              {selectedProject?.lat}, {selectedProject?.lon}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Project Selector & Mode Controls */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Target MPLADS Work
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="mt-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-[#0f2942] focus:outline-none focus:border-teal-500"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name} ({p.constituency})
                </option>
              ))}
            </select>
          </div>

          {selectedProject && (
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 font-semibold text-[#0f2942]">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  Site: {selectedProject.lat}, {selectedProject.lon}
                </span>
                {satUrls && (
                  <a
                    href={satUrls.googleEarth}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" /> Historical Satellite
                  </a>
                )}
              </div>
              <div className="text-slate-500">
                Baseline GPS Mismatch: <strong>{selectedProject.gpsMismatchKm} km</strong> • Nearest Other Asset:{" "}
                <strong>
                  {nearestOverlap
                    ? `${nearestOverlap.project.id} (${nearestOverlap.distanceKm} km)`
                    : "None"}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("side-by-side")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === "side-by-side"
                ? "bg-white text-[#0f2942] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" /> Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === "slider"
                ? "bg-white text-[#0f2942] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Split Slider
          </button>
        </div>
      </section>

      {apiError && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Pre-Work vs. Post-Work Satellite Comparison */}
      <SatelliteComparisonPanel project={selectedProject} />

      {/* Uploaders */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            slot: "baseline",
            title: "Reference / Baseline Site Image",
            sub: "Initial sanction or pre-execution reference photo",
            image: baselineImage,
            exif: baselineExif,
          },
          {
            slot: "inspection",
            title: "Current Field Inspection Image",
            sub: "Latest geo-tagged progress / completion upload",
            image: inspectionImage,
            exif: inspectionExif,
          },
        ].map((box) => (
          <div
            key={box.slot}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0f2942] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-teal-600" />
                  {box.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{box.sub}</p>
              </div>
              {box.image && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={verifyingSlot === box.slot}
                    onClick={() => runExifAudit(box.slot)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold transition"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {verifyingSlot === box.slot ? "Verifying..." : "Verify EXIF GPS"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearImage(box.slot)}
                    title="Remove uploaded image"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <label className="block border-2 border-dashed border-slate-200 hover:border-teal-400 rounded-xl p-4 text-center cursor-pointer transition bg-slate-50/60">
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  handleFileUpload(box.slot, file);
                }}
              />
              {box.image ? (
                <div className="space-y-2">
                  <img
                    src={box.image.url}
                    alt={box.title}
                    className="w-full h-52 object-cover rounded-lg border border-slate-200"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 font-medium px-1">
                    <span className="truncate">
                      {box.image.name} ({Math.round(box.image.size / 1024)} KB)
                    </span>
                    <span className="inline-flex items-center gap-1 text-teal-700 font-semibold shrink-0">
                      <Upload className="w-3 h-3" /> Upload Image
                    </span>
                  </div>
                </div>
              ) : (
                <div className="py-8 space-y-2">
                  <Upload className="w-7 h-7 text-teal-600 mx-auto" />
                  <p className="text-xs font-semibold text-[#0f2942]">
                    Upload Image (JPEG / PNG Site Photo)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Click to upload from your device (e.g., no_fraud_MPLAD_314.jpg, ai_fake_site.jpg)
                  </p>
                </div>
              )}
            </label>

            {renderExifSummary(box.exif, box.slot === "baseline" ? "Reference" : "Inspection")}
          </div>
        ))}
      </section>

      {/* Interactive Comparison Canvas */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0f2942]">
              Visual Comparison Workspace
            </h2>
            <p className="text-xs text-slate-500">
              Compare structural progress and spatial authenticity between uploaded photos
            </p>
          </div>
          {viewMode === "slider" && baselineImage && inspectionImage && (
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span>Reveal: {sliderPos}%</span>
              <input
                type="range"
                min="0"
                max="100"
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="accent-teal-600"
              />
            </div>
          )}
        </div>

        {!baselineImage && !inspectionImage ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            Upload both a reference image and an inspection image above to inspect them side-by-side or with the split comparison slider.
          </div>
        ) : viewMode === "side-by-side" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
              <div className="px-3 py-2 bg-slate-100 text-xs font-semibold text-[#0f2942]">
                Reference / Baseline
              </div>
              {baselineImage ? (
                <img
                  src={baselineImage.url}
                  alt="Baseline comparison"
                  className="w-full h-72 object-contain bg-slate-900/5"
                />
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-400">
                  No baseline image uploaded
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
              <div className="px-3 py-2 bg-slate-100 text-xs font-semibold text-[#0f2942]">
                Current Inspection
              </div>
              {inspectionImage ? (
                <img
                  src={inspectionImage.url}
                  alt="Inspection comparison"
                  className="w-full h-72 object-contain bg-slate-900/5"
                />
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-400">
                  No inspection image uploaded
                </div>
              )}
            </div>
          </div>
        ) : baselineImage && inspectionImage ? (
          <div className="relative w-full h-80 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 select-none">
            <img
              src={inspectionImage.url}
              alt="Inspection overlay"
              className="absolute inset-0 w-full h-full object-contain"
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <img
                src={baselineImage.url}
                alt="Baseline overlay"
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-teal-500 shadow"
              style={{ left: `${sliderPos}%` }}
            />
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#0f2942]/85 text-white text-[11px] font-semibold">
              Baseline
            </span>
            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-teal-700/85 text-white text-[11px] font-semibold">
              Inspection
            </span>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            Upload both images to activate Split Slider mode.
          </div>
        )}
      </section>
    </div>
  );
}
