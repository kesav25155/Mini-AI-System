
"""
Solartis AI Query Analyser – FastAPI Backend

Endpoints
---------
GET  /health                   – health check
GET  /api/cases                – list all dataset cases
GET  /analyze/query            – analyse a SQL query (RAG + AI)
POST /detect/anomaly           – detect if a given execution metric is anomalous
GET  /suggest/optimization     – optimisation suggestions for a query pattern
POST /api/chat                 – natural-language chat interface
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query as QP
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from rag_engine import rag_engine
from response_generator import generate_analysis
from dataset import CASES

app = FastAPI(
    title="Solartis AI Query Analyser",
    description="RAG-powered SQL performance analysis and anomaly detection for insurance PAS platforms.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class AnomalyRequest(BaseModel):
    query: str = Field(..., description="The SQL query string")
    execution_time_sec: float = Field(..., description="Observed execution time in seconds")
    baseline_sec: Optional[float] = Field(None, description="Expected/baseline execution time in seconds")
    context: Optional[Dict[str, Any]] = Field(None, description="Additional context")


class ChatRequest(BaseModel):
    message: str = Field(..., description="Natural language message from the user")
    history: Optional[List[Dict[str, str]]] = Field(default_factory=list)


class OptimizationRequest(BaseModel):
    query_pattern: str = Field(..., description="Query pattern or SQL fragment")
    execution_time_sec: Optional[float] = Field(None)
    context: Optional[Dict[str, Any]] = Field(None)


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return {"status": "ok", "cases_indexed": len(CASES), "timestamp": time.time()}


# ---------------------------------------------------------------------------
# GET /api/cases – dataset explorer
# ---------------------------------------------------------------------------

@app.get("/api/cases")
def list_cases(category: Optional[str] = None, anomaly_only: bool = False):
    """Return all dataset cases, optionally filtered."""
    results = CASES
    if category:
        results = [c for c in results if c["category"] == category]
    if anomaly_only:
        results = [c for c in results if c.get("is_anomaly", False)]
    return {
        "total": len(results),
        "cases": [
            {
                "id": c["id"],
                "title": c["title"],
                "category": c["category"],
                "execution_time_label": c.get("execution_time_label"),
                "frequency": c.get("frequency"),
                "tags": c.get("tags", []),
                "is_anomaly": c.get("is_anomaly", False),
                "query_preview": c["query"][:120],
            }
            for c in results
        ],
    }


# ---------------------------------------------------------------------------
# GET /analyze/query – RAG analysis
# ---------------------------------------------------------------------------

@app.get("/analyze/query")
def analyze_query(
    q: str = QP(..., description="Natural language query or SQL fragment to analyse"),
    top_k: int = QP(3, ge=1, le=5, description="Number of cases to retrieve"),
    execution_time_sec: Optional[float] = QP(None, description="Observed execution time"),
):
    """
    Analyse a SQL query or natural language question using RAG.
    Retrieves the most relevant cases and generates a structured response.
    """
    if not q.strip():
        raise HTTPException(status_code=400, detail="Query parameter 'q' must not be empty.")

    t0 = time.perf_counter()

    intent = rag_engine.classify_intent(q)
    retrieved = rag_engine.retrieve(q, top_k=top_k)

    anomaly_result = None
    if execution_time_sec is not None:
        # Check if the best case has a baseline for comparison
        best_case = retrieved[0] if retrieved else None
        baseline = None
        if best_case and best_case.get("baseline_latency_sec"):
            baseline = best_case["baseline_latency_sec"]
        anomaly_result = rag_engine.detect_anomaly(execution_time_sec, baseline)

    analysis = generate_analysis(q, intent, retrieved, anomaly_result)

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "query": q,
        "intent": intent,
        "analysis": analysis,
        "meta": {
            "retrieved_cases": len(retrieved),
            "rag_latency_ms": latency_ms,
        },
    }


# ---------------------------------------------------------------------------
# POST /detect/anomaly
# ---------------------------------------------------------------------------

@app.post("/detect/anomaly")
def detect_anomaly(req: AnomalyRequest):
    """
    Detect whether a given query's execution time is anomalous.
    Uses rule-based thresholds and optional baseline comparison.
    Retrieves context from the RAG database.
    """
    t0 = time.perf_counter()

    anomaly_result = rag_engine.detect_anomaly(req.execution_time_sec, req.baseline_sec)

    # Retrieve similar anomaly cases for context
    intent = rag_engine.classify_intent(req.query + " anomaly spike latency")
    retrieved = rag_engine.retrieve(req.query + " anomaly spike latency", top_k=3)
    analysis = generate_analysis(req.query, intent, retrieved, anomaly_result)

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "query": req.query,
        "execution_time_sec": req.execution_time_sec,
        "baseline_sec": req.baseline_sec,
        "anomaly_detection": anomaly_result,
        "analysis": analysis,
        "meta": {"rag_latency_ms": latency_ms},
    }


# ---------------------------------------------------------------------------
# GET /suggest/optimization
# ---------------------------------------------------------------------------

@app.get("/suggest/optimization")
def suggest_optimization(
    q: str = QP(..., description="SQL query or pattern to optimise"),
    execution_time_sec: Optional[float] = QP(None),
):
    """
    Provide optimisation suggestions for a query using RAG-retrieved context.
    Focuses specifically on improvement recommendations.
    """
    t0 = time.perf_counter()

    optimise_query = q + " optimise improve index performance"
    retrieved = rag_engine.retrieve(optimise_query, top_k=3)
    analysis = generate_analysis(optimise_query, "how_optimize", retrieved)

    optimisation_steps = []
    if retrieved:
        best = retrieved[0]
        for i, step in enumerate(best["suggestion"].split(". "), 1):
            step = step.strip()
            if step:
                optimisation_steps.append({"step": i, "action": step + ("." if not step.endswith(".") else "")})

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "query": q,
        "execution_time_sec": execution_time_sec,
        "optimisation_steps": optimisation_steps,
        "analysis": analysis,
        "meta": {"rag_latency_ms": latency_ms},
    }


# ---------------------------------------------------------------------------
# POST /api/chat – conversational interface
# ---------------------------------------------------------------------------

@app.post("/api/chat")
def chat(req: ChatRequest):
    """
    Natural-language chat interface.
    Interprets the message, classifies intent, retrieves context, generates response.
    """
    t0 = time.perf_counter()
    msg = req.message.strip()

    if not msg:
        raise HTTPException(status_code=400, detail="Message must not be empty.")

    intent = rag_engine.classify_intent(msg)
    retrieved = rag_engine.retrieve(msg, top_k=3)

    # Simple anomaly check if numbers mentioned
    import re
    numbers = re.findall(r"\b(\d+(?:\.\d+)?)\s*(?:sec|s|second)", msg, re.IGNORECASE)
    anomaly_result = None
    if numbers:
        observed = float(numbers[-1])
        baseline_match = re.findall(r"from\s+(\d+(?:\.\d+)?)", msg)
        baseline = float(baseline_match[0]) if baseline_match else None
        anomaly_result = rag_engine.detect_anomaly(observed, baseline)

    analysis = generate_analysis(msg, intent, retrieved, anomaly_result)

    # Build a conversational reply
    reply_parts = []
    if analysis["narrative"]:
        reply_parts.append(analysis["narrative"])
    if analysis.get("system_design_insight") and intent == "system_design":
        reply_parts.append(f"\n\nSystem Design Perspective: {analysis['system_design_insight']}")
    if anomaly_result and anomaly_result.get("is_anomaly"):
        reply_parts.append(f"\n\nAnomaly Alert: {anomaly_result['verdict']}")

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "message": msg,
        "reply": " ".join(reply_parts) if reply_parts else "I could not generate a response for that query.",
        "structured_analysis": analysis,
        "meta": {"intent": intent, "rag_latency_ms": latency_ms},
    }
