import { useMemo, useState } from "react";
import { getRiskBadgeStyles } from "../utils/projectHelpers";

const NODE_COLORS = {
  PROJECT_ACTIVE: "#0f2942",
  PROJECT_HIGH: "#dc2626",
  PROJECT_MED: "#d97706",
  PROJECT_LOW: "#0d9488",
  VENDOR: "#e11d48",
  PARENT: "#10b981",
  PARENT_MISSING: "#ef4444",
  BANK: "#d97706",
  ADDRESS: "#7c3aed",
  MP: "#0284c7",
};

export default function CollusionNetworkGraph({
  project,
  allProjects,
  onSelectProject,
  compact = false,
}) {
  const [hoveredId, setHoveredId] = useState(null);

  const graph = useMemo(() => {
    if (!project) return { nodes: [], edges: [] };

    const width = compact ? 560 : 820;
    const height = compact ? 360 : 500;
    const cx = width / 2;
    const cy = height / 2;

    const peerProjects = allProjects
      .filter(
        (p) =>
          p.id !== project.id &&
          (p.bank_hash === project.bank_hash ||
            p.vendor_id === project.vendor_id ||
            (project.declared_parent_id &&
              p.declared_parent_id === project.declared_parent_id) ||
            (project.linked_projects || []).includes(p.id))
      )
      .slice(0, 4);

    const hasParent = Boolean(project.declared_parent_id);
    const parentNodeId = hasParent
      ? `PARENT_${project.declared_parent_id}`
      : `PARENT_MISSING_${project.id}`;

    const projX = cx - (compact ? 130 : 195);
    const projY = cy - (compact ? 25 : 35);
    const mpX = cx - (compact ? 210 : 305);
    const mpY = cy - (compact ? 110 : 155);
    const vendorX = cx + (compact ? 25 : 35);
    const vendorY = cy - (compact ? 25 : 35);
    const parentX = cx + (compact ? 25 : 35);
    const parentY = cy - (compact ? 118 : 170);
    const bankX = cx + (compact ? 195 : 285);
    const bankY = cy - (compact ? 95 : 135);
    const addrX = cx + (compact ? 195 : 285);
    const addrY = cy + (compact ? 22 : 30);

    const nodes = [
      {
        id: project.id,
        label: project.id,
        sublabel: project.name,
        type: "Selected Project",
        x: projX,
        y: projY,
        r: compact ? 18 : 22,
        color: NODE_COLORS.PROJECT_ACTIVE,
        projectRef: project,
      },
      {
        id: `MP_${project.id}`,
        label: project.linked_mp,
        sublabel: "Member of Parliament",
        type: "MP",
        x: mpX,
        y: mpY,
        r: compact ? 13 : 16,
        color: NODE_COLORS.MP,
      },
      {
        id: project.vendor_id,
        label: project.vendor_name,
        sublabel: project.vendor_id,
        type: "Vendor",
        x: vendorX,
        y: vendorY,
        r: compact ? 17 : 21,
        color: NODE_COLORS.VENDOR,
      },
      {
        id: parentNodeId,
        label: hasParent ? project.declared_parent_id : "No Parent ID",
        sublabel: hasParent
          ? "Declared Parent Owner / Businessman"
          : "Undeclared Ownership — Potential Cartel / Shell",
        type: hasParent ? "Parent Owner" : "Unverified Owner",
        x: parentX,
        y: parentY,
        r: compact ? 15 : 19,
        color: hasParent ? NODE_COLORS.PARENT : NODE_COLORS.PARENT_MISSING,
        unverified: !hasParent,
      },
      {
        id: project.bank_hash,
        label: project.bank_hash,
        sublabel:
          project.owner_group_status === "Verified Owner Group" && project.declared_parent_id
            ? `Verified Owner Bank (${project.declared_parent_id})`
            : peerProjects.some((p) => p.bank_hash === project.bank_hash)
            ? "Shared Bank Account"
            : "Unique Bank Account",
        type: "Bank Hash",
        x: bankX,
        y: bankY,
        r: compact ? 15 : 19,
        color: NODE_COLORS.BANK,
      },
      {
        id: `ADDR_${project.id}`,
        label: String(project.address || "").slice(0, 22),
        sublabel: project.constituency,
        type: "Address",
        x: addrX,
        y: addrY,
        r: compact ? 12 : 15,
        color: NODE_COLORS.ADDRESS,
      },
    ];

    const edges = [
      { id: "e1", source: project.id, target: `MP_${project.id}`, label: "MP" },
      { id: "e2", source: project.id, target: project.vendor_id, label: "Awarded" },
      { id: "e3", source: project.vendor_id, target: project.bank_hash, label: "Account" },
      { id: "e4", source: project.vendor_id, target: `ADDR_${project.id}`, label: "Address" },
      {
        id: "e-parent-vendor",
        source: project.vendor_id,
        target: parentNodeId,
        label: hasParent ? "Owned By" : "No Parent",
        verified: hasParent,
        alert: !hasParent,
        dashed: !hasParent,
      },
    ];

    if (hasParent) {
      edges.push({
        id: "e-parent-bank",
        source: parentNodeId,
        target: project.bank_hash,
        label: "Owner Bank",
        verified: true,
      });
    }

    const addedIds = new Set(nodes.map((n) => n.id));
    const showDetailedPeerLabels = peerProjects.length <= 2;

    // Place linked peer projects evenly across the bottom arc with well-spaced vendor nodes
    peerProjects.forEach((peer, idx) => {
      const count = peerProjects.length;
      const marginX = compact ? 75 : 110;
      const spanX = width - marginX * 2;
      const px = count === 1 ? cx - (compact ? 20 : 30) : marginX + (idx / (count - 1)) * spanX;
      const py = height - (compact ? 42 : 52) - (idx % 2 === 1 && count > 2 ? (compact ? 14 : 20) : 0);

      const peerColor =
        peer.riskLevel === "High"
          ? NODE_COLORS.PROJECT_HIGH
          : peer.riskLevel === "Medium"
          ? NODE_COLORS.PROJECT_MED
          : NODE_COLORS.PROJECT_LOW;

      if (!addedIds.has(peer.id)) {
        nodes.push({
          id: peer.id,
          label: peer.id,
          sublabel: `${peer.constituency} • CRI ${peer.composite_cri}`,
          type: "Linked Project",
          x: px,
          y: py,
          r: compact ? 14 : 17,
          color: peerColor,
          projectRef: peer,
        });
        addedIds.add(peer.id);
      }

      const sharedBank = peer.bank_hash === project.bank_hash;
      const sameParent =
        Boolean(project.declared_parent_id) &&
        peer.declared_parent_id === project.declared_parent_id;
      const distinctPeerVendor = peer.vendor_id && peer.vendor_id !== project.vendor_id;

      if (distinctPeerVendor) {
        const pvNodeId = peer.vendor_id;
        if (!addedIds.has(pvNodeId)) {
          const vx = px;
          const vy = py - (compact ? 68 : 96);
          nodes.push({
            id: pvNodeId,
            label: peer.vendor_name,
            sublabel: `${peer.vendor_id}${peer.declared_parent_id ? ` • Parent: ${peer.declared_parent_id}` : " • No Parent ID"}`,
            type: sameParent ? "Sibling Vendor" : "Linked Vendor",
            x: vx,
            y: vy,
            r: compact ? 12 : 14,
            color: NODE_COLORS.VENDOR,
          });
          addedIds.add(pvNodeId);
        }

        edges.push({
          id: `peer-award-${peer.id}`,
          source: peer.id,
          target: pvNodeId,
          label: showDetailedPeerLabels ? "Awarded" : "",
          dashed: !sameParent,
          verified: sameParent,
        });

        if (sharedBank) {
          edges.push({
            id: `peer-bank-${peer.id}`,
            source: pvNodeId,
            target: project.bank_hash,
            label: showDetailedPeerLabels ? (sameParent ? "Owner Bank" : "Shared Bank") : "",
            dashed: !sameParent,
            verified: sameParent,
          });
        }

        if (sameParent) {
          edges.push({
            id: `peer-parent-${pvNodeId}`,
            source: pvNodeId,
            target: parentNodeId,
            label: showDetailedPeerLabels ? "Owned By" : "",
            verified: true,
          });
        } else {
          edges.push({
            id: `peer-noparent-${pvNodeId}`,
            source: pvNodeId,
            target: parentNodeId,
            label: "",
            dashed: true,
            alert: !hasParent,
          });
        }
      } else {
        edges.push({
          id: `peer-${peer.id}`,
          source: sharedBank ? project.bank_hash : project.vendor_id,
          target: peer.id,
          label: showDetailedPeerLabels
            ? sameParent
              ? "Verified Owner"
              : sharedBank
              ? "Shared Bank"
              : "Linked Work"
            : "",
          dashed: true,
          verified: sameParent,
        });
      }
    });

    return { width, height, nodes, edges };
  }, [project, allProjects, compact]);

  const nodeMap = useMemo(() => {
    const map = new Map();
    graph.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [graph.nodes]);

  const hoveredNode = hoveredId ? nodeMap.get(hoveredId) : null;

  return (
    <div className="space-y-3">
      <div className="relative rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="w-full h-auto block select-none"
        >
          <defs>
            <pattern
              id={`grid-${compact ? "c" : "f"}`}
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#grid-${compact ? "c" : "f"})`} />

          {/* Edges */}
          {graph.edges.map((edge) => {
            const s = nodeMap.get(edge.source);
            const t = nodeMap.get(edge.target);
            if (!s || !t) return null;
            const highlighted = hoveredId === s.id || hoveredId === t.id;
            const midX = (s.x + t.x) / 2;
            const midY = (s.y + t.y) / 2;

            return (
              <g key={edge.id}>
                <line
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={
                    highlighted
                      ? "#0d9488"
                      : edge.alert
                      ? "#ef4444"
                      : edge.verified
                      ? "#10b981"
                      : edge.dashed
                      ? "#f59e0b"
                      : "#94a3b8"
                  }
                  strokeWidth={highlighted ? 2.5 : edge.verified ? 2.1 : 1.65}
                  strokeDasharray={edge.dashed ? "5 4" : undefined}
                />
                {!compact && edge.label && (
                  <text
                    x={midX}
                    y={midY - 5}
                    textAnchor="middle"
                    className={`text-[9px] font-semibold ${
                      edge.alert
                        ? "fill-red-600"
                        : edge.verified
                        ? "fill-emerald-700"
                        : "fill-slate-500"
                    }`}
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {graph.nodes.map((node) => {
            const isHovered = hoveredId === node.id;
            const clickable = Boolean(node.projectRef && node.id !== project.id && onSelectProject);
            const maxChars = compact ? 15 : 18;
            const shortLabel =
              node.label.length > maxChars
                ? `${node.label.slice(0, maxChars - 1)}…`
                : node.label;
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => clickable && onSelectProject(node.projectRef)}
                className={clickable ? "cursor-pointer" : "cursor-default"}
              >
                {isHovered && (
                  <circle
                    r={node.r + 6}
                    fill={node.color}
                    fillOpacity="0.16"
                  />
                )}
                <circle
                  r={node.r}
                  fill={node.unverified ? "#fef2f2" : node.color}
                  stroke={node.unverified ? "#ef4444" : "#ffffff"}
                  strokeWidth="2.5"
                  strokeDasharray={node.unverified ? "4 3" : undefined}
                />
                <text
                  y={node.r + 13}
                  textAnchor="middle"
                  className={`text-[10px] font-bold ${
                    node.unverified ? "fill-red-700" : "fill-[#0f2942]"
                  }`}
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredNode && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-xs bg-white/95 backdrop-blur border border-slate-200 rounded-lg px-3 py-2 shadow-md text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#0f2942]">{hoveredNode.type}</span>
              {hoveredNode.projectRef && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                    getRiskBadgeStyles(hoveredNode.projectRef.riskLevel).badge
                  }`}
                >
                  CRI {hoveredNode.projectRef.composite_cri}
                </span>
              )}
            </div>
            <p className="font-semibold text-slate-800 mt-0.5">{hoveredNode.label}</p>
            <p className="text-[11px] text-slate-500">{hoveredNode.sublabel}</p>
            {hoveredNode.projectRef && hoveredNode.id !== project.id && (
              <p className="text-[10px] text-teal-700 font-semibold mt-1">
                Click node to inspect {hoveredNode.id}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0f2942]" /> Selected Project
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#e11d48]" /> Vendor
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" /> Parent Owner
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-[#ef4444] bg-[#fef2f2]" /> No Parent ID
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" /> Bank Hash
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" /> Address
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" /> MP
        </span>
      </div>
    </div>
  );
}
