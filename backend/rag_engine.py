"""
RAG Engine – TF-IDF vectorizer + cosine similarity over the case dataset.

Handles:
  1. Building an index over all dataset cases + a broader synonym/alias layer.
  2. Retrieving top-K relevant cases for any natural-language or SQL query.
  3. Intent classification with broad keyword matching.
  4. Rule-based anomaly detection.
"""

from __future__ import annotations

import re
from typing import List, Dict, Any, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from dataset import CASES


# ---------------------------------------------------------------------------
# Synonym expansion – maps common natural language phrases to domain terms
# so that arbitrary user questions overlap with the indexed documents.
# ---------------------------------------------------------------------------

SYNONYMS: Dict[str, str] = {
    # Performance / slowness
    "slow": "slow execution high latency performance query slow",
    "fast": "fast execution low latency performance",
    "taking too long": "slow execution high latency",
    "performance issue": "slow execution high latency performance query slow",
    "taking forever": "slow execution very high latency full table scan",
    "hanging": "slow execution timeout lock wait",
    "timeout": "slow execution timeout lock wait connection",
    "not responding": "slow execution timeout lock wait connection",
    "freezing": "slow execution timeout lock wait",
    # Optimization
    "speed up": "optimize index performance improve faster",
    "make faster": "optimize index performance improve faster",
    "optimize": "optimize index performance improve faster suggest",
    "improve": "optimize index performance improve faster",
    "fix": "optimize index fix suggest improve",
    "tuning": "optimize index performance tuning",
    # Table / scan
    "full scan": "full table scan no index sequential scan",
    "scanning all": "full table scan no index sequential scan",
    "reading all rows": "full table scan no index sequential scan large table",
    "entire table": "full table scan no index sequential scan large table",
    # Index
    "no index": "no index missing index full table scan slow",
    "missing index": "no index missing index full table scan slow",
    "add index": "create index optimize performance",
    "index": "index optimize performance full table scan",
    # JSON
    "json": "json json_extract json_table json_field filtering index",
    "json field": "json json_extract filtering no index",
    "json extract": "json json_extract filtering no index",
    # Join
    "join": "join complex join tables intermediate result",
    "joining tables": "join complex join tables intermediate result",
    "multiple tables": "join complex join tables intermediate result",
    # Anomaly / spike
    "spike": "latency spike anomaly sudden increase abnormal",
    "sudden": "sudden spike anomaly latency abnormal",
    "abnormal": "anomaly spike abnormal latency sudden",
    "unexpected": "anomaly spike abnormal latency sudden unexpected",
    "jumped": "latency spike anomaly sudden increase abnormal",
    "increased": "latency spike anomaly sudden increase",
    # Aggregation
    "count": "count aggregation group by sum",
    "sum": "sum aggregation group by count",
    "group by": "group by aggregation count sum",
    "aggregate": "aggregation count sum group by",
    "reporting": "aggregation reporting analytics group by",
    # Subquery
    "subquery": "subquery nested in clause correlated",
    "nested query": "subquery nested in clause correlated",
    "in clause": "subquery in_clause correlated nested",
    # Cache
    "cache": "cache in-memory high frequency config table",
    "caching": "cache in-memory high frequency config table",
    "repeated": "high frequency cache config table repeated",
    "too many calls": "high frequency cache config table",
    # Lock / update
    "lock": "lock lock_contention bulk update undo log",
    "locking": "lock lock_contention bulk update undo log",
    "update slow": "update bulk lock contention undo_log",
    "bulk": "bulk update lock contention undo_log batch",
    # Logging / audit
    "log": "audit log logging large table pagination",
    "audit": "audit log logging large table pagination",
    "logs": "audit log logging large table pagination",
    # General
    "database": "database query sql performance index optimize",
    "query": "query sql performance index optimize",
    "sql": "sql query performance index optimize",
    "table": "table sql query performance index",
    "help": "help query sql performance optimize",
    "wrong": "problem issue slow performance root cause",
    "issue": "problem issue slow performance root cause",
    "problem": "problem issue slow performance root cause",
    "bad": "problem issue slow performance root cause",
}


def _expand_query(query: str) -> str:
    """Append synonym expansions to the query to improve TF-IDF overlap."""
    q_lower = query.lower()
    expansions = []
    for phrase, expansion in SYNONYMS.items():
        if phrase in q_lower:
            expansions.append(expansion)
    if expansions:
        return query + " " + " ".join(expansions)
    return query


# ---------------------------------------------------------------------------
# Build rich text documents from each case for TF-IDF indexing
# ---------------------------------------------------------------------------

def _build_document(case: Dict[str, Any]) -> str:
    parts = [
        case["title"],
        case["query"],
        case["category"],
        case["problem"],
        case["root_cause"],
        case["suggestion"],
        case.get("system_design_insight", ""),
        " ".join(case.get("tags", [])),
        case.get("execution_time_label", ""),
        case.get("execution_time_label", ""),  # repeated for weight
    ]
    ctx = case.get("context", {})
    parts.append(ctx.get("notes", ""))
    # Add extra synonym-friendly aliases for each case
    aliases = {
        "full_table_scan":      "slow query full scan all rows no filter large table sequential",
        "json_filtering":       "json extract field filter no index slow function column",
        "complex_join":         "join multiple tables json_table intermediate large result",
        "high_frequency_query": "cache config lookup repeated calls too many requests fast",
        "nested_subquery":      "subquery in clause nested correlated slow",
        "aggregation_query":    "count sum group by aggregate analytics reporting",
        "logging_query":        "audit log large table no limit slow pagination",
        "knowledge_base_query": "knowledge base config semantic search rag vector",
        "update_query":         "update bulk lock contention undo log batch slow",
        "anomaly":              "spike sudden latency jump abnormal anomaly unexpected",
    }
    cat = case.get("category", "")
    if cat in aliases:
        parts.append(aliases[cat])
    return " ".join(str(p) for p in parts if p)


# ---------------------------------------------------------------------------
# Index
# ---------------------------------------------------------------------------

class RAGEngine:
    def __init__(self):
        self.cases = CASES
        self.documents = [_build_document(c) for c in CASES]
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            sublinear_tf=True,
            stop_words="english",
            max_features=8000,
            min_df=1,
        )
        self.tfidf_matrix = self.vectorizer.fit_transform(self.documents)

    # ------------------------------------------------------------------
    # Core retrieval
    # ------------------------------------------------------------------

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """
        Return the top-k most relevant cases.
        Applies synonym expansion before vectorisation.
        """
        expanded = _expand_query(query)
        q_vec = self.vectorizer.transform([expanded])
        scores = cosine_similarity(q_vec, self.tfidf_matrix).flatten()
        top_indices = np.argsort(scores)[::-1][:top_k]
        results = []
        for idx in top_indices:
            case = dict(self.cases[idx])
            case["_similarity_score"] = float(scores[idx])
            results.append(case)
        return results

    def retrieve_with_category_boost(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """
        Retrieve with keyword-based category boosting for high-confidence routing.
        When the query contains strong category signals, boost the matching case.
        """
        q_lower = query.lower()

        # Determine category boosts based on explicit keyword signals
        boosts: Dict[str, float] = {}
        if any(k in q_lower for k in ["select *", "full scan", "all rows", "entire table", "no filter", "no where"]):
            boosts["full_table_scan"] = 0.5
        if any(k in q_lower for k in ["json_extract", "json extract", "json field", "json_table"]):
            boosts["json_filtering"] = 0.5
            boosts["complex_join"] = 0.3
        if any(k in q_lower for k in ["join", "multiple table", "joining"]):
            boosts["complex_join"] = 0.4
        if any(k in q_lower for k in ["config_table", "config table", "key =", "cache", "50000", "50k"]):
            boosts["high_frequency_query"] = 0.5
        if any(k in q_lower for k in ["in (select", "subquery", "nested", "where policy_id in"]):
            boosts["nested_subquery"] = 0.5
        if any(k in q_lower for k in ["count", "sum", "group by", "aggregate", "report"]):
            boosts["aggregation_query"] = 0.4
        if any(k in q_lower for k in ["audit_log", "audit log", "log table", "logging"]):
            boosts["logging_query"] = 0.5
        if any(k in q_lower for k in ["update", "bulk update", "set status", "expiry"]):
            boosts["update_query"] = 0.5
        if any(k in q_lower for k in ["spike", "sudden", "jumped", "50 sec", "50s", "went from", "was 1", "was 2"]):
            boosts["anomaly"] = 0.5

        expanded = _expand_query(query)
        q_vec = self.vectorizer.transform([expanded])
        scores = cosine_similarity(q_vec, self.tfidf_matrix).flatten().copy()

        # Apply category boosts
        if boosts:
            for i, case in enumerate(self.cases):
                cat = case.get("category", "")
                if cat in boosts:
                    scores[i] = min(1.0, scores[i] + boosts[cat])

        top_indices = np.argsort(scores)[::-1][:top_k]
        results = []
        for idx in top_indices:
            case = dict(self.cases[idx])
            case["_similarity_score"] = float(scores[idx])
            results.append(case)
        return results

    # ------------------------------------------------------------------
    # Intent classification
    # ------------------------------------------------------------------

    @staticmethod
    def classify_intent(query: str) -> str:
        """
        Classify the user query intent. Covers broad natural-language patterns.
        """
        q = query.lower()

        # Anomaly signals take priority
        if any(kw in q for kw in [
            "anomal", "spike", "sudden", "jumped", "went from", "used to be",
            "was fast", "was working", "abnormal", "unusual", "unexpected increase",
            "all of a sudden", "out of nowhere",
        ]):
            return "is_anomaly"

        # System design
        if any(kw in q for kw in [
            "design", "scale", "production", "architect", "system", "production",
            "enterprise", "large scale", "improve system", "what would you change",
        ]):
            return "system_design"

        # Why slow / root cause
        if any(kw in q for kw in [
            "why", "reason", "cause", "what happened", "what is wrong",
            "what's wrong", "whats wrong", "issue", "problem", "wrong with",
            "taking too long", "taking forever", "hanging", "not responding",
            "slow", "sluggish", "performance", "latency", "timeout",
        ]):
            return "why_slow"

        # How to optimize
        if any(kw in q for kw in [
            "optimiz", "optimis", "improve", "fix", "speed up", "faster",
            "better", "help", "how", "what can", "what should", "suggestion",
            "recommend", "advise", "advice", "make it", "can i", "should i",
        ]):
            return "how_optimize"

        return "general"

    # ------------------------------------------------------------------
    # Anomaly detection
    # ------------------------------------------------------------------

    @staticmethod
    def detect_anomaly(execution_time_sec: float, baseline_sec: float | None = None) -> Dict[str, Any]:
        """Rule-based anomaly detector. Returns verdict, severity, spike_factor."""
        if baseline_sec and baseline_sec > 0:
            factor = execution_time_sec / baseline_sec
            if factor >= 10:
                severity = "critical"
            elif factor >= 5:
                severity = "high"
            elif factor >= 2:
                severity = "medium"
            else:
                severity = "none"
            is_anomaly = factor >= 2
            return {
                "is_anomaly": is_anomaly,
                "severity": severity,
                "spike_factor": round(factor, 1),
                "baseline_sec": baseline_sec,
                "observed_sec": execution_time_sec,
                "verdict": (
                    f"Execution time spiked {round(factor,1)}x above baseline — "
                    f"classified as {severity} anomaly."
                ) if is_anomaly else "No anomaly detected. Execution time within normal range.",
            }

        if execution_time_sec > 300:
            severity, is_anomaly = "critical", True
        elif execution_time_sec > 60:
            severity, is_anomaly = "high", True
        elif execution_time_sec > 15:
            severity, is_anomaly = "medium", True
        elif execution_time_sec > 5:
            severity, is_anomaly = "low", True
        else:
            severity, is_anomaly = "none", False

        return {
            "is_anomaly": is_anomaly,
            "severity": severity,
            "spike_factor": None,
            "baseline_sec": None,
            "observed_sec": execution_time_sec,
            "verdict": (
                f"Execution time of {execution_time_sec}s is classified as {severity} severity."
                if is_anomaly
                else f"Execution time of {execution_time_sec}s is within acceptable range."
            ),
        }


# Singleton
rag_engine = RAGEngine()
