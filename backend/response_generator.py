
"""
Response generator.

Takes retrieved RAG context + user query + intent and produces a
structured, human-readable analysis response.
"""

from __future__ import annotations

from typing import Any, Dict, List


# ---------------------------------------------------------------------------
# Confidence scoring
# ---------------------------------------------------------------------------

def _compute_confidence(similarity_score: float) -> str:
    if similarity_score >= 0.35:
        return "very high"
    elif similarity_score >= 0.20:
        return "high"
    elif similarity_score >= 0.10:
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

    if not retrieved_cases:
        return {
            "problem": "No matching cases found",
            "root_cause": "The query did not match any known patterns in the knowledge base.",
            "suggestion": "Please rephrase your query or provide more context such as the SQL query, table name, or execution time.",
            "confidence": "low",
            "related_cases": [],
            "system_design_insight": None,
            "anomaly": None,
            "intent": intent,
        }

    best = retrieved_cases[0]
    confidence = _compute_confidence(best.get("_similarity_score", 0))

    # Build a synthesised response that blends the best-matched case
    # with additional insight from the runner-up cases.
    problem = best["problem"]
    root_cause = best["root_cause"]
    suggestion = best["suggestion"]
    system_design_insight = best.get("system_design_insight", "")

    # For 'why_slow' intent: emphasise root cause
    if intent == "why_slow":
        narrative = (
            f"Based on the query pattern and execution characteristics, "
            f"the most likely reason for slow performance is: {root_cause}"
        )
    # For 'how_optimize': emphasise suggestion
    elif intent == "how_optimize":
        narrative = (
            f"To optimise this query, the recommended approach is: {suggestion}"
        )
    # For anomaly: emphasise anomaly verdict
    elif intent == "is_anomaly":
        if anomaly_result and anomaly_result.get("is_anomaly"):
            narrative = (
                f"Yes, this appears to be an anomaly. {anomaly_result['verdict']} "
                f"Possible causes: {root_cause}"
            )
        else:
            narrative = (
                f"Based on the available context, this does not appear to be an anomaly. "
                f"The behaviour matches known patterns: {problem}"
            )
    # For system design
    elif intent == "system_design":
        narrative = (
            f"For production-scale system design, consider the following: "
            f"{system_design_insight} Additionally: {suggestion}"
        )
    else:
        narrative = (
            f"The query exhibits the pattern: {problem}. "
            f"Root cause: {root_cause}. "
            f"Recommended action: {suggestion}"
        )

    # Supplementary insights from runner-up cases
    additional_insights = []
    for case in retrieved_cases[1:]:
        score = case.get("_similarity_score", 0)
        if score > 0.05:
            additional_insights.append({
                "case_id": case["id"],
                "title": case["title"],
                "similarity": round(score, 3),
                "key_insight": case["suggestion"].split(".")[0] + ".",
            })

    related_cases = []
    for case in retrieved_cases:
        related_cases.append({
            "id": case["id"],
            "title": case["title"],
            "category": case["category"],
            "execution_time_label": case.get("execution_time_label", ""),
            "similarity_score": round(case.get("_similarity_score", 0), 3),
            "tags": case.get("tags", []),
        })

    return {
        "problem": problem,
        "root_cause": root_cause,
        "suggestion": suggestion,
        "confidence": confidence,
        "narrative": narrative,
        "system_design_insight": system_design_insight,
        "additional_insights": additional_insights,
        "related_cases": related_cases,
        "anomaly": anomaly_result,
        "intent": intent,
        "matched_case_id": best["id"],
        "matched_case_title": best["title"],
    }
