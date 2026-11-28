import streamlit as st
import pandas as pd
import networkx as nx
import plotly.graph_objects as go

st.set_page_config(page_title="E-NETRA | MPLADS VigilAI Integrity Dashboard", layout="wide", initial_sidebar_state="collapsed")

df = pd.read_csv("data/final_risk_scores.csv")
qp = st.query_params
embed_mode = str(qp.get("embed", "false")).lower() == "true"
requested_pid = qp.get("project_id", None)

def render_network_graph(selected_project, proj, height=345):
    pid = str(proj["project_id"])
    vid = str(proj["vendor_id"])
    vname = str(proj["vendor_name"])
    bid = str(proj["bank_account_id"])
    addr = str(proj["vendor_address"])[:26]
    mp = str(proj["mp_name"])

    G = nx.Graph()
    G.add_node(pid, label=pid, ntype="PROJECT")
    G.add_node(vid, label=f"{vname} ({vid})", ntype="VENDOR")
    G.add_node(bid, label=bid, ntype="BANK")
    G.add_node(f"ADDR_{pid}", label=addr, ntype="ADDRESS")
    G.add_node(f"MP_{pid}", label=mp, ntype="MP")

    G.add_edges_from([(pid, vid), (vid, bid), (vid, f"ADDR_{pid}"), (pid, f"MP_{pid}")])

    peers = df[((df["bank_account_id"] == bid) | (df["vendor_id"] == vid)) & (df["project_id"] != pid)].head(4)
    for _, pr in peers.iterrows():
        ppid = str(pr["project_id"])
        G.add_node(ppid, label=ppid, ntype="PROJECT")
        G.add_edge(vid, ppid)

    pos = nx.spring_layout(G, seed=42, k=1.25)
    edge_x, edge_y = [], []
    for u, v in G.edges():
        x0, y0 = pos[u]; x1, y1 = pos[v]
        edge_x.extend([x0, x1, None]); edge_y.extend([y0, y1, None])

    edge_trace = go.Scatter(x=edge_x, y=edge_y, line=dict(width=1.8, color="#cbd5e1"), mode="lines")
    cmap = {"PROJECT": "#2563eb", "VENDOR": "#dc2626", "BANK": "#d97706", "ADDRESS": "#7c3aed", "MP": "#059669"}
    node_x, node_y, node_text, node_color = [], [], [], []
    for n in G.nodes():
        x, y = pos[n]
        node_x.append(x); node_y.append(y)
        nt = G.nodes[n]["ntype"]
        node_text.append(f"{nt}: {G.nodes[n]['label']}")
        node_color.append(cmap.get(nt, "#475569"))

    node_trace = go.Scatter(
        x=node_x, y=node_y, mode="markers+text",
        text=[G.nodes[n]["label"] for n in G.nodes()],
        textposition="top center", textfont=dict(size=10, color="#0f172a"),
        hovertext=node_text, hoverinfo="text",
        marker=dict(size=18, color=node_color, line=dict(width=2, color="#ffffff"))
    )
    fig = go.Figure(data=[edge_trace, node_trace])
    fig.update_layout(
        showlegend=False, height=height, margin=dict(l=15, r=15, t=15, b=10),
        paper_bgcolor="#f8fafc", plot_bgcolor="#f8fafc",
        xaxis=dict(showgrid=False, zeroline=False, showticklabels=False, range=[-1.4, 1.4]),
        yaxis=dict(showgrid=False, zeroline=False, showticklabels=False, range=[-1.4, 1.4]),
    )
    st.plotly_chart(fig, use_container_width=True, config={"displayModeBar": False})
    st.markdown("<div style='font-size:11px;color:#475569;text-align:center;margin-top:-8px;'>?? Project &nbsp; ?? Vendor &nbsp; ?? Bank &nbsp; ?? Address &nbsp; ?? MP</div>", unsafe_allow_html=True)

sorted_ids = df.sort_values("composite_risk_index", ascending=False)["project_id"].tolist()

if embed_mode:
    st.markdown("""<style>
        [data-testid="stSidebar"], header, footer, [data-testid="stToolbar"], [data-testid="stDecoration"] {display: none !important;}
        .stApp, [data-testid="stAppViewContainer"] {background-color: #f8fafc !important;}
        .block-container {padding: 0.2rem 0.4rem 0rem 0.4rem !important; max-width: 100% !important;}
    </style>""", unsafe_allow_html=True)
    sel = requested_pid if requested_pid in df["project_id"].values else sorted_ids[0]
    render_network_graph(sel, df[df["project_id"] == sel].iloc[0], height=345)
    st.stop()

st.title("E-NETRA | MPLADS VigilAI Integrity Dashboard")
c1, c2, c3, c4 = st.columns(4)
c1.metric("Monitored Projects", len(df))
c2.metric("High-Risk (RED) Alerts", int((df["composite_risk_index"] >= 70).sum()))
c3.metric("Watchlist (YELLOW)", int(((df["composite_risk_index"] >= 40) & (df["composite_risk_index"] < 70)).sum()))
c4.metric("Safe Zone (GREEN)", int((df["composite_risk_index"] < 40).sum()))
st.divider()
sel = st.selectbox("Select Project ID:", options=sorted_ids, index=sorted_ids.index(requested_pid) if requested_pid in sorted_ids else 0)
render_network_graph(sel, df[df["project_id"] == sel].iloc[0], height=380)
