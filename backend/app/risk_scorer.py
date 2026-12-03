import networkx as nx
import pandas as pd

# 1. Sample Project & Vendor Data (e-netra.csv structure)
data = [
    # Case A: Genuine Owner assigning 2 sub-vendors on DIFFERENT tenders (Same Bank Hash)
    {
        "project_id": "MPLAD_101",
        "tender_id": "TEND_01",
        "vendor_id": "V_101",
        "bank_hash": "HASH_OWNER_99",
        "declared_parent_id": "GRP_ALPHA",  # Officially declared under same owner/GST group
        "ml_score": 12.0,                   # Normal pricing (no inflation)
        "exif_score": 5.0                   # Verified on-site GPS photo
    },
    {
        "project_id": "MPLAD_102",
        "tender_id": "TEND_02",
        "vendor_id": "V_102",
        "bank_hash": "HASH_OWNER_99",
        "declared_parent_id": "GRP_ALPHA",
        "ml_score": 15.0,
        "exif_score": 8.0
    },
    # Case B: Actual Cartel Fraud bidding in the SAME tender (Same Bank Hash)
    {
        "project_id": "MPLAD_205",
        "tender_id": "TEND_05",
        "vendor_id": "V_201",
        "bank_hash": "HASH_CARTEL_77",
        "declared_parent_id": None,         # Hidden relationship
        "ml_score": 82.0,                   # High cost inflation
        "exif_score": 90.0                  # Off-site / stripped EXIF photo
    },
    {
        "project_id": "MPLAD_205",
        "tender_id": "TEND_05",
        "vendor_id": "V_202",
        "bank_hash": "HASH_CARTEL_77",
        "declared_parent_id": None,
        "ml_score": 82.0,
        "exif_score": 90.0
    }
]

df = pd.DataFrame(data)


def calculate_graph_collusion_score(df: pd.DataFrame) -> dict:
    """
    Detects genuine vs. fraudulent shared bank hashes using NetworkX.
    """
    G = nx.Graph()

    # Step 1: Add all vendors as nodes with metadata
    for _, row in df.iterrows():
        G.add_node(
            row["vendor_id"],
            bank_hash=row["bank_hash"],
            tender_id=row["tender_id"],
            parent_id=row["declared_parent_id"]
        )

    # Step 2: Connect vendors that share the same bank_hash
    vendors = list(G.nodes(data=True))
    for i in range(len(vendors)):
        for j in range(i + 1, len(vendors)):
            v1_id, v1_attr = vendors[i]
            v2_id, v2_attr = vendors[j]

            if v1_attr["bank_hash"] == v2_attr["bank_hash"]:
                # Rule 1: Check if they are officially declared sister-concerns
                is_declared_group = (
                    v1_attr["parent_id"] is not None
                    and v1_attr["parent_id"] == v2_attr["parent_id"]
                )

                # Rule 2: Check if they competed in the SAME tender (Bid-Rigging)
                same_tender_conflict = (v1_attr["tender_id"] == v2_attr["tender_id"])

                if same_tender_conflict and not is_declared_group:
                    edge_risk = 95.0   # High Fraud Risk: Fake competition in same tender
                elif is_declared_group and not same_tender_conflict:
                    edge_risk = 10.0   # Safe: Verified owner group on separate projects
                else:
                    edge_risk = 30.0   # Watchlist: Undeclared link, but different tenders

                G.add_edge(v1_id, v2_id, risk=edge_risk)

    # Step 3: Assign final Graph Score per vendor
    graph_scores = {}
    for node in G.nodes():
        edges = G.edges(node, data=True)
        if not edges:
            graph_scores[node] = 0.0
        else:
            # Take the highest risk edge connected to this vendor
            graph_scores[node] = max(edge[2]["risk"] for edge in edges)

    return graph_scores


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


# --- Run Audit Pipeline ---
graph_results = calculate_graph_collusion_score(df)

for _, row in df.iterrows():
    v_id = row["vendor_id"]
    g_score = graph_results[v_id]
    cri_score, risk_band = calculate_cri(row["ml_score"], g_score, row["exif_score"])
    print(f"Project: {row['project_id']} | Vendor: {v_id} | Graph Score: {g_score} | Final CRI: {cri_score} -> {risk_band}")