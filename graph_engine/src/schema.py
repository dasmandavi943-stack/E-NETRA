import os
import pandas as pd
from dotenv import load_dotenv
from neo4j import GraphDatabase

load_dotenv("graph_engine/.env")

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "password123")

class Neo4jVendorGraph:
    def __init__(self, uri, user, password):
        self.driver = GraphDatabase.driver(uri, auth=(user, password))

    def close(self):
        self.driver.close()

    def create_constraints(self):
        queries = [
            "CREATE CONSTRAINT IF NOT EXISTS FOR (p:Project) REQUIRE p.project_id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (t:Tender) REQUIRE t.tender_id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (c:Contractor) REQUIRE c.contractor_id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (b:BankAccount) REQUIRE b.bank_hash IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (a:Address) REQUIRE a.address IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (o:ParentOwner) REQUIRE o.parent_id IS UNIQUE"
        ]
        with self.driver.session() as session:
            for q in queries:
                session.run(q)

    def load_csv(self, csv_path="graph_engine/data/sample_vendors.csv"):
        df = pd.read_csv(csv_path)
        c_col = "contractor_id" if "contractor_id" in df.columns else "vendor_id"
        n_col = "contractor_name" if "contractor_name" in df.columns else "vendor_name"
        b_col = "bank_account_hash" if "bank_account_hash" in df.columns else "bank_account_id"
        a_col = "registered_address" if "registered_address" in df.columns else "vendor_address"
        t_col = "tender_id" if "tender_id" in df.columns else "project_id"
        p_col = "declared_parent_id" if "declared_parent_id" in df.columns else ("parent_id" if "parent_id" in df.columns else None)

        cypher = """
        MERGE (p:Project {project_id: $project_id})
          SET p.district = $district, p.work_category = $work_category, p.sanctioned_amount = $sanctioned_amount
        MERGE (t:Tender {tender_id: $tender_id})
        MERGE (t)-[:PART_OF]->(p)
        MERGE (c:Contractor {contractor_id: $contractor_id})
          SET c.name = $contractor_name, c.gstin = $gstin, c.declared_parent_id = $parent_id
        MERGE (b:BankAccount {bank_hash: $bank_hash})
        MERGE (a:Address {address: $address})
        MERGE (c)-[:BID_ON {bid_amount: $bid_amount, is_winner: $is_winner}]->(t)
        MERGE (c)-[:USES_ACCOUNT]->(b)
        MERGE (c)-[:LOCATED_AT]->(a)
        WITH c
        WHERE $parent_id IS NOT NULL AND $parent_id <> ''
        MERGE (o:ParentOwner {parent_id: $parent_id})
        MERGE (c)-[:OWNED_BY]->(o)
        """
        with self.driver.session() as session:
            for _, row in df.iterrows():
                raw_parent = row[p_col] if p_col else None
                parent_id = None if pd.isna(raw_parent) or str(raw_parent).strip() in ("", "None", "nan") else str(raw_parent).strip()
                params = {
                    "project_id": str(row["project_id"]),
                    "district": str(row.get("district", "")),
                    "work_category": str(row.get("work_category", "General")),
                    "sanctioned_amount": int(row.get("sanctioned_amount", 0)),
                    "tender_id": str(row[t_col]),
                    "contractor_id": str(row[c_col]),
                    "contractor_name": str(row[n_col]),
                    "gstin": str(row["gstin"]) if "gstin" in df.columns and pd.notna(row["gstin"]) else "",
                    "bank_hash": str(row[b_col]),
                    "address": str(row[a_col]),
                    "bid_amount": int(row["bid_amount"]) if "bid_amount" in df.columns and pd.notna(row["bid_amount"]) else int(row.get("sanctioned_amount", 0)),
                    "is_winner": bool(row["is_winner"]) if "is_winner" in df.columns and pd.notna(row["is_winner"]) else True,
                    "parent_id": parent_id,
                }
                session.run(cypher, **params)
        print(f"Loaded {len(df)} records into Neo4j graph database.")

if __name__ == "__main__":
    try:
        graph = Neo4jVendorGraph(NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD)
        graph.create_constraints()
        graph.load_csv()
        graph.close()
    except Exception as e:
        print(f"Neo4j server not running locally yet ({e}). Local NetworkX graph engine is ready to use!")
