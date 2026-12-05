import os
import json
import pandas as pd
import networkx as nx
from collections import Counter


def _col(df: pd.DataFrame, primary: str, fallback: str) -> str:
    """Resolve column names across both sample_vendors schemas."""
    return primary if primary in df.columns else fallback


def build_vendor_graph(df: pd.DataFrame) -> nx.Graph:
    """Builds a relationship graph linking Contractors/Vendors, BankAccounts, Addresses, and Tenders."""
    G = nx.Graph()
    if df.empty:
        return G

    c_col = _col(df, "contractor_id", "vendor_id")
    n_col = _col(df, "contractor_name", "vendor_name")
    b_col = _col(df, "bank_account_hash", "bank_account_id")
    a_col = _col(df, "registered_address", "vendor_address")
    t_col = "tender_id" if "tender_id" in df.columns else "project_id"
    p_col = "declared_parent_id" if "declared_parent_id" in df.columns else ("parent_id" if "parent_id" in df.columns else None)
    has_gstin = "gstin" in df.columns
    has_bid = "bid_amount" in df.columns
    has_winner = "is_winner" in df.columns
    has_parent = p_col is not None

    for _, row in df.iterrows():
        c_id = str(row[c_col])
        t_id = str(row[t_col])
        b_hash = f"BANK_{row[b_col]}"
        addr = f"ADDR_{row[a_col]}"
        parent_val = (
            str(row[p_col]).strip()
            if has_parent and pd.notna(row[p_col]) and str(row[p_col]).strip() not in ("", "None", "none", "nan", "NaN")
            else None
        )

        G.add_node(
            c_id,
            type="Contractor",
            name=str(row[n_col]),
            gstin=str(row["gstin"]) if has_gstin else None,
            declared_parent_id=parent_val,
        )
        if parent_val:
            p_node = f"PARENT_{parent_val}"
            G.add_node(p_node, type="ParentOwner", parent_id=parent_val)
            G.add_edge(c_id, p_node, relation="OWNED_BY")
            G.add_edge(p_node, b_hash, relation="OWNS_ACCOUNT")
        G.add_node(
            t_id,
            type="Tender",
            project_id=str(row["project_id"]),
            amount=int(row["sanctioned_amount"]),
        )
        G.add_node(b_hash, type="BankAccount")
        G.add_node(addr, type="Address")

        G.add_edge(
            c_id,
            t_id,
            relation="BID_ON",
            bid_amount=int(row["bid_amount"]) if has_bid else int(row["sanctioned_amount"]),
            is_winner=bool(row["is_winner"]) if has_winner else True,
        )
        G.add_edge(c_id, b_hash, relation="USES_ACCOUNT")
        G.add_edge(c_id, addr, relation="LOCATED_AT")

    return G


def _has_undeclared_split(subset: pd.DataFrame, c_col: str, t_col: str) -> tuple[bool, bool, int]:
    """
    Distinguishes genuine declared sister-concerns on separate tenders from
    undeclared multi-vendor rings or same-tender bid-rigging.
    Returns: (has_same_tender_conflict, all_declared_same_parent, unique_vendor_count)
    """
    unique_vendors = subset[c_col].nunique()
    if unique_vendors <= 1:
        return False, True, unique_vendors

    # Check if multiple distinct vendors appeared in the exact same tender
    same_tender_conflict = any(
        grp[c_col].nunique() > 1 for _, grp in subset.groupby(t_col)
    )

    p_col = "declared_parent_id" if "declared_parent_id" in subset.columns else ("parent_id" if "parent_id" in subset.columns else None)
    if p_col:
        valid_parents = subset[p_col].dropna().astype(str).str.strip()
        valid_parents = valid_parents[~valid_parents.isin(["", "None", "none", "nan", "NaN"])]
        parents = valid_parents.unique()
        all_declared = len(parents) == 1 and len(valid_parents) == len(subset)
    else:
        all_declared = False

    return same_tender_conflict, all_declared, unique_vendors


def detect_collusion_and_score(csv_path="graph_engine/data/sample_vendors.csv"):
    df = pd.read_csv(csv_path)
    G = build_vendor_graph(df)

    c_col = _col(df, "contractor_id", "vendor_id")
    n_col = _col(df, "contractor_name", "vendor_name")
    b_col = _col(df, "bank_account_hash", "bank_account_id")
    a_col = _col(df, "registered_address", "vendor_address")
    t_col = "tender_id" if "tender_id" in df.columns else "project_id"
    has_winner = "is_winner" in df.columns

    # Precompute co-bidding pairs (contractors bidding together on the same tender)
    pair_counts = Counter()
    for _, group in df.groupby(t_col):
        bidders = sorted(group[c_col].astype(str).unique())
        for i in range(len(bidders)):
            for j in range(i + 1, len(bidders)):
                pair_counts[(bidders[i], bidders[j])] += 1

    # Precompute split-tendering counts (multiple wins under 10 Lakh by same contractor in same district)
    winner_df = df[df["is_winner"] == True] if has_winner else df
    under_threshold = winner_df[winner_df["sanctioned_amount"] < 1000000]
    split_counts = under_threshold.groupby([c_col, "district"]).size().to_dict()

    project_results = []

    for proj_id, proj_df in df.groupby("project_id"):
        risk_score = 0
        reasons = []
        involved_vendors = proj_df[n_col].astype(str).unique().tolist()

        # Check 1: Shared Bank Account — distinguish declared parent groups vs cartel rings
        for b_hash in proj_df[b_col].unique():
            bank_subset = df[df[b_col] == b_hash]
            same_tender, declared_group, shared_cnt = _has_undeclared_split(
                bank_subset, c_col, t_col
            )
            if shared_cnt > 1:
                if same_tender and not declared_group:
                    risk_score += 55
                    reasons.append(
                        f"Same-tender bid rigging: {shared_cnt} competing vendors share bank account {b_hash}"
                    )
                elif same_tender and declared_group:
                    risk_score += 45
                    reasons.append(
                        f"Same-tender conflict of interest: {shared_cnt} declared sister-concerns share bank {b_hash} and bid on the same tender"
                    )
                elif declared_group and not same_tender:
                    reasons.append(
                        f"Verified owner group ({shared_cnt} managers/sub-vendors under same parent) sharing bank {b_hash} on separate projects — Not Fraud"
                    )
                else:
                    risk_score += 35
                    reasons.append(
                        f"Undeclared shared bank account {b_hash} across {shared_cnt} vendors on separate projects (desk review)"
                    )
                break

        # Check 2: Shared Registered Address — distinguish declared sister-concerns vs hidden shell cluster
        for addr in proj_df[a_col].unique():
            addr_subset = df[df[a_col] == addr]
            same_tender, declared_group, shared_cnt = _has_undeclared_split(
                addr_subset, c_col, t_col
            )
            if shared_cnt > 1:
                if declared_group and not same_tender:
                    reasons.append(
                        f"Shared parent office address across {shared_cnt} verified sub-vendors (same owner)"
                    )
                elif same_tender:
                    risk_score += 30
                    reasons.append(
                        f"Same-tender shared physical address detected across {shared_cnt} competing vendors"
                    )
                else:
                    risk_score += 30
                    reasons.append(
                        f"Shared physical address detected across {shared_cnt} undeclared vendors"
                    )
                break

        # Check 3: Repeat Co-Bidding Ring (same pair bidding together >= 3 times)
        bidders = sorted(proj_df[c_col].astype(str).unique())
        for i in range(len(bidders)):
            for j in range(i + 1, len(bidders)):
                co_bids = pair_counts.get((bidders[i], bidders[j]), 0)
                if co_bids >= 3:
                    risk_score += 20
                    reasons.append(
                        f"Bidding Cartel Pattern: Vendors co-bid together on {co_bids} tenders"
                    )
                    break

        # Check 4: Split Tendering (< 10 Lakh repeated wins in same district)
        winners = proj_df[proj_df["is_winner"] == True] if has_winner else proj_df
        for _, w_row in winners.iterrows():
            s_cnt = split_counts.get((w_row[c_col], w_row["district"]), 0)
            if s_cnt >= 3:
                risk_score += 65
                reasons.append(
                    f"Split-Tendering Alert: {w_row[n_col]} won {s_cnt} projects under Rs. 10L in {w_row['district']}"
                )
                break

        final_score = min(100, risk_score)
        risk_level = "HIGH" if final_score >= 70 else ("MEDIUM" if final_score >= 35 else "LOW")

        work_cat = (
            proj_df["work_category"].iloc[0]
            if "work_category" in proj_df.columns
            else "General"
        )
        p_col = "declared_parent_id" if "declared_parent_id" in proj_df.columns else ("parent_id" if "parent_id" in proj_df.columns else None)
        parent_vals = (
            proj_df[p_col].dropna().astype(str).str.strip().tolist()
            if p_col
            else []
        )
        parent_id = next((p for p in parent_vals if p not in ("", "None", "none", "nan", "NaN")), None)

        project_results.append({
            "project_id": proj_id,
            "district": proj_df["district"].iloc[0],
            "work_category": work_cat,
            "sanctioned_amount": int(proj_df["sanctioned_amount"].iloc[0]),
            "declared_parent_id": parent_id,
            "relational_graph_risk": final_score,
            "risk_level": risk_level,
            "involved_vendors": involved_vendors,
            "flags": reasons if reasons else ["No collusion anomalies detected"],
        })

    results_df = pd.DataFrame(project_results)
    os.makedirs("graph_engine/data", exist_ok=True)
    results_df.to_json("graph_engine/data/graph_risk_scores.json", orient="records", indent=2)

    flagged = results_df[results_df["relational_graph_risk"] > 0]
    print(f"Graph built with {G.number_of_nodes()} nodes and {G.number_of_edges()} edges.")
    print(f"Analyzed {len(results_df)} projects -> Flagged {len(flagged)} suspicious projects!\n")
    print("Sample Flagged Projects:")
    print(flagged[["project_id", "district", "relational_graph_risk", "risk_level", "flags"]].to_string(index=False))


if __name__ == "__main__":
    detect_collusion_and_score()
