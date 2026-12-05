const STORAGE_KEY = "enetra_service_settings_v1";

export const DEFAULT_SERVICE_URLS = {
  mlApiUrl: "http://localhost:8000",
  streamlitUrl: "http://localhost:8501",
  graphApiUrl: "http://localhost:8001",
};

export function loadServiceUrls() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SERVICE_URLS;
    return { ...DEFAULT_SERVICE_URLS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SERVICE_URLS;
  }
}

export function saveServiceUrls(urls) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(urls));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function normalizeUrl(url) {
  return String(url || "").replace(/\/+$/, "");
}

export async function checkMlHealth(baseUrl) {
  const res = await fetch(`${normalizeUrl(baseUrl)}/health`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function checkGraphHealth(baseUrl) {
  const res = await fetch(`${normalizeUrl(baseUrl)}/`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function predictFinancialAnomaly(baseUrl, payload) {
  const res = await fetch(`${normalizeUrl(baseUrl)}/predict/financial-anomaly`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function calculateCompositeRisk(baseUrl, payload) {
  const res = await fetch(`${normalizeUrl(baseUrl)}/calculate-risk-score`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function verifyVisualEvidence(baseUrl, file) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${normalizeUrl(baseUrl)}/verify/visual`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchProjectGraph(baseUrl, projectId) {
  const res = await fetch(
    `${normalizeUrl(baseUrl)}/api/v1/graph/project/${encodeURIComponent(projectId)}`
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function evaluateVendorGroup(baseUrl, records) {
  const res = await fetch(`${normalizeUrl(baseUrl)}/evaluate/vendor-group`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ records }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}
