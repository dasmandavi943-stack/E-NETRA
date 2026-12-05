from fastapi.testclient import TestClient
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from api_inference import app


def test_health_endpoint():
    with TestClient(app) as c:
        res = c.get("/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"


def test_predict_financial_anomaly_valid():
    payload = {
        "project_id": "MPLAD-2026-001",
        "sanctioned_amount": 2500000.0,
        "estimated_cost": 2450000.0,
        "disbursed_amount": 1200000.0,
        "unit_rate_billed": 1020.0,
        "sor_benchmark_rate": 1000.0,
        "planned_days": 180,
        "actual_days_elapsed": 90,
        "physical_progress_pct": 50.0,
    }
    with TestClient(app) as c:
        res = c.post("/predict/financial-anomaly", json=payload)
        assert res.status_code == 200
        body = res.json()
        assert body["project_id"] == "MPLAD-2026-001"
        assert 0.0 <= body["financial_risk_score"] <= 100.0
        assert isinstance(body["is_anomaly"], bool)
        assert isinstance(body["top_reasons"], list)


def test_calculate_risk_score_bands():
    with TestClient(app) as c:
        red_res = c.post(
            "/calculate-risk-score",
            json={
                "project_id": "MPLAD-2026-009",
                "financial_score": 85.0,
                "graph_score": 80.0,
                "visual_score": 75.0,
            },
        )
        assert red_res.status_code == 200
        assert red_res.json()["risk_band"] == "RED"
        assert red_res.json()["cri_score"] == 80.5

        green_res = c.post(
            "/calculate-risk-score",
            json={
                "project_id": "MPLAD-2026-010",
                "financial_score": 15.0,
                "graph_score": 20.0,
                "visual_score": 10.0,
            },
        )
        assert green_res.status_code == 200
        assert green_res.json()["risk_band"] == "GREEN"


def test_validation_error_on_invalid_score():
    with TestClient(app) as c:
        res = c.post(
            "/calculate-risk-score",
            json={
                "project_id": "MPLAD-BAD",
                "financial_score": 150.0,
                "graph_score": 20.0,
                "visual_score": 10.0,
            },
        )
        assert res.status_code == 422


def test_verified_owner_group_four_managers_not_fraud():
    """1 businessman with 4 managers on 4 different projects sharing 1 bank account is NOT fraud."""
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
    with TestClient(app) as c:
        res = c.post("/evaluate/vendor-group", json={"records": records})
        assert res.status_code == 200
        details = res.json()["details"]
        assert len(details) == 4
        assert all(d["classification"] == "VERIFIED_OWNER_GROUP" for d in details)
        assert all(d["is_fraud"] is False for d in details)
        assert all(d["graph_score"] == 5.0 for d in details)


def test_undeclared_cartel_and_same_tender_conflict_flagged():
    """Undeclared vendors on the same tender or same-owner siblings competing on the same tender are flagged."""
    cartel_records = [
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
    conflict_records = [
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
    with TestClient(app) as c:
        res_cartel = c.post("/evaluate/vendor-group", json={"records": cartel_records})
        assert res_cartel.status_code == 200
        assert all(d["classification"] == "CARTEL_BID_RIGGING" for d in res_cartel.json()["details"])
        assert all(d["is_fraud"] is True for d in res_cartel.json()["details"])

        res_conflict = c.post("/evaluate/vendor-group", json={"records": conflict_records})
        assert res_conflict.status_code == 200
        assert all(d["classification"] == "CONFLICT_OF_INTEREST" for d in res_conflict.json()["details"])
        assert all(d["is_fraud"] is True for d in res_conflict.json()["details"])
