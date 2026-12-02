"use client";

import React, { useMemo, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import type { EvidenceGraphData } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { statusBadgeVariant } from "@/lib/utils";

const TYPE_STYLES: Record<string, { border: string; bg: string; tagColor: string; tag: string }> = {
  document: {
    border: "rgba(148, 163, 184, 0.45)",
    bg: "#111420",
    tagColor: "#94a3b8",
    tag: "DOCUMENT",
  },
  evidence: {
    border: "rgba(56, 189, 248, 0.5)",
    bg: "#0D1724",
    tagColor: "#38bdf8",
    tag: "EVIDENCE",
  },
  conflict: {
    border: "rgba(248, 113, 113, 0.65)",
    bg: "#211015",
    tagColor: "#f87171",
    tag: "CONFLICT",
  },
  policy_check: {
    border: "rgba(245, 158, 11, 0.55)",
    bg: "#1F180D",
    tagColor: "#fbbf24",
    tag: "POLICY CHECK",
  },
  decision: {
    border: "rgba(139, 92, 246, 0.75)",
    bg: "#18112B",
    tagColor: "#c4b5fd",
    tag: "DECISION",
  },
};

export function EvidenceGraphCanvas({ graph }: { graph: EvidenceGraphData }) {
  const [selectedNode, setSelectedNode] = useState<EvidenceGraphData["nodes"][number] | null>(null);

  const flowNodes: Node[] = useMemo(
    () =>
      graph.nodes.map((n) => {
        const style = TYPE_STYLES[n.type] || TYPE_STYLES.evidence;
        return {
          id: n.id,
          position: n.position,
          data: {
            label: (
              <div className="text-left">
                <div
                  className="text-[10px] font-mono font-semibold tracking-wider"
                  style={{ color: style.tagColor }}
                >
                  {style.tag}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#F4F4F0]">{n.data.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{n.data.subtitle}</div>
              </div>
            ),
          },
          style: {
            border: `1.5px solid ${style.border}`,
            background: style.bg,
            borderRadius: "10px",
            padding: "9px 11px",
            width: 245,
            boxShadow: "0 6px 20px rgba(0, 0, 0, 0.45)",
          },
        };
      }),
    [graph.nodes]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      graph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: e.label === "CONFLICTS_IN",
        style: {
          stroke: e.label === "CONFLICTS_IN" ? "#f87171" : "#64748b",
          strokeWidth: e.label === "CONFLICTS_IN" ? 2 : 1.25,
        },
        labelStyle: { fontSize: 10, fill: "#94a3b8", fontFamily: "monospace" },
        labelBgStyle: { fill: "#0c0e14", fillOpacity: 0.85 },
      })),
    [graph.edges]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="slate">Documents</Badge>
          <Badge variant="cyan">Evidence Facts</Badge>
          <Badge variant="red">Conflicts</Badge>
          <Badge variant="amber">Policy Checks</Badge>
          <Badge variant="violet">Decision</Badge>
        </div>
        <span className="font-mono text-[11px]">
          {graph.stats.node_count} nodes · {graph.stats.edge_count} edges · DAG:{" "}
          {graph.stats.is_dag ? "verified" : "cycle"}
        </span>
      </div>

      <div className="h-[460px] w-full rounded-xl border border-white/10 bg-[#080A10] overflow-hidden">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          fitView
          onNodeClick={(_ev, node) => {
            const match = graph.nodes.find((n) => n.id === node.id) || null;
            setSelectedNode(match);
          }}
        >
          <Background color="rgba(148,163,184,0.16)" gap={20} />
          <Controls />
          <MiniMap zoomable pannable nodeColor="#8b5cf6" maskColor="rgba(6,7,11,0.75)" />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="rounded-xl border border-white/10 bg-[#0F121B] p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono uppercase text-[10px] text-violet-300">{selectedNode.type}</span>
              <p className="text-sm font-semibold text-[#F4F4F0]">{selectedNode.data.label}</p>
            </div>
            <Badge variant={statusBadgeVariant(selectedNode.data.status)}>{selectedNode.data.status}</Badge>
          </div>
          <p className="mt-1 text-slate-400">{selectedNode.data.subtitle}</p>
          <p className="mt-2 font-mono text-[11px] text-slate-500">
            Source Record ID: {selectedNode.data.record_id}
          </p>
        </div>
      )}
    </div>
  );
}
