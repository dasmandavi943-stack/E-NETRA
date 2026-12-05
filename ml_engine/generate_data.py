import random
from datetime import datetime, timedelta
from pathlib import Path
import numpy as np
import pandas as pd

try:
    from faker import Faker
    fake = Faker("en_IN")
except ImportError:
    class _FallbackFaker:
        def last_name(self):
            return random.choice(["Sharma", "Patel", "Verma", "Gupta", "Khan", "Singh", "Rao", "Nair"])
        def address(self):
            return f"{random.randint(10, 99)}, Sector {random.randint(1, 12)}, Bhopal, MP"
    fake = _FallbackFaker()
random.seed(42)
np.random.seed(42)

NUM_ROWS = 500
OUTPUT_PATH = Path("data/mplads_master_dataset.csv")

CATEGORIES = {
    "Road": (400000, 1500000),
    "Water Tank": (150000, 600000),
    "School Room": (300000, 1200000),
    "Solar Light": (50000, 250000),
    "Community Hall": (500000, 2000000),
}

DISTRICTS = ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain"]
DISTRICT_CENTERS = {
    "Bhopal": (23.2350, 77.4300, 0.025),
    "Indore": (22.7250, 75.8750, 0.025),
    "Jabalpur": (23.1650, 79.9350, 0.020),
    "Gwalior": (26.2100, 78.1850, 0.020),
    "Ujjain": (23.1750, 75.7850, 0.015),
}
MP_NAMES = [
    "Shri Alok Sharma",
    "Smt. Sandhya Ray",
    "Shri Shankar Lalwani",
    "Shri Bharat Singh Kushwah",
    "Shri Anil Firojiya",
]

# Create a pool of 60 vendors
vendors = [
    {
        "vendor_id": f"VEND_{100 + i}",
        "vendor_name": f"{fake.last_name()} {random.choice(['Infra', 'Constructions', 'Enterprises', 'Builders', 'Engineering'])}",
        "vendor_address": fake.address().replace("\n", ", "),
        "vendor_phone": f"98{random.randint(10000000, 99999999)}",
        "bank_account_id": f"BANK_HASH_{1000 + i}",
    }
    for i in range(60)
]

rows = []
base_date = datetime(2025, 1, 1)

for i in range(1, NUM_ROWS + 1):
    category = random.choice(list(CATEGORIES.keys()))
    low, high = CATEGORIES[category]
    estimated_cost = round(random.uniform(low, high), -3)
    sanctioned_amount = round(estimated_cost * random.uniform(0.95, 1.08), -3)

    sanction_dt = base_date + timedelta(days=random.randint(0, 500))
    duration_days = random.randint(45, 240)
    completion_dt = sanction_dt + timedelta(days=duration_days)

    status = random.choices(
        ["Completed", "In Progress", "Sanctioned"], weights=[0.55, 0.30, 0.15]
    )[0]

    if status == "Sanctioned":
        amount_released = round(sanctioned_amount * random.uniform(0.10, 0.30), -3)
    elif status == "In Progress":
        amount_released = round(sanctioned_amount * random.uniform(0.40, 0.75), -3)
    else:
        amount_released = round(sanctioned_amount * random.uniform(0.90, 1.00), -3)

    vendor = random.choice(vendors)
    district = random.choice(DISTRICTS)
    c_lat, c_lon, spread = DISTRICT_CENTERS[district]
    site_lat = round(c_lat + random.uniform(-spread, spread), 4)
    site_lon = round(c_lon + random.uniform(-spread, spread), 4)
    # Normal photo GPS is within ~20 meters of the site
    photo_lat = round(site_lat + random.uniform(-0.0002, 0.0002), 4)
    photo_lon = round(site_lon + random.uniform(-0.0002, 0.0002), 4)

    rows.append(
        {
            "project_id": f"MPLAD_{i:03d}",
            "mp_name": random.choice(MP_NAMES),
            "district": district,
            "work_category": category,
            "estimated_cost": int(estimated_cost),
            "sanctioned_amount": int(sanctioned_amount),
            "amount_released": int(amount_released),
            "sanction_date": sanction_dt.strftime("%Y-%m-%d"),
            "completion_date": completion_dt.strftime("%Y-%m-%d"),
            "status": status,
            "vendor_id": vendor["vendor_id"],
            "vendor_name": vendor["vendor_name"],
            "vendor_address": vendor["vendor_address"],
            "vendor_phone": vendor["vendor_phone"],
            "bank_account_id": vendor["bank_account_id"],
            "declared_parent_id": f"IND_{vendor['vendor_id']}",
            "site_lat": site_lat,
            "site_lon": site_lon,
            "photo_lat": photo_lat,
            "photo_lon": photo_lon,
            "pre_photo_path": f"images/pre_work_{i:03d}.jpg",
            "photo_path": f"images/work_{i:03d}.jpg",
        }
    )

df = pd.DataFrame(rows)

# --- INJECT CONTROLLED ANOMALIES (~8% of dataset) ---

# 1. Financial Fraud (Indices 10 to 24): 3x cost inflation + rapid full payout
for idx in range(10, 25):
    df.loc[idx, "sanctioned_amount"] = int(df.loc[idx, "estimated_cost"] * random.uniform(2.8, 3.6))
    df.loc[idx, "amount_released"] = int(df.loc[idx, "sanctioned_amount"] * 0.98)
    s_dt = datetime.strptime(df.loc[idx, "sanction_date"], "%Y-%m-%d")
    df.loc[idx, "completion_date"] = (s_dt + timedelta(days=random.randint(2, 5))).strftime("%Y-%m-%d")
    df.loc[idx, "status"] = "Completed"

# 2. Vendor Cartel / Collusion (Indices 50 to 64): Distinct vendors sharing 1 bank account & split-tenders
shared_bank = "BANK_HASH_CARTEL_999"
shared_phone = "9826099999"
for idx in range(50, 65):
    df.loc[idx, "bank_account_id"] = shared_bank
    df.loc[idx, "vendor_phone"] = shared_phone
    df.loc[idx, "declared_parent_id"] = ""  # Undeclared relationship (Cartel)
    df.loc[idx, "sanctioned_amount"] = 490000  # Just under 5 Lakh tender threshold

# 3. Ghost / GPS Mismatch (Indices 100 to 114): Completed status but photo GPS is ~15-30 km away
for idx in range(100, 115):
    df.loc[idx, "status"] = "Completed"
    df.loc[idx, "photo_lat"] = round(df.loc[idx, "site_lat"] + random.uniform(0.15, 0.30), 4)
    df.loc[idx, "photo_lon"] = round(df.loc[idx, "site_lon"] + random.uniform(0.15, 0.30), 4)

# 4. Genuine Multi-Business Group (Indices 200 to 203):
#    1 Businessman (OWNER_VERMA_01) hires 4 managers for 4 different projects & categories,
#    all routing payouts into the owner's single bank account (Not Fraud).
biz_cases = [
    ("VEND_BIZ_201", "Verma Roadways (Mgr: R. Sharma)", "Road"),
    ("VEND_BIZ_202", "Verma Waterworks (Mgr: A. Patel)", "Water Tank"),
    ("VEND_BIZ_203", "Verma School Infra (Mgr: S. Khan)", "School Room"),
    ("VEND_BIZ_204", "Verma Solar Grid (Mgr: N. Verma)", "Solar Light"),
]
for offset, (v_id, v_name, cat) in enumerate(biz_cases):
    idx = 200 + offset
    df.loc[idx, "work_category"] = cat
    df.loc[idx, "vendor_id"] = v_id
    df.loc[idx, "vendor_name"] = v_name
    df.loc[idx, "vendor_address"] = "Tower B, Business Hub, MP Nagar, Bhopal"
    df.loc[idx, "bank_account_id"] = "BANK_HASH_OWNER_VERMA_01"
    df.loc[idx, "declared_parent_id"] = "OWNER_VERMA_01"
    df.loc[idx, "estimated_cost"] = 850000
    df.loc[idx, "sanctioned_amount"] = 860000
    df.loc[idx, "amount_released"] = 840000
    df.loc[idx, "status"] = "Completed"
    df.loc[idx, "photo_lat"] = df.loc[idx, "site_lat"]
    df.loc[idx, "photo_lon"] = df.loc[idx, "site_lon"]

# 5. Second Verified Multi-Business Group (Indices 210 to 213): OWNER_PATEL_02
patel_cases = [
    ("VEND_BIZ_211", "Patel Roads & Culverts (Mgr: K. Patel)", "Road"),
    ("VEND_BIZ_212", "Patel Borewells (Mgr: M. Joshi)", "Water Tank"),
    ("VEND_BIZ_213", "Patel School Works (Mgr: R. Tiwari)", "School Room"),
    ("VEND_BIZ_214", "Patel Solar Lights (Mgr: D. Sahu)", "Solar Light"),
]
for offset, (v_id, v_name, cat) in enumerate(patel_cases):
    idx = 210 + offset
    df.loc[idx, "work_category"] = cat
    df.loc[idx, "vendor_id"] = v_id
    df.loc[idx, "vendor_name"] = v_name
    df.loc[idx, "vendor_address"] = "45 Arera Colony, Business Square, Bhopal"
    df.loc[idx, "bank_account_id"] = "BANK_HASH_OWNER_PATEL_02"
    df.loc[idx, "declared_parent_id"] = "OWNER_PATEL_02"
    df.loc[idx, "estimated_cost"] = 720000
    df.loc[idx, "sanctioned_amount"] = 735000
    df.loc[idx, "amount_released"] = 710000
    df.loc[idx, "status"] = "Completed"
    df.loc[idx, "photo_lat"] = df.loc[idx, "site_lat"]
    df.loc[idx, "photo_lon"] = df.loc[idx, "site_lon"]

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(OUTPUT_PATH, index=False)
print(f"Generated {len(df)} records at {OUTPUT_PATH}")