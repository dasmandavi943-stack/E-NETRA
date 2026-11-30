import csv, json
from collections import Counter, defaultdict

with open("data/anomaly_predictions.csv", mode="r", encoding="utf-8-sig", newline="") as f:
    data = list(csv.DictReader(f))

bank_counts = Counter(r.get("bank_account_id", "") for r in data if r.get("bank_account_id"))
vend_projs = defaultdict(list)
for r in data:
    if r.get("vendor_id") and r.get("project_id"):
        vend_projs[r["vendor_id"]].append(r["project_id"])

def to_float(val, default=0.0):
    try:
        return float(val) if val not in ("", None) else default
    except ValueError:
        return default

rows = []
for r in data:
    ml = round(to_float(r.get("ml_risk_score", 0)), 2)
    bank = r.get("bank_account_id", "")
    v_per_bank = int(to_float(r.get("vendors_per_bank"), bank_counts.get(bank, 1)))
    gps_km = to_float(r.get("gps_mismatch_km", 0))

    graph = round(min(100.0, 75.0 + (v_per_bank * 0.5)) if (v_per_bank > 1 or "CARTEL" in bank) else 0.0, 2)
    spatial = round(min(100.0, gps_km * 3.0), 2)
    cri = round((0.45 * ml) + (0.40 * graph) + (0.15 * spatial), 2)

    if cri >= 70:
        status = "High Risk Alert"
    elif cri >= 40:
        status = "Under Review"
    else:
        status = "Verified Safe"

    vid = r.get("vendor_id", "")
    pid = r.get("project_id", "")
    sanc = int(to_float(r.get("sanctioned_amount", 0)))
    rel = int(to_float(r.get("amount_released", 0)))

    if status == "High Risk Alert":
        note1 = f"HIGH RISK ALERT: Shared bank hash ({bank}) across {v_per_bank} vendor(s) - cartel cluster detected."
    elif status == "Under Review":
        note1 = f"MODERATE WATCHLIST: Elevated expenditure variance; verify vendor ({vid}) milestones."
    else:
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
        "ml_anomaly_score": ml,
        "graph_collusion_score": graph,
        "spatial_exif_score": spatial,
        "composite_cri": cri,
        "linked_projects": vend_projs.get(vid, [pid]),
        "collusion_notes": [note1, "Graph collusion flags: None"],
        "ml_notes": [
            f"Sanctioned Rs. {sanc:,} (Released: Rs. {rel:,}).",
            f"Site vs Photo EXIF GPS mismatch: {gps_km} km."
        ]
    })

rows.sort(key=lambda x: x["composite_cri"], reverse=True)

with open("frontend/src/data/mockProjects.js", "w", encoding="utf-8") as f:
    f.write("export const mockProjects = " + json.dumps(rows, indent=2) + ";\n")

counts = Counter(r["status"] for r in rows)
print(f"Success! Loaded {len(rows)} projects ->", dict(counts))
