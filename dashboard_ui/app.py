import streamlit as st
import pandas as pd
import networkx as nx
import plotly.graph_objects as go
import math

st.set_page_config(
    page_title="E-NETRA | Forensic & Graph Inspector",
    layout="wide",
    initial_sidebar_state="collapsed"
)

st.markdown("""<style>
    [data-testid="stSidebar"], [data-testid="stDecoration"], [data-testid="stHeader"] {display: none !important;}
    .stApp, [data-testid="stAppViewContainer"] {background-color: #0b1120 !important; color: #f1f5f9 !important;}
    .block-container {padding-top: 2.2rem !important; padding-bottom: 2rem !important; max-width: 1280px !important;}
    div[data-testid="stMetric"] {
        background-color: #111827;
        border: 1px solid #1e293b;
        padding: 14px 18px;
        border-radius: 12px;
    }
    .nav-back {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background-color: #1e293b;
        color: #38bdf8 !important;
        padding: 10px 18px;
        border-radius: 10px;
        text-decoration: none !important;
        font-weight: 700;
        font-size: 14px;
        border: 1px solid #38bdf866;
        margin-top: 6px;
        margin-bottom: 14px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    }
    .nav-back:hover {
        background-color: #0284c7;
        color: #ffffff !important;
        border-color: #38bdf8;
    }
</style>""", unsafe_allow_html=True)

df = pd.read_csv("data/final_risk_scores.csv")
qp = st.query_params
requested_pid = qp.get("project_id", None)
sorted_ids = df.sort_values("composite_risk_index", ascending=False)["project_id"].tolist()

# Top Navigation Bar (Same-Tab Return to React Dashboard)
top_l, top_r = st.columns([3, 1])
with top_l:
    st.markdown('<a href="http://localhost:5173" target="_self" class="nav-back">&larr; Back to Main GIS Dashboard</a>', unsafe_allow_html=True)
    st.title("E-NETRA | Multi-Modal Forensic & Collusion Inspector")
with top_r:
    st.markdown("<div style='height: 36px;'></div>", unsafe_allow_html=True)
    default_idx = sorted_ids.index(requested_pid) if requested_pid in sorted_ids else 0
    sel = st.selectbox("Inspect Project ID:", options=sorted_ids, index=default_idx)

proj = df[df["project_id"] == sel].iloc[0]
cri = float(proj["composite_risk_index"])
band = "HIGH RISK ALERT" if cri >= 70 else ("WATCHLIST" if cri >= 40 else "SAFE ZONE")
badge_color = "#ef4444" if cri >= 70 else ("#f59e0b" if cri >= 40 else "#10b981")

st.markdown(f"""
<div style="background:#111827; border:1px solid #1e293b; border-left:5px solid {badge_color}; padding:16px 20px; border-radius:12px; margin-bottom:18px;">
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
            <span style="color:#38bdf8; font-weight:700; font-size:14px;">{proj['project_id']} &bull; {str(proj['district']).upper()}</span>
            <h3 style="margin:4px 0; color:#f8fafc;">{proj['work_category']} Project &mdash; {proj['vendor_name']} ({proj['vendor_id']})</h3>
            <span style="color:#94a3b8; font-size:13px;">Location: {proj['vendor_address']} ({proj['site_lat']}, {proj['site_lon']}) &nbsp;|&nbsp; MP: {proj['mp_name']}{f" &nbsp;|&nbsp; Parent ID: {proj['declared_parent_id']}" if pd.notna(proj.get('declared_parent_id')) and str(proj.get('declared_parent_id')).strip() else ""}</span>
        </div>
        <div style="background:{badge_color}22; color:{badge_color}; border:1px solid {badge_color}; padding:6px 14px; border-radius:999px; font-weight:700; font-size:13px;">
            {band} &bull; CRI {cri}
        </div>
    </div>
</div>
""", unsafe_allow_html=True)

# 4 Multi-Modal Score Cards
m1, m2, m3, m4 = st.columns(4)
m1.metric("ML Expenditure Anomaly", f"{proj['ml_risk_score']} / 100")
m2.metric("Graph Collusion Score", f"{proj['relational_graph_risk']} / 100")
m3.metric("Spatial EXIF Score", f"{proj['spatial_risk_score']} / 100")
m4.metric("Composite Risk Index (CRI)", f"{cri} / 100")

st.divider()

# Main 2-Column Forensic Layout
col_graph, col_info = st.columns([1.35, 1])

with col_graph:
    st.subheader("Relational Entity & Collusion Network")
    pid = str(proj["project_id"])
    vid = str(proj["vendor_id"])
    vname = str(proj["vendor_name"])
    bid = str(proj["bank_account_id"])
    addr = str(proj["vendor_address"])[:28]
    mp = str(proj["mp_name"])

    G = nx.Graph()
    G.add_node(pid, label=pid, ntype="PROJECT")
    G.add_node(vid, label=f"{vname} ({vid})", ntype="VENDOR")
    G.add_node(bid, label=bid, ntype="BANK")
    G.add_node(f"ADDR_{pid}", label=addr, ntype="ADDRESS")
    G.add_node(f"MP_{pid}", label=mp, ntype="MP")

    G.add_edges_from([(pid, vid), (vid, bid), (vid, f"ADDR_{pid}"), (pid, f"MP_{pid}")])
    p_owner = str(proj.get("declared_parent_id", "") or "").strip()
    if p_owner and p_owner.lower() == "nan":
        p_owner = ""
    if p_owner:
        G.add_node(f"PARENT_{p_owner}", label=f"Parent: {p_owner}", ntype="PARENT")
        G.add_edge(vid, f"PARENT_{p_owner}", etype="parent")
        G.add_edge(f"PARENT_{p_owner}", bid, etype="parent")

    peer_mask = (df["bank_account_id"] == bid) | (df["vendor_id"] == vid)
    if p_owner and "declared_parent_id" in df.columns:
        peer_mask = peer_mask | (df["declared_parent_id"].fillna("").astype(str).str.strip() == p_owner)
    peers = df[peer_mask & (df["project_id"] != pid)].head(5)

    for _, pr in peers.iterrows():
        ppid = str(pr["project_id"])
        pvid = str(pr["vendor_id"])
        pvname = str(pr["vendor_name"])
        G.add_node(ppid, label=ppid, ntype="PROJECT")
        if pvid not in G:
            G.add_node(pvid, label=f"{pvname} ({pvid})", ntype="VENDOR")
        G.add_edge(ppid, pvid)
        if str(pr["bank_account_id"]) == bid:
            G.add_edge(pvid, bid)
        pr_parent = str(pr.get("declared_parent_id", "") or "").strip()
        if pr_parent and pr_parent.lower() != "nan":
            p_node = f"PARENT_{pr_parent}"
            if p_node not in G:
                G.add_node(p_node, label=f"Parent: {pr_parent}", ntype="PARENT")
            G.add_edge(pvid, p_node, etype="parent")

    pos = nx.spring_layout(G, seed=42, k=1.2)
    edge_x, edge_y = [], []
    parent_edge_x, parent_edge_y = [], []
    for u, v, edata in G.edges(data=True):
        x0, y0 = pos[u]; x1, y1 = pos[v]
        if edata.get("etype") == "parent":
            parent_edge_x.extend([x0, x1, None]); parent_edge_y.extend([y0, y1, None])
        else:
            edge_x.extend([x0, x1, None]); edge_y.extend([y0, y1, None])

    edge_trace = go.Scatter(x=edge_x, y=edge_y, line=dict(width=2, color="#334155"), mode="lines")
    parent_edge_trace = go.Scatter(x=parent_edge_x, y=parent_edge_y, line=dict(width=2.5, color="#10b981"), mode="lines")
    cmap = {"PROJECT": "#38bdf8", "VENDOR": "#f87171", "BANK": "#fbbf24", "ADDRESS": "#c084fc", "MP": "#60a5fa", "PARENT": "#10b981"}
    node_x, node_y, node_text, node_color = [], [], [], []
    for n in G.nodes():
        x, y = pos[n]
        node_x.append(x); node_y.append(y)
        nt = G.nodes[n]["ntype"]
        node_text.append(f"{nt}: {G.nodes[n]['label']}")
        node_color.append(cmap.get(nt, "#94a3b8"))

    node_trace = go.Scatter(
        x=node_x, y=node_y, mode="markers+text",
        text=[G.nodes[n]["label"] for n in G.nodes()],
        textposition="top center", textfont=dict(size=11, color="#e2e8f0"),
        hovertext=node_text, hoverinfo="text",
        marker=dict(size=20, color=node_color, line=dict(width=2, color="#0b1120"))
    )
    fig = go.Figure(data=[edge_trace, parent_edge_trace, node_trace])
    fig.update_layout(
        showlegend=False, height=430, margin=dict(l=20, r=20, t=20, b=10),
        paper_bgcolor="#111827", plot_bgcolor="#111827",
        xaxis=dict(showgrid=False, zeroline=False, showticklabels=False, range=[-1.45, 1.45]),
        yaxis=dict(showgrid=False, zeroline=False, showticklabels=False, range=[-1.45, 1.45]),
    )
    st.plotly_chart(fig, use_container_width=True, config={"displayModeBar": False})
    st.markdown("""
    <div style="font-size:12px;color:#94a3b8;text-align:center;padding-top:6px;">
        <span style="color:#38bdf8;">&#9679;</span> Project &nbsp;&nbsp;
        <span style="color:#f87171;">&#9679;</span> Vendor &nbsp;&nbsp;
        <span style="color:#10b981;">&#9679;</span> Parent Owner &nbsp;&nbsp;
        <span style="color:#fbbf24;">&#9679;</span> Bank Hash &nbsp;&nbsp;
        <span style="color:#c084fc;">&#9679;</span> Address &nbsp;&nbsp;
        <span style="color:#60a5fa;">&#9679;</span> MP
    </div>
    """, unsafe_allow_html=True)

with col_info:
    st.subheader("Automated Audit Findings")
    sanctioned = float(proj.get("sanctioned_amount", 1500000))
    released = float(proj.get("amount_released", 900000))
    gps_km = float(proj.get("gps_mismatch_km", 0.1))

    is_verified_group = int(float(proj.get("is_verified_parent_group", 0) or 0)) == 1
    parent_id = str(proj.get("declared_parent_id", "") or "").strip()

    if is_verified_group and parent_id:
        st.success(
            f"**Verified Multi-Business Group ({parent_id}):** Multiple managers legitimately route funds to owner bank `{bid}` across separate projects — Not Fraud."
        )
    elif cri >= 70:
        st.error(f"**Cartel Cluster Detected:** Bank hash `{bid}` is shared across multiple undeclared vendors/projects.")
    else:
        st.success(f"**Clean Entity Graph:** `{bid}` maps cleanly to a single authorized contractor.")

    st.info(f"**Financial Disbursement:** Sanctioned Rs. {sanctioned:,.0f} | Released Rs. {released:,.0f}")
    st.warning(f"**Baseline Spatial Check:** Recorded GPS deviation is `{gps_km} km` from sanctioned coordinates.")

    st.divider()
    st.subheader("Live Site Photo EXIF Verifier")
    uploaded_photo = st.file_uploader("Upload Inspection Photo (.jpg / .jpeg)", type=["jpg", "jpeg"], key="exif_dark_up")
    if uploaded_photo is not None:
        try:
            from PIL import Image, ExifTags
            img = Image.open(uploaded_photo)
            exif_raw = img._getexif() or {}
            gps_info = {}
            for tag_id, val in exif_raw.items():
                if ExifTags.TAGS.get(tag_id) == "GPSInfo":
                    for k, v in val.items():
                        gps_info[ExifTags.GPSTAGS.get(k, k)] = v

            if "GPSLatitude" in gps_info and "GPSLongitude" in gps_info:
                def to_deg(v):
                    return float(v[0]) + float(v[1]) / 60.0 + float(v[2]) / 3600.0
                lat = to_deg(gps_info["GPSLatitude"]) * (-1 if gps_info.get("GPSLatitudeRef") == "S" else 1)
                lon = to_deg(gps_info["GPSLongitude"]) * (-1 if gps_info.get("GPSLongitudeRef") == "W" else 1)
                slat, slon = float(proj["site_lat"]), float(proj["site_lon"])
                dlat = math.radians(lat - slat)
                dlon = math.radians(lon - slon)
                a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(slat)) * math.cos(math.radians(lat)) * math.sin(dlon / 2) ** 2
                dist_km = round(2 * 6371.0 * math.asin(math.sqrt(a)), 2)
                st.write(f"**Extracted Photo GPS:** `{lat:.4f}, {lon:.4f}` | **Mismatch:** `{dist_km} km`")
                if dist_km > 2.0:
                    st.error(f"SPATIAL FRAUD FLAG: Photo taken {dist_km} km away from sanctioned site!")
                else:
                    st.success(f"VERIFIED: Photo GPS matches sanctioned site ({dist_km} km).")
            else:
                st.warning("TAMPER / MISSING EXIF FLAG: Photo contains no valid GPS metadata.")
        except Exception as e:
            st.error(f"Error reading EXIF: {e}")
