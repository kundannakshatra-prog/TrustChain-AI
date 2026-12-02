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

const TYPE_STYLES: Record<string, { border: string; bg: string; tag: string }> = {
  document: { border: "#334155", bg: "#f8fafc", tag: "DOCUMENT" },
  evidence: { border: "#0f766e", bg: "#f0fdfa", tag: "EVIDENCE" },
  conflict: { border: "#dc2626", bg: "#fef2f2", tag: "CONFLICT" },
  policy_check: { border: "#d97706", bg: "#fffbeb", tag: "POLICY CHECK" },
  decision: { border: "#0b1220", bg: "#0f172a", tag: "DECISION" },
};

export function EvidenceGraphCanvas({ graph }: { graph: EvidenceGraphData }) {
  const [selectedNode, setSelectedNode] = useState<EvidenceGraphData["nodes"][number] | null>(null);

  const flowNodes: Node[] = useMemo(
    () =>
      graph.nodes.map((n) => {
        const style = TYPE_STYLES[n.type] || TYPE_STYLES.evidence;
        const isDecision = n.type === "decision";
        return {
          id: n.id,
          position: n.position,
          data: {
            label: (
              <div className="text-left">
                <div
                  className={`text-[10px] font-mono font-semibold tracking-wider ${
                    isDecision ? "text-teal-300" : "text-slate-500"
                  }`}
                >
                  {style.tag}
                </div>
                <div className={`mt-0.5 text-xs font-semibold ${isDecision ? "text-white" : "text-slate-900"}`}>
                  {n.data.label}
                </div>
                <div className={`mt-0.5 text-[11px] ${isDecision ? "text-slate-300" : "text-slate-600"}`}>
                  {n.data.subtitle}
                </div>
              </div>
            ),
          },
          style: {
            border: `1.5px solid ${style.border}`,
            background: style.bg,
            borderRadius: "10px",
            padding: "8px 10px",
            width: 240,
            boxShadow: "0 1px 3px rgba(15, 23, 42, 0.08)",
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
          stroke: e.label === "CONFLICTS_IN" ? "#dc2626" : "#64748b",
          strokeWidth: e.label === "CONFLICTS_IN" ? 2 : 1.25,
        },
        labelStyle: { fontSize: 10, fill: "#475569" },
      })),
    [graph.edges]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="slate">Documents</Badge>
          <Badge variant="teal">Evidence Facts</Badge>
          <Badge variant="red">Conflicts</Badge>
          <Badge variant="amber">Policy Checks</Badge>
          <Badge variant="navy">Decision</Badge>
        </div>
        <span className="font-mono text-[11px]">
          {graph.stats.node_count} nodes · {graph.stats.edge_count} edges · DAG:{" "}
          {graph.stats.is_dag ? "verified" : "cycle"}
        </span>
      </div>

      <div className="h-[460px] w-full rounded-xl border border-slate-200 bg-white overflow-hidden">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          fitView
          onNodeClick={(_ev, node) => {
            const match = graph.nodes.find((n) => n.id === node.id) || null;
            setSelectedNode(match);
          }}
        >
          <Background color="#e2e8f0" gap={20} />
          <Controls />
          <MiniMap zoomable pannable />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono uppercase text-[10px] text-slate-500">{selectedNode.type}</span>
              <p className="text-sm font-semibold text-slate-900">{selectedNode.data.label}</p>
            </div>
            <Badge variant={statusBadgeVariant(selectedNode.data.status)}>{selectedNode.data.status}</Badge>
          </div>
          <p className="mt-1 text-slate-600">{selectedNode.data.subtitle}</p>
          <p className="mt-2 font-mono text-[11px] text-slate-500">
            Source Record ID: {selectedNode.data.record_id}
          </p>
        </div>
      )}
    </div>
  );
}
