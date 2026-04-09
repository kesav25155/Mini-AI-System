
"""
RAG Engine – TF-IDF vectorizer + cosine similarity over the case dataset.

This module handles:
  1. Building an index over all dataset cases.
  2. Retrieving top-K relevant cases for an arbitrary natural-language query.
  3. Detecting anomaly queries vs optimisation queries.
"""

from __future__ import annotations

import re
from typing import List, Dict, Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from dataset import CASES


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
    ]
    ctx = case.get("context", {})
    parts.append(ctx.get("notes", ""))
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
            max_features=5000,
        )
        self.tfidf_matrix = self.vectorizer.fit_transform(self.documents)

    # ------------------------------------------------------------------
    # Core retrieval
    # ------------------------------------------------------------------

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Return the top-k most relevant cases for the given query."""
        q_vec = self.vectorizer.transform([query])
        scores = cosine_similarity(q_vec, self.tfidf_matrix).flatten()
        top_indices = np.argsort(scores)[::-1][:top_k]
        results = []
        for idx in top_indices:
            case = dict(self.cases[idx])
            case["_similarity_score"] = float(scores[idx])
            results.append(case)
        return results

    # ------------------------------------------------------------------
    # Query intent classification
    # ------------------------------------------------------------------

    @staticmethod
    def classify_intent(query: str) -> str:
        """
        Classify the user query into one of:
          - 'why_slow'       : asking why a query / system is slow
          - 'how_optimize'   : asking how to optimise a query
          - 'is_anomaly'     : asking whether something is anomalous
          - 'system_design'  : asking about system-level changes
          - 'general'        : catch-all
        """
        q = query.lower()
        if any(kw in q for kw in ["why", "reason", "cause", "what happened", "spike"]):
            return "why_slow"
        if any(kw in q for kw in ["optimiz", "improve", "fix", "speed", "faster", "better"]):
            return "how_optimize"
        if any(kw in q for kw in ["anomal", "unusual", "spike", "abnormal", "suddenly"]):
            return "is_anomaly"
        if any(kw in q for kw in ["design", "scale", "production", "architect", "system"]):
            return "system_design"
        return "general"

    # ------------------------------------------------------------------
    # Anomaly detection
    # ------------------------------------------------------------------

    @staticmethod
    def detect_anomaly(execution_time_sec: float, baseline_sec: float | None = None) -> Dict[str, Any]:
        """
        Simple rule-based anomaly detector.
        Returns verdict, severity, and spike_factor.
        """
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
                    f"Execution time spiked {round(factor,1)}× above baseline — "
                    f"classified as {severity} anomaly."
                ) if is_anomaly else "No anomaly detected. Execution time within normal range.",
            }

        # No baseline provided – use absolute thresholds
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
