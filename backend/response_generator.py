"""
Response generator.

Produces structured, human-readable analysis from RAG-retrieved context.
Handles both high-confidence matches and low-similarity / general questions.
"""

from __future__ import annotations

from typing import Any, Dict, List

# ---------------------------------------------------------------------------
# General knowledge – used when no specific case matches well
# ---------------------------------------------------------------------------

GENERAL_ADVICE = {
    "why_slow": (
        "SQL queries become slow for several common reasons: "
        "(1) Full table scans — no WHERE clause or missing index forces reading every row. "
        "(2) Unindexed columns in WHERE, JOIN ON, or ORDER BY clauses. "
        "(3) Functions applied to indexed columns (e.g., JSON_EXTRACT, YEAR()) preventing index use. "
        "(4) Large intermediate result sets from JOIN operations. "
        "(5) Lock contention from concurrent writes or bulk updates. "
        "To diagnose, run EXPLAIN (or EXPLAIN ANALYZE) on your query and look for 'ALL' type scans, "
        "high 'rows examined', and missing index usage."
    ),
    "how_optimize": (
        "Key optimisation strategies for SQL queries: "
        "(1) Add targeted indexes on columns used in WHERE, JOIN ON, and ORDER BY. "
        "(2) Rewrite SELECT * to fetch only needed columns. "
        "(3) Replace subqueries in IN() with explicit JOINs. "
        "(4) Add LIMIT to prevent unbounded result sets. "
        "(5) Use covering indexes that include all queried columns. "
        "(6) Cache frequently-read, rarely-changed data (config tables, lookups) in Redis or memory. "
        "(7) Partition large tables by date or region to reduce scan scope. "
        "Always run EXPLAIN before and after to verify the optimizer uses your new index."
    ),
    "is_anomaly": (
        "A latency spike is typically caused by: "
        "(1) Lock contention — a concurrent bulk operation holds row locks. "
        "(2) Stale table statistics — the optimizer picks a bad execution plan after large data changes. "
        "(3) Buffer pool eviction — a batch job pushed hot data out of memory, causing disk I/O. "
        "(4) Connection pool exhaustion — too many concurrent queries waiting for a connection. "
        "Immediate steps: run SHOW PROCESSLIST (MySQL) or pg_stat_activity (Postgres) to find blocking queries, "
        "run ANALYZE TABLE to refresh statistics, and check for any concurrent batch jobs."
    ),
    "system_design": (
        "For a production-scale PAS (Policy Administration System): "
        "(1) Partition large tables (policy_data, audit_log) by date or region. "
        "(2) Use read replicas for reporting and analytics queries. "
        "(3) Implement Redis caching for configuration and lookup tables. "
        "(4) Add a vector search layer (pgvector, Pinecone) for semantic knowledge-base queries. "
        "(5) Stream slow-query logs to a monitoring system (Prometheus + Grafana) with P99 latency alerts. "
        "(6) Use connection pooling (PgBouncer, ProxySQL) to handle traffic spikes. "
        "(7) Apply the CQRS pattern — separate read and write models for high-throughput paths."
    ),
    "general": (
        "Here are the most common SQL performance patterns and their fixes: "
        "Full table scan (SELECT * with no WHERE) → add indexed predicates. "
        "JSON field filtering (JSON_EXTRACT in WHERE) → create a generated/computed column and index it. "
        "High-frequency config lookups → cache with Redis or in-memory LRU. "
        "Bulk updates → batch in chunks of 1000 rows with short sleeps between batches. "
        "Latency spikes → check for lock contention and stale optimizer statistics. "
        "Tell me more about your specific query or problem for a detailed answer."
    ),
}

# ---------------------------------------------------------------------------
# Confidence scoring
# ---------------------------------------------------------------------------

def _compute_confidence(similarity_score: float) -> str:
    if similarity_score >= 0.30:
        return "very high"
    elif similarity_score >= 0.15:
        return "high"
    elif similarity_score >= 0.07:
        return "medium"
    else:
        return "low"


# ---------------------------------------------------------------------------
# Main generator
# ---------------------------------------------------------------------------

def generate_analysis(
    user_query: str,
    intent: str,
    retrieved_cases: List[Dict[str, Any]],
    anomaly_result: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Generate a structured analysis response."""

    pipeline_cases = _build_pipeline_cases(retrieved_cases) if retrieved_cases else []

    if not retrieved_cases:
        return _general_response(user_query, intent, anomaly_result)

    best = retrieved_cases[0]
    score = best.get("_similarity_score", 0)
    confidence = _compute_confidence(score)

    # ---------------------------------------------------------------
    # Low confidence: blend general knowledge with the best case hint
    # ---------------------------------------------------------------
    if score < 0.07:
        general_text = GENERAL_ADVICE.get(intent, GENERAL_ADVICE["general"])
        narrative = general_text
        if score > 0.02:
            narrative += (
                f" The closest matching pattern in the knowledge base is: "
                f"'{best['title']}' — {best['problem']}"
            )
        return {
            "problem":               "General SQL performance question",
            "root_cause":            GENERAL_ADVICE.get(intent, GENERAL_ADVICE["general"]),
            "suggestion":            best["suggestion"] if score > 0.02 else GENERAL_ADVICE["how_optimize"],
            "confidence":            "low",
            "narrative":             narrative,
            "system_design_insight": best.get("system_design_insight", ""),
            "additional_insights":   _additional_insights(retrieved_cases),
            "related_cases":         _related_cases(retrieved_cases),
            "pipeline_cases":        pipeline_cases,
            "anomaly":               anomaly_result,
            "intent":                intent,
            "matched_case_id":       best["id"],
            "matched_case_title":    best["title"],
        }

    # ---------------------------------------------------------------
    # Medium / high confidence: use the matched case directly
    # ---------------------------------------------------------------
    problem              = best["problem"]
    root_cause           = best["root_cause"]
    suggestion           = best["suggestion"]
    system_design_insight = best.get("system_design_insight", "")

    if intent == "why_slow":
        narrative = (
            f"The most likely reason for slow performance is: {root_cause}"
        )
    elif intent == "how_optimize":
        narrative = (
            f"To optimise this query: {suggestion}"
        )
    elif intent == "is_anomaly":
        if anomaly_result and anomaly_result.get("is_anomaly"):
            narrative = (
                f"Yes, this appears to be an anomaly. {anomaly_result['verdict']} "
                f"Possible causes: {root_cause}"
            )
        else:
            narrative = (
                f"This does not appear to be anomalous. "
                f"The behaviour matches the known pattern: {problem}"
            )
    elif intent == "system_design":
        narrative = (
            f"For production-scale design: {system_design_insight} "
            f"Additionally: {suggestion}"
        )
    else:
        narrative = (
            f"Pattern identified: {problem}. "
            f"Root cause: {root_cause}. "
            f"Recommended action: {suggestion}"
        )

    return {
        "problem":               problem,
        "root_cause":            root_cause,
        "suggestion":            suggestion,
        "confidence":            confidence,
        "narrative":             narrative,
        "system_design_insight": system_design_insight,
        "additional_insights":   _additional_insights(retrieved_cases),
        "related_cases":         _related_cases(retrieved_cases),
        "pipeline_cases":        pipeline_cases,
        "anomaly":               anomaly_result,
        "intent":                intent,
        "matched_case_id":       best["id"],
        "matched_case_title":    best["title"],
    }


def _general_response(
    user_query: str,
    intent: str,
    anomaly_result: Dict[str, Any] | None,
) -> Dict[str, Any]:
    general_text = GENERAL_ADVICE.get(intent, GENERAL_ADVICE["general"])
    return {
        "problem":               "No specific pattern matched",
        "root_cause":            general_text,
        "suggestion":            GENERAL_ADVICE["how_optimize"],
        "confidence":            "low",
        "narrative":             general_text,
        "system_design_insight": GENERAL_ADVICE["system_design"],
        "additional_insights":   [],
        "related_cases":         [],
        "pipeline_cases":        [],
        "anomaly":               anomaly_result,
        "intent":                intent,
        "matched_case_id":       None,
        "matched_case_title":    "General Knowledge Base",
    }


def _additional_insights(retrieved_cases: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    insights = []
    for case in retrieved_cases[1:]:
        score = case.get("_similarity_score", 0)
        if score > 0.04:
            insights.append({
                "case_id":    case["id"],
                "title":      case["title"],
                "similarity": round(score, 3),
                "key_insight": case["suggestion"].split(".")[0] + ".",
            })
    return insights


def _related_cases(retrieved_cases: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        {
            "id":                    c["id"],
            "title":                 c["title"],
            "category":              c["category"],
            "execution_time_label":  c.get("execution_time_label", ""),
            "similarity_score":      round(c.get("_similarity_score", 0), 3),
            "tags":                  c.get("tags", []),
        }
        for c in retrieved_cases
    ]


# ---------------------------------------------------------------------------
# Per-case "why retrieved" explanation
# ---------------------------------------------------------------------------

_WHY_RETRIEVED: Dict[str, str] = {
    "full_table_scan":       "Matched because the query performs an unfiltered scan over a large table, a hallmark of the full-table-scan pattern.",
    "json_filtering":        "Matched because JSON_EXTRACT (or equivalent) is used in a WHERE clause without a generated/computed column index.",
    "complex_join":          "Matched because the query joins multiple large tables, producing a large intermediate result set.",
    "high_frequency_query":  "Matched because the query repeatedly reads a small lookup/config table that is a strong candidate for in-memory caching.",
    "nested_subquery":       "Matched because a correlated or IN-clause subquery forces per-row re-evaluation of a large table.",
    "aggregation_query":     "Matched because aggregate functions (COUNT, SUM, GROUP BY) are applied to an un-partitioned or un-indexed table.",
    "logging_query":         "Matched because the query reads from a large audit/log table without LIMIT or partition pruning.",
    "knowledge_base_query":  "Matched because the query pattern resembles a semantic or full-text search over a knowledge store.",
    "update_query":          "Matched because the query performs a bulk UPDATE that can cause row-level lock contention and undo-log growth.",
    "anomaly":               "Matched because the execution-time behaviour shows a sudden spike indicative of a transient anomaly (lock wait, cache eviction, or bad plan).",
}


def _explain_why_retrieved(case: Dict[str, Any], rank: int, score: float) -> str:
    """Generate a human-readable sentence explaining why this case was retrieved."""
    base = _WHY_RETRIEVED.get(case.get("category", ""), "Selected as a relevant reference case from the knowledge base.")
    conf = _compute_confidence(score)
    if rank == 0:
        return f"Primary match ({conf} confidence, score {score:.3f}). {base}"
    elif rank == 1:
        return f"Secondary match (score {score:.3f}). {base}"
    else:
        return f"Supporting reference (score {score:.3f}). {base}"


def _build_pipeline_cases(retrieved_cases: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Return a rich per-case explanation list for the full pipeline view.
    Always returns data for every retrieved case, not just the top-1.
    """
    explained = []
    for rank, case in enumerate(retrieved_cases):
        score = case.get("_similarity_score", 0)
        explained.append({
            "rank":                  rank + 1,
            "id":                    case["id"],
            "title":                 case["title"],
            "category":              case["category"],
            "similarity_score":      round(score, 4),
            "confidence":            _compute_confidence(score),
            "why_retrieved":         _explain_why_retrieved(case, rank, score),
            "query_preview":         case.get("query", "")[:200],
            "problem":               case["problem"],
            "root_cause":            case["root_cause"],
            "suggestion":            case["suggestion"],
            "system_design_insight": case.get("system_design_insight", ""),
            "tags":                  case.get("tags", []),
            "execution_time_label":  case.get("execution_time_label", ""),
            "execution_time_sec":    case.get("execution_time_sec"),
            "frequency":             case.get("frequency", ""),
            "is_anomaly":            case.get("is_anomaly", False),
        })
    return explained
