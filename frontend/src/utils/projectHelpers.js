/**
 * Helpers for normalizing E-NETRA project records, risk bands,
 * financial figures parsed from ml_notes, EXIF GPS math, and CSV exports.
 */

export function cleanAuditNote(text = "") {
  return String(text).replace(/\s\?\s/g, " — ");
}

export function parseFinancialsFromNotes(mlNotes = []) {
  const financeNote = mlNotes.find((n) => /Sanctioned Rs\./i.test(n)) || "";
  const sanctionedMatch = financeNote.match(/Sanctioned Rs\.\s*([\d,]+)/i);
  const releasedMatch = financeNote.match(/Released:\s*Rs\.\s*([\d,]+)/i);

  const sanctionedAmount = sanctionedMatch
    ? Number(sanctionedMatch[1].replace(/,/g, ""))
    : 0;
  const releasedAmount = releasedMatch
    ? Number(releasedMatch[1].replace(/,/g, ""))
    : 0;
  const utilizationPct =
    sanctionedAmount > 0 ? Math.round((releasedAmount / sanctionedAmount) * 100) : 0;

  return { sanctionedAmount, releasedAmount, utilizationPct };
}

export function parseGpsMismatchFromNotes(mlNotes = []) {
  const gpsNote = mlNotes.find((n) => /GPS mismatch:/i.test(n)) || "";
  const match = gpsNote.match(/mismatch:\s*([\d.]+)\s*km/i);
  return match ? Number(match[1]) : 0;
}

export function getRiskLevel(cri) {
  const score = Number(cri) || 0;
  if (score >= 70) return "High";
  if (score >= 40) return "Medium";
  return "Low";
}

export function getRiskBadgeStyles(level) {
  switch (level) {
    case "High":
      return {
        badge: "bg-red-50 text-red-700 border-red-200",
        dot: "bg-red-500",
        text: "text-red-700",
        bar: "bg-red-500",
        hex: "#dc2626",
        label: "High Risk",
      };
    case "Medium":
      return {
        badge: "bg-amber-50 text-amber-700 border-amber-200",
        dot: "bg-amber-500",
        text: "text-amber-700",
        bar: "bg-amber-500",
        hex: "#d97706",
        label: "Medium Risk",
      };
    default:
      return {
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dot: "bg-emerald-500",
        text: "text-emerald-700",
        bar: "bg-teal-600",
        hex: "#0d9488",
        label: "Low Risk",
      };
  }
}

export function enrichProject(project) {
  const { sanctionedAmount, releasedAmount, utilizationPct } =
    parseFinancialsFromNotes(project.ml_notes);
  const gpsMismatchKm = parseGpsMismatchFromNotes(project.ml_notes);
  const riskLevel = getRiskLevel(project.composite_cri);
  const category = String(project.name || "").replace(/\s*Project$/i, "").trim() || "General";

  return {
    ...project,
    parent_id: project.declared_parent_id || project.parent_id || null,
    category,
    sanctionedAmount,
    releasedAmount,
    utilizationPct,
    gpsMismatchKm,
    riskLevel,
    collusion_notes: (project.collusion_notes || []).map(cleanAuditNote),
    ml_notes: (project.ml_notes || []).map(cleanAuditNote),
  };
}

export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function formatCompactINR(amount) {
  const val = Number(amount) || 0;
  if (val >= 10_000_000) return `₹${(val / 10_000_000).toFixed(2)} Cr`;
  if (val >= 100_000) return `₹${(val / 100_000).toFixed(2)} L`;
  return formatINR(val);
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(3));
}

export function findNearestProjectOverlap(project, allProjects = []) {
  if (!project || allProjects.length < 2) return null;
  let nearest = null;
  let minKm = Infinity;

  allProjects.forEach((other) => {
    if (other.id === project.id) return;
    const km = haversineKm(
      Number(project.lat),
      Number(project.lon),
      Number(other.lat),
      Number(other.lon)
    );
    if (km < minKm) {
      minKm = km;
      nearest = other;
    }
  });

  if (!nearest) return null;
  return {
    project: nearest,
    distanceKm: minKm,
    isDuplicateSite: minKm <= 0.1,
    isNearbyOverlap: minKm <= 5.0,
  };
}

export function getMpVendorConcentration(project, allProjects = []) {
  if (!project) return { mpTotal: 0, vendorCount: 0, pct: 0, isConcentrated: false };
  const mpWorks = allProjects.filter((p) => p.linked_mp === project.linked_mp);
  const vendorWorks = mpWorks.filter((p) => p.vendor_id === project.vendor_id);
  const mpTotal = mpWorks.length;
  const vendorCount = vendorWorks.length;
  const pct = mpTotal > 0 ? Math.round((vendorCount / mpTotal) * 100) : 0;
  return {
    mpTotal,
    vendorCount,
    pct,
    isConcentrated: vendorCount >= 2 && pct >= 30,
  };
}

export function getSatelliteUrls(lat, lon) {
  const la = Number(lat);
  const lo = Number(lon);
  return {
    googleEarth: `https://earth.google.com/web/@${la},${lo},500a,800d,35y,0h,0t,0r`,
    googleMapsSat: `https://www.google.com/maps/@${la},${lo},18z/data=!3m1!1e3`,
  };
}

function dmsTupleToDecimal(dms) {
  if (!Array.isArray(dms) || dms.length < 3) return null;
  const toNum = (part) => {
    if (typeof part === "number") return part;
    if (Array.isArray(part) && part.length === 2 && part[1]) {
      return Number(part[0]) / Number(part[1]);
    }
    return Number(part);
  };
  const d = toNum(dms[0]);
  const m = toNum(dms[1]);
  const s = toNum(dms[2]);
  if ([d, m, s].some((v) => Number.isNaN(v))) return null;
  return d + m / 60 + s / 3600;
}

export function parseExifGps(exifData) {
  const gps = exifData?.GPSInfo;
  if (!gps || !gps.GPSLatitude || !gps.GPSLongitude) return null;
  let lat = dmsTupleToDecimal(gps.GPSLatitude);
  let lon = dmsTupleToDecimal(gps.GPSLongitude);
  if (lat === null || lon === null) return null;
  if (gps.GPSLatitudeRef === "S") lat *= -1;
  if (gps.GPSLongitudeRef === "W") lon *= -1;
  return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) };
}

export function exportProjectsCsv(projects, filename = "enetra-audit-report.csv") {
  const headers = [
    "Project ID",
    "Work Name",
    "Constituency",
    "Status",
    "Risk Level",
    "Vendor ID",
    "Vendor Name",
    "Bank Hash",
    "Parent ID",
    "Owner Group Status",
    "Linked MP",
    "Sanctioned INR",
    "Released INR",
    "Utilization %",
    "ML Anomaly Score",
    "Graph Collusion Score",
    "Spatial EXIF Score",
    "Composite CRI",
    "GPS Mismatch km",
  ];

  const rows = projects.map((p) => [
    p.id,
    p.name,
    p.constituency,
    p.status,
    p.riskLevel,
    p.vendor_id,
    p.vendor_name,
    p.bank_hash,
    p.declared_parent_id || "",
    p.owner_group_status || "",
    p.linked_mp,
    p.sanctionedAmount,
    p.releasedAmount,
    p.utilizationPct,
    p.ml_anomaly_score,
    p.graph_collusion_score,
    p.spatial_exif_score,
    p.composite_cri,
    p.gpsMismatchKm,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) =>
      row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
