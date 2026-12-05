import pandas as pd

try:
    import networkx as nx
except ImportError:
    nx = None


def _clean_parent_id(val) -> str | None:
    """Normalize optional declared_parent_id values (treating empty/NaN as None)."""
    if val is None or pd.isna(val):
        return None
    s = str(val).strip()
    if s in ("", "None", "none", "nan", "NaN"):
        return None
    return s


def _classify_shared_bank_pair(
    v1_parent: str | None,
    v2_parent: str | None,
    same_tender_conflict: bool,
) -> tuple[float, str, str]:
    """
    Classify two vendors sharing a bank hash into risk score, status code, and reason.
    Distinguishes verified multi-business owners (1 businessman, multiple managers on
    separate tenders) from undisclosed shell rings or same-tender bid-rigging.
    """
    is_declared_group = v1_parent is not None and v1_parent == v2_parent

    if same_tender_conflict and not is_declared_group:
        return (
            95.0,
            "CARTEL_BID_RIGGING",
            "High Fraud Risk: Undeclared vendors sharing a bank account competed on the same tender.",
        )
    if same_tender_conflict and is_declared_group:
        return (
            75.0,
            "CONFLICT_OF_INTEREST",
            f"Conflict of Interest: Declared sister-concerns under {v1_parent} bid against each other on the same tender.",
        )
    if is_declared_group and not same_tender_conflict:
        return (
            5.0,
            "VERIFIED_OWNER_GROUP",
            f"Verified Owner Group ({v1_parent}): Sub-vendors/managers share owner bank account across separate projects (Not Fraud).",
        )
    return (
        45.0,
        "UNDECLARED_DESK_REVIEW",
        "Watchlist (Desk Review): Undeclared relationship between vendors sharing a bank account on separate projects.",
    )


def evaluate_vendor_group_risk(records) -> dict:
    """
    Evaluate shared-bank vendor records (DataFrame or list of dicts) and return
    per-vendor graph scores, classification labels, and explanations.
    """
    df = records.copy() if isinstance(records, pd.DataFrame) else pd.DataFrame(records)
    if df.empty:
        return {"vendor_scores": {}, "details": []}

    # Support both bank_hash and bank_account_id column names
    bank_col = "bank_hash" if "bank_hash" in df.columns else "bank_account_id"
    tender_col = "tender_id" if "tender_id" in df.columns else "project_id"
    parent_col = (
        "declared_parent_id"
        if "declared_parent_id" in df.columns
        else ("parent_id" if "parent_id" in df.columns else None)
    )

    # Aggregate each vendor's bank hash, parent owner, and set of tenders
    vendor_meta: dict[str, dict] = {}
    for _, row in df.iterrows():
        vid = str(row["vendor_id"])
        t_id = str(row[tender_col])
        b_hash = str(row[bank_col])
        p_id = _clean_parent_id(row[parent_col]) if parent_col else None
        if vid not in vendor_meta:
            vendor_meta[vid] = {"bank_hash": b_hash, "parent_id": p_id, "tenders": set()}
        vendor_meta[vid]["tenders"].add(t_id)

    vendor_ids = list(vendor_meta.keys())
    max_risk = {vid: 0.0 for vid in vendor_ids}
    top_status = {vid: "UNIQUE_BANK" for vid in vendor_ids}
    top_reason = {vid: "Unique bank account; no multi-vendor overlap." for vid in vendor_ids}

    if nx is not None:
        G = nx.Graph()
        for vid, meta in vendor_meta.items():
            G.add_node(vid, **meta)

    for i in range(len(vendor_ids)):
        for j in range(i + 1, len(vendor_ids)):
            v1, v2 = vendor_ids[i], vendor_ids[j]
            m1, m2 = vendor_meta[v1], vendor_meta[v2]
            if m1["bank_hash"] != m2["bank_hash"]:
                continue

            same_tender = bool(m1["tenders"] & m2["tenders"])
            edge_risk, status, reason = _classify_shared_bank_pair(
                m1["parent_id"], m2["parent_id"], same_tender
            )

            if nx is not None:
                G.add_edge(v1, v2, risk=edge_risk, status=status)

            for vid in (v1, v2):
                if edge_risk >= max_risk[vid]:
                    max_risk[vid] = edge_risk
                    top_status[vid] = status
                    top_reason[vid] = reason

    details = [
        {
            "vendor_id": vid,
            "bank_hash": vendor_meta[vid]["bank_hash"],
            "declared_parent_id": vendor_meta[vid]["parent_id"],
            "graph_score": max_risk[vid],
            "classification": top_status[vid],
            "is_fraud": max_risk[vid] >= 60.0,
            "reason": top_reason[vid],
        }
        for vid in vendor_ids
    ]
    return {"vendor_scores": max_risk, "details": details}


def calculate_graph_collusion_score(df: pd.DataFrame) -> dict:
    """
    Detects genuine vs. fraudulent shared bank hashes.
    """
    return evaluate_vendor_group_risk(df)["vendor_scores"]


def calculate_composite_risk(
    financial_score: float,
    graph_score: float,
    visual_score: float,
) -> dict:
    """
    Compute the unified Composite Risk Index (CRI) expected by FastAPI /calculate-risk-score.
    Weights: 40% Financial ML + 30% Graph Collusion + 30% Spatial/Visual.
    """
    cri_score = round(
        (0.40 * float(financial_score))
        + (0.30 * float(graph_score))
        + (0.30 * float(visual_score)),
        2,
    )

    if cri_score >= 60.0:
        risk_band = "RED"
        recommended_action = "Immediate physical site audit & financial freeze recommended."
    elif cri_score >= 35.0:
        risk_band = "YELLOW"
        recommended_action = "Secondary desk review and milestone verification required."
    else:
        risk_band = "GREEN"
        recommended_action = "Normal parameters; routine monitoring only."

    return {
        "cri_score": cri_score,
        "risk_band": risk_band,
        "recommended_action": recommended_action,
        "component_scores": {
            "financial_score": round(float(financial_score), 2),
            "graph_score": round(float(graph_score), 2),
            "visual_score": round(float(visual_score), 2),
        },
    }


def calculate_cri(ml_score: float, graph_score: float, exif_score: float) -> tuple:
    """
    Weighted Fusion for Composite Risk Index (CRI).
    Weights: 40% ML Financial + 35% Graph Collusion + 25% Spatial EXIF
    """
    cri = round((0.40 * ml_score) + (0.35 * graph_score) + (0.25 * exif_score), 2)

    if cri >= 60:
        status = "RED (High Risk - Audit Required)"
    elif cri >= 35:
        status = "YELLOW (Watchlist - Desk Review)"
    else:
        status = "GREEN (Safe Zone - Verified)"

    return cri, status


if __name__ == "__main__":
    # Sample Case A (1 Owner -> 4 Managers on 4 separate projects) vs Case B (Cartel)
    sample_data = [
        {
            "project_id": f"MPLAD_10{i}",
            "tender_id": f"TEND_0{i}",
            "vendor_id": f"V_MGR_0{i}",
            "bank_hash": "HASH_OWNER_99",
            "declared_parent_id": "GRP_ALPHA",
            "ml_score": 12.0,
            "exif_score": 5.0,
        }
        for i in range(1, 5)
    ] + [
        {
            "project_id": "MPLAD_205",
            "tender_id": "TEND_05",
            "vendor_id": "V_201",
            "bank_hash": "HASH_CARTEL_77",
            "declared_parent_id": None,
            "ml_score": 82.0,
            "exif_score": 90.0,
        },
        {
            "project_id": "MPLAD_205",
            "tender_id": "TEND_05",
            "vendor_id": "V_202",
            "bank_hash": "HASH_CARTEL_77",
            "declared_parent_id": None,
            "ml_score": 82.0,
            "exif_score": 90.0,
        },
    ]
    df_sample = pd.DataFrame(sample_data)
    graph_results = calculate_graph_collusion_score(df_sample)

    for _, row in df_sample.iterrows():
        v_id = row["vendor_id"]
        g_score = graph_results[v_id]
        cri_score, risk_band = calculate_cri(row["ml_score"], g_score, row["exif_score"])
        print(f"Project: {row['project_id']} | Vendor: {v_id} | Graph Score: {g_score} | Final CRI: {cri_score} -> {risk_band}")
