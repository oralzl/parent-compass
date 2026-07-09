#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Read-only integrity check for child-development-tech-tree.db.

This intentionally discovers the live schema instead of assuming names like
`dimension` or `evidence_sources`.
"""

from __future__ import annotations

import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "child-development-tech-tree.db"
SNAPSHOT = ROOT / "docs" / "child-development-tech-tree-db-snapshot.json"
REQUIRED_TABLES = {"nodes", "edges", "sources", "node_sources", "growth_batches", "meta"}


def fail(message: str) -> None:
    print(f"FAIL: {message}")
    sys.exit(1)


def main() -> None:
    if not DB.exists():
        fail(f"DB missing: {DB}")

    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    tables = {r["name"] for r in cur.execute("select name from sqlite_master where type='table'")}
    missing_tables = REQUIRED_TABLES - tables
    if missing_tables:
        fail(f"missing tables: {sorted(missing_tables)}")

    node_cols = {r["name"] for r in cur.execute("pragma table_info(nodes)")}
    edge_cols = {r["name"] for r in cur.execute("pragma table_info(edges)")}
    for col in ["id", "domain", "cluster", "status", "batch_id"]:
        if col not in node_cols:
            fail(f"nodes.{col} missing; live columns={sorted(node_cols)}")
    for col in ["from_node_id", "to_node_id", "status", "edge_type"]:
        if col not in edge_cols:
            fail(f"edges.{col} missing; live columns={sorted(edge_cols)}")

    counts = {
        "nodes_total": cur.execute("select count(*) from nodes").fetchone()[0],
        "edges_total": cur.execute("select count(*) from edges").fetchone()[0],
        "active_nodes": cur.execute("select count(*) from nodes where status='active'").fetchone()[0],
        "active_edges": cur.execute("select count(*) from edges where status='active'").fetchone()[0],
        "sources": cur.execute("select count(*) from sources").fetchone()[0],
        "batches": cur.execute("select count(*) from growth_batches").fetchone()[0],
    }

    integrity = {
        "active_edges_from_missing_or_inactive": cur.execute(
            """
            select count(*)
            from edges e
            left join nodes n on n.id=e.from_node_id and n.status='active'
            where e.status='active' and n.id is null
            """
        ).fetchone()[0],
        "active_edges_to_missing_or_inactive": cur.execute(
            """
            select count(*)
            from edges e
            left join nodes n on n.id=e.to_node_id and n.status='active'
            where e.status='active' and n.id is null
            """
        ).fetchone()[0],
        "active_nodes_without_sources": cur.execute(
            """
            select count(*)
            from nodes n
            left join node_sources ns on ns.node_id=n.id
            where n.status='active' and ns.node_id is null
            """
        ).fetchone()[0],
        "node_sources_missing_node": cur.execute(
            "select count(*) from node_sources ns left join nodes n on n.id=ns.node_id where n.id is null"
        ).fetchone()[0],
        "node_sources_missing_source": cur.execute(
            "select count(*) from node_sources ns left join sources s on s.id=ns.source_id where s.id is null"
        ).fetchone()[0],
    }

    bad = {k: v for k, v in integrity.items() if v != 0}
    if bad:
        fail(f"integrity failures: {bad}")

    domains = [
        dict(r)
        for r in cur.execute(
            "select domain, count(*) as active_nodes from nodes where status='active' group by domain order by active_nodes desc, domain"
        )
    ]
    latest_batches = [
        dict(r)
        for r in cur.execute(
            "select id, title, artifact_md, created_at from growth_batches order by created_at desc limit 5"
        )
    ]
    con.close()

    snapshot_available = SNAPSHOT.exists()
    if snapshot_available:
        snapshot = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
        snapshot_counts = snapshot.get("counts") or {}
        snapshot_node_status = Counter(n.get("status") for n in snapshot.get("nodes", []) if isinstance(n, dict))
        snapshot_edge_status = Counter(e.get("status") for e in snapshot.get("edges", []) if isinstance(e, dict))

        snapshot_expected = {
            "active_nodes": snapshot_counts.get("active_nodes", snapshot_node_status.get("active")),
            "active_edges": snapshot_counts.get("active_edges", snapshot_edge_status.get("active")),
            "sources": snapshot_counts.get("sources"),
            "batches": snapshot_counts.get("batches"),
        }
        for key, value in snapshot_expected.items():
            if value is not None and counts.get(key) != value:
                fail(f"snapshot count mismatch for {key}: db={counts.get(key)} snapshot={value}")

    print("PASS tech-tree DB integrity")
    print(json.dumps({
        "db": str(DB),
        "snapshot": str(SNAPSHOT) if snapshot_available else None,
        "counts": counts,
        "integrity": integrity,
        "domains": domains,
        "latest_batches": latest_batches,
        "note": "Use nodes.domain for PBL dimension. Optional snapshot counts are checked when docs/child-development-tech-tree-db-snapshot.json exists.",
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
