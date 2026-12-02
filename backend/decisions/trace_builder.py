"""Machine-readable decision trace builder and NetworkX evidence graph generator."""

from typing import Any

import networkx as nx

from backend.audit.integrity import canonical_hash
from backend.database.base import utcnow
from backend.models.case import Case, Document
from backend.models.decision import DecisionRun, PolicyVersion
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement


def build_decision_trace_payload(
    *,
    case: Case,
    decision_run: DecisionRun,
    policy_version: PolicyVersion,
    documents: list[Document],
    evidence_items: list[EvidenceItem],
    conflicts: list[Conflict],
    missing_requirements: list[MissingRequirement],
    validation_report: dict[str, Any],
) -> tuple[dict[str, Any], str]:
    """Build a canonical, machine-readable decision trace and its SHA-256 hash."""
    payload: dict[str, Any] = {
        "schema_version": "1.0.0",
        "generated_at": utcnow().isoformat(),
        "disclaimer": (
            "Engineering demonstration decision trace. Not a production credit-scoring decision "
            "or regulatory compliance certification."
        ),
        "decision": {
            "decision_id": str(decision_run.id),
            "case_id": str(case.id),
            "case_reference": case.reference_code,
            "decision_state": decision_run.decision_state,
            "reason_codes": decision_run.reason_codes,
            "summary": decision_run.summary,
            "human_review_status": decision_run.human_review_status,
            "is_demo": decision_run.is_demo,
        },
        "policy": {
            "policy_version_id": str(policy_version.id),
            "policy_key": policy_version.policy_key,
            "name": policy_version.name,
            "version_number": policy_version.version_number,
            "content_hash": policy_version.content_hash,
            "published_at": policy_version.published_at.isoformat() if policy_version.published_at else None,
        },
        "documents": [
            {
                "document_id": str(d.id),
                "filename": d.original_filename,
                "document_type": d.document_type,
                "mime_type": d.mime_type,
                "sha256_hash": d.sha256_hash,
                "page_count": d.page_count,
                "extraction_status": d.extraction_status,
            }
            for d in documents
        ],
        "evidence": [
            {
                "evidence_id": str(e.id),
                "document_id": str(e.document_id) if e.document_id else None,
                "field_name": e.field_name,
                "category": e.category,
                "evidence_class": e.evidence_class,
                "value_raw": e.value_raw,
                "value_numeric": str(e.value_numeric) if e.value_numeric is not None else None,
                "currency": e.currency,
                "source_page": e.source_page,
                "supporting_snippet": e.supporting_snippet,
                "extraction_confidence": e.extraction_confidence,
                "extraction_method": e.extraction_method,
                "ambiguity_status": e.ambiguity_status,
                "is_manual": e.is_manual,
                "verification_status": e.verification_status,
                "provenance_hash": e.provenance.integrity_hash if e.provenance else None,
            }
            for e in evidence_items
        ],
        "validation": validation_report,
        "conflicts": [
            {
                "conflict_id": str(c.id),
                "conflict_type": c.conflict_type,
                "field_name": c.field_name,
                "severity": c.severity,
                "status": c.status,
                "description": c.description,
                "evidence_ids": [str(link.evidence_id) for link in c.evidence_links],
                "tolerance_applied": c.tolerance_applied,
            }
            for c in conflicts
        ],
        "missing_requirements": [
            {
                "missing_requirement_id": str(m.id),
                "requirement_key": m.requirement_key,
                "category": m.category,
                "reason_code": m.reason_code,
                "severity": m.severity,
                "status": m.status,
                "description": m.description,
            }
            for m in missing_requirements
        ],
        "policy_checks": decision_run.policy_checks_json,
        "uncertainty": decision_run.uncertainty_json,
    }
    trace_hash = canonical_hash(payload)
    return payload, trace_hash


def build_evidence_graph(
    *,
    documents: list[Document],
    evidence_items: list[EvidenceItem],
    conflicts: list[Conflict],
    latest_decision: DecisionRun | None,
) -> dict[str, Any]:
    """Construct a directed evidence graph using NetworkX formatted for React Flow."""
    g = nx.DiGraph()

    # Layer 0: Documents
    for idx, doc in enumerate(documents):
        node_id = f"doc:{doc.id}"
        g.add_node(
            node_id,
            node_type="document",
            record_id=str(doc.id),
            label=doc.original_filename,
            subtitle=f"{doc.document_type} ({doc.mime_type})",
            status=doc.extraction_status,
            position={"x": 40, "y": idx * 140 + 40},
            metadata={"sha256": doc.sha256_hash[:16], "page_count": doc.page_count},
        )

    # Layer 1: Evidence facts
    for idx, ev in enumerate(evidence_items):
        node_id = f"ev:{ev.id}"
        val_display = f"{ev.currency + ' ' if ev.currency else ''}{ev.value_raw}"
        g.add_node(
            node_id,
            node_type="evidence",
            record_id=str(ev.id),
            label=f"{ev.field_name}: {val_display}",
            subtitle=f"{ev.evidence_class} · conf {int(ev.extraction_confidence * 100)}%"
            + (f" · p.{ev.source_page}" if ev.source_page else ""),
            status=ev.verification_status,
            position={"x": 360, "y": idx * 110 + 20},
            metadata={
                "field_name": ev.field_name,
                "ambiguity_status": ev.ambiguity_status,
                "is_manual": ev.is_manual,
                "source_page": ev.source_page,
            },
        )
        if ev.document_id:
            doc_node = f"doc:{ev.document_id}"
            if g.has_node(doc_node):
                g.add_edge(doc_node, node_id, relation="EXTRACTED_FROM")

    # Layer 2: Conflicts & Policy Checks
    layer2_y = 40
    for conflict in conflicts:
        c_node = f"conflict:{conflict.id}"
        g.add_node(
            c_node,
            node_type="conflict",
            record_id=str(conflict.id),
            label=f"Conflict: {conflict.field_name}",
            subtitle=f"{conflict.severity} · {conflict.status}",
            status=conflict.status,
            position={"x": 720, "y": layer2_y},
            metadata={"conflict_type": conflict.conflict_type, "description": conflict.description},
        )
        layer2_y += 140
        for link in conflict.evidence_links:
            ev_node = f"ev:{link.evidence_id}"
            if g.has_node(ev_node):
                g.add_edge(ev_node, c_node, relation="CONFLICTS_IN")

    # Policy checks & Decision
    if latest_decision is not None:
        decision_node = f"decision:{latest_decision.id}"
        g.add_node(
            decision_node,
            node_type="decision",
            record_id=str(latest_decision.id),
            label=latest_decision.decision_state,
            subtitle=f"Review: {latest_decision.human_review_status}",
            status=latest_decision.decision_state,
            position={"x": 1080, "y": max(120, layer2_y // 2)},
            metadata={"reason_codes": latest_decision.reason_codes},
        )

        for conflict in conflicts:
            c_node = f"conflict:{conflict.id}"
            if g.has_node(c_node):
                g.add_edge(c_node, decision_node, relation="INFLUENCES")

        for check in latest_decision.policy_checks_json:
            chk_id = f"check:{latest_decision.id}:{check['check_id']}"
            g.add_node(
                chk_id,
                node_type="policy_check",
                record_id=str(latest_decision.id),
                label=check["label"],
                subtitle=check["status"],
                status=check["status"],
                position={"x": 720, "y": layer2_y},
                metadata={"reason_code": check.get("reason_code"), "details": check.get("details")},
            )
            layer2_y += 120
            g.add_edge(chk_id, decision_node, relation="EVALUATED_BY")
            for ev_id in check.get("evidence_ids", [])[:4]:
                ev_node = f"ev:{ev_id}"
                if g.has_node(ev_node):
                    g.add_edge(ev_node, chk_id, relation="SUPPORTS")

    nodes = [
        {
            "id": nid,
            "type": attrs["node_type"],
            "position": attrs["position"],
            "data": {
                "record_id": attrs["record_id"],
                "label": attrs["label"],
                "subtitle": attrs["subtitle"],
                "status": attrs["status"],
                "metadata": attrs["metadata"],
            },
        }
        for nid, attrs in g.nodes(data=True)
    ]
    edges = [
        {
            "id": f"{u}->{v}",
            "source": u,
            "target": v,
            "label": attrs.get("relation", ""),
        }
        for u, v, attrs in g.edges(data=True)
    ]

    return {
        "nodes": nodes,
        "edges": edges,
        "stats": {
            "node_count": g.number_of_nodes(),
            "edge_count": g.number_of_edges(),
            "is_dag": nx.is_directed_acyclic_graph(g),
        },
    }
