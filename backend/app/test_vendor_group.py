import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.risk_scorer import (
    calculate_composite_risk,
    calculate_graph_collusion_score,
    evaluate_vendor_group_risk,
)


def test_single_owner_four_managers_separate_projects_not_fraud():
    """1 businessman with 4 managers taking 4 different projects sharing 1 bank is NOT fraud."""
    records = [
        {
            "project_id": f"MPLAD_30{i}",
            "tender_id": f"TEND_30{i}",
            "vendor_id": f"V_MGR_{i}",
            "bank_hash": "HASH_OWNER_BIZ_01",
            "declared_parent_id": "OWNER_BIZ_01",
        }
        for i in range(1, 5)
    ]
    res = evaluate_vendor_group_risk(records)
    details = res["details"]
    assert len(details) == 4
    assert all(d["classification"] == "VERIFIED_OWNER_GROUP" for d in details)
    assert all(d["is_fraud"] is False for d in details)
    assert all(d["graph_score"] == 5.0 for d in details)

    cri = calculate_composite_risk(financial_score=15.0, graph_score=5.0, visual_score=5.0)
    assert cri["risk_band"] == "GREEN"


def test_declared_siblings_bidding_same_tender_flagged_conflict():
    """Declared sister-concerns under the same owner competing in the SAME tender are flagged."""
    records = [
        {
            "project_id": "MPLAD_402",
            "tender_id": "TEND_402",
            "vendor_id": "V_SIB_1",
            "bank_hash": "HASH_OWNER_BIZ_02",
            "declared_parent_id": "OWNER_BIZ_02",
        },
        {
            "project_id": "MPLAD_402",
            "tender_id": "TEND_402",
            "vendor_id": "V_SIB_2",
            "bank_hash": "HASH_OWNER_BIZ_02",
            "declared_parent_id": "OWNER_BIZ_02",
        },
    ]
    res = evaluate_vendor_group_risk(records)
    details = res["details"]
    assert all(d["classification"] == "CONFLICT_OF_INTEREST" for d in details)
    assert all(d["is_fraud"] is True for d in details)
    assert all(d["graph_score"] == 75.0 for d in details)


def test_undeclared_shared_bank_cartel_and_desk_review():
    """Undeclared shared bank on same tender = Cartel Fraud; separate tenders = Desk Review."""
    same_tender_cartel = [
        {
            "project_id": "MPLAD_401",
            "tender_id": "TEND_401",
            "vendor_id": "V_CARTEL_A",
            "bank_hash": "HASH_CARTEL_99",
            "declared_parent_id": None,
        },
        {
            "project_id": "MPLAD_401",
            "tender_id": "TEND_401",
            "vendor_id": "V_CARTEL_B",
            "bank_hash": "HASH_CARTEL_99",
            "declared_parent_id": None,
        },
    ]
    cartel_res = evaluate_vendor_group_risk(same_tender_cartel)
    assert all(d["classification"] == "CARTEL_BID_RIGGING" for d in cartel_res["details"])
    assert all(d["is_fraud"] is True for d in cartel_res["details"])

    separate_undeclared = [
        {
            "project_id": "MPLAD_501",
            "tender_id": "TEND_501",
            "vendor_id": "V_UNLINKED_1",
            "bank_hash": "HASH_UNKNOWN_55",
            "declared_parent_id": "",
        },
        {
            "project_id": "MPLAD_502",
            "tender_id": "TEND_502",
            "vendor_id": "V_UNLINKED_2",
            "bank_hash": "HASH_UNKNOWN_55",
            "declared_parent_id": "",
        },
    ]
    review_scores = calculate_graph_collusion_score(separate_undeclared)
    assert review_scores["V_UNLINKED_1"] == 45.0
    assert review_scores["V_UNLINKED_2"] == 45.0
