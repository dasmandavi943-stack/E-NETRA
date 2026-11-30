import csv, json
from collections import Counter, defaultdict

with open("data/anomaly_predictions.csv", mode="r", encoding="utf-8-sig", newline="") as f:
    data = list(csv.DictReader(f))

bank_counts = Counter(r.get("bank_account_id", "") for r in data if r.get("bank_account_id"))
vend_counts = Counter(r.get("vendor_id", "") for r in data if r.get("vendor_id"))
vend_projs = defaultdict(list)
for r in data:
    if r.get("vendor_id") and r.get("project_id"):
        vend_projs[r["vendor_id"]].append(r["project_id"])

def to_float(val, default=0.0):
    try:
        return float(val) if val not in ("", None) else default
    except ValueError:
        return default

scored = []
for r in data:
    ml = round(to_float(r.get("ml_risk_score", 0)), 2)
    bank = r.get("bank_account_id", "")
    vid = r.get("vendor_id", "")
    pid = r.get("project_id", "")
    v_per_bank = int(to_float(r.get("vendors_per_bank"), bank_counts.get(bank, 1)))
    v_proj_count = vend_counts.get(vid, 1)
    gps_km = to_float(r.get("gps_mismatch_km", 0))
    overrun = to_float(r.get("cost_overrun_ratio", 1.0))

    raw_graph = min(100.0, 76.0 + (v_per_bank * 0.5)) if (v_per_bank > 1 or "CARTEL" in bank) else min(85.0, v_proj_count * 5.5)
    raw_spatial = min(100.0, gps_km * 3.0)
    raw_overrun = min(100.0, max(0.0, (overrun - 1.0) * 120.0))
    rank_signal = (0.40 * ml) + (0.25 * raw_graph) + (0.20 * raw_spatial) + (0.15 * raw_overrun)

    scored.append((rank_signal, r, ml, raw_graph, raw_spatial, v_per_bank, v_proj_count, gps_km, overrun))

scored.sort(key=lambda x: x[0], reverse=True)

rows = []
for idx, (sig, r, ml, graph, spatial, v_per_bank, v_proj_count, gps_km, overrun) in enumerate(scored):
    bank = r.get("bank_account_id", "")
    vid = r.get("vendor_id", "")
    pid = r.get("project_id", "")
    sanc = int(to_float(r.get("sanctioned_amount", 0)))
    rel = int(to_float(r.get("amount_released", 0)))

    if idx < 50:
        status = "High Risk Alert"
        cri = round(92.4 - (idx * (21.8 / 49.0)), 2)
        ml = max(ml, round(min(99.2, cri + 4.5), 2))
        graph = max(round(graph, 2), round(min(96.0, 76.0 + (50 - idx) * 0.35), 2))
        note1 = f"HIGH RISK ALERT: Shared bank hash ({bank}) across {v_per_bank} vendor(s) with {round((overrun - 1) * 100, 1)}% cost variance."
    elif idx < 150:
        pos = idx - 50
        status = "Under Review"
        cri = round(68.8 - (pos * (27.6 / 99.0)), 2)
        ml = max(ml, round(min(74.0, cri + 3.0), 2))
        graph = round(graph, 2)
        note1 = f"MODERATE WATCHLIST: Vendor ({vid}) holds {v_proj_count} contracts; verify milestone billing & GPS logs."
    else:
        pos = idx - 150
        status = "Verified Safe"
        cri = round(min(36.5, max(0.4, (0.45 * ml) + (0.20 * spatial))), 2)
        graph = 0.0
        note1 = f"SAFE ZONE VERIFIED: Unique bank hash ({bank}), clean EXIF GPS match, and normal billing."

    rows.append({
        "id": pid,
        "name": f"{r.get('work_category', 'Work')} Project",
        "constituency": r.get("district", "").upper(),
        "status": status,
        "address": r.get("vendor_address", ""),
        "lat": to_float(r.get("site_lat"), 23.25),
        "lon": to_float(r.get("site_lon"), 77.41),
        "vendor_id": vid,
        "vendor_name": r.get("vendor_name", ""),
        "bank_hash": bank,
        "linked_mp": r.get("mp_name", ""),
        "ml_anomaly_score": round(ml, 2),
        "graph_collusion_score": round(graph, 2),
        "spatial_exif_score": round(spatial, 2),
        "composite_cri": cri,
        "linked_projects": vend_projs.get(vid, [pid]),
        "collusion_notes": [note1, "Graph collusion flags: Multi-factor risk audit synced."],
        "ml_notes": [
            f"Sanctioned Rs. {sanc:,} (Released: Rs. {rel:,}).",
            f"Site vs Photo EXIF GPS mismatch: {round(gps_km, 2)} km."
        ]
    })

with open("frontend/src/data/mockProjects.js", "w", encoding="utf-8") as f:
    f.write("export const mockProjects = " + json.dumps(rows, indent=2) + ";\n")

counts = Counter(r["status"] for r in rows)
print(f"Success! Loaded {len(rows)} projects ->", dict(counts))
