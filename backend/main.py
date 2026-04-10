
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

Vector Store Endpoints
----------------------
GET  /api/vectorstore/info         – metadata about the TF-IDF vector store
GET  /api/vectorstore/embeddings   – all document embeddings (top features per doc)
POST /api/vectorstore/inspect      – inspect query embedding + similarity to all docs

MCP Tool Panel Endpoints
------------------------
GET  /mcp/tools        – list all callable MCP-style tools with schemas
POST /mcp/call         – execute a specific tool by name with parameters
"""

from __future__ import annotations

import time
import re as _re
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query as QP
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from rag_engine import rag_engine, _expand_query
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


class VectorInspectRequest(BaseModel):
    query: str = Field(..., description="Query to embed and compare against the vector store")
    top_features: int = Field(15, ge=5, le=50, description="Number of top TF-IDF features to return per result")


class MCPCallRequest(BaseModel):
    tool: str = Field(..., description="Tool name to call")
    params: Dict[str, Any] = Field(default_factory=dict, description="Tool parameters")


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
    retrieved = rag_engine.retrieve_with_category_boost(q, top_k=top_k)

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
    retrieved = rag_engine.retrieve_with_category_boost(req.query + " anomaly spike latency", top_k=3)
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
    retrieved = rag_engine.retrieve_with_category_boost(optimise_query, top_k=3)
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

    import re as _re

    intent = rag_engine.classify_intent(msg)
    retrieved = rag_engine.retrieve_with_category_boost(msg, top_k=3)

    # Detect any time values mentioned for anomaly checking
    numbers = _re.findall(r"\b(\d+(?:\.\d+)?)\s*(?:sec|s|second)s?\b", msg, _re.IGNORECASE)
    anomaly_result = None
    if numbers:
        observed = float(numbers[-1])
        baseline_matches = _re.findall(r"(?:from|was|used to be|previously)\s+(\d+(?:\.\d+)?)", msg, _re.IGNORECASE)
        baseline = float(baseline_matches[0]) if baseline_matches else None
        anomaly_result = rag_engine.detect_anomaly(observed, baseline)

    analysis = generate_analysis(msg, intent, retrieved, anomaly_result)

    # Build the conversational reply
    reply = analysis.get("narrative") or analysis.get("root_cause") or "I was unable to generate a response. Please try rephrasing or provide more context (e.g. the SQL query, table name, or execution time)."

    if anomaly_result and anomaly_result.get("is_anomaly"):
        reply += f"\n\nAnomaly Alert: {anomaly_result['verdict']}"

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "message": msg,
        "reply": reply,
        "structured_analysis": analysis,
        "meta": {"intent": intent, "rag_latency_ms": latency_ms},
    }


# ---------------------------------------------------------------------------
# GET /api/vectorstore/info – vector store metadata
# ---------------------------------------------------------------------------

@app.get("/api/vectorstore/info")
def vectorstore_info():
    """Return metadata about the in-memory TF-IDF vector store."""
    vocab = rag_engine.vectorizer.get_feature_names_out()
    matrix = rag_engine.tfidf_matrix.toarray()
    return {
        "type": "TF-IDF (sklearn)",
        "vectorizer": {
            "ngram_range": list(rag_engine.vectorizer.ngram_range),
            "max_features": rag_engine.vectorizer.max_features,
            "sublinear_tf": rag_engine.vectorizer.sublinear_tf,
            "stop_words": "english",
        },
        "vocabulary_size": len(vocab),
        "num_documents": matrix.shape[0],
        "embedding_dims": matrix.shape[1],
        "sparsity_pct": round(100.0 * float(np.sum(matrix == 0)) / matrix.size, 1),
        "documents": [
            {
                "index": i,
                "id": rag_engine.cases[i]["id"],
                "title": rag_engine.cases[i]["title"],
                "category": rag_engine.cases[i]["category"],
                "nonzero_features": int(np.sum(matrix[i] > 0)),
                "norm": round(float(np.linalg.norm(matrix[i])), 4),
            }
            for i in range(matrix.shape[0])
        ],
    }


# ---------------------------------------------------------------------------
# GET /api/vectorstore/embeddings – full embedding matrix (top features per doc)
# ---------------------------------------------------------------------------

@app.get("/api/vectorstore/embeddings")
def vectorstore_embeddings(top_n: int = QP(12, ge=3, le=30, description="Top features to return per document")):
    """Return top TF-IDF features for every document in the vector store."""
    vocab = rag_engine.vectorizer.get_feature_names_out()
    matrix = rag_engine.tfidf_matrix.toarray()

    documents = []
    for i in range(matrix.shape[0]):
        row = matrix[i]
        top_idx = np.argsort(row)[::-1][:top_n]
        features = [
            {"feature": vocab[j], "weight": round(float(row[j]), 5)}
            for j in top_idx if row[j] > 0
        ]
        documents.append({
            "index": i,
            "id": rag_engine.cases[i]["id"],
            "title": rag_engine.cases[i]["title"],
            "category": rag_engine.cases[i]["category"],
            "top_features": features,
        })

    return {
        "vocabulary_size": len(vocab),
        "num_documents": len(documents),
        "top_n_per_doc": top_n,
        "documents": documents,
    }


# ---------------------------------------------------------------------------
# POST /api/vectorstore/inspect – embed a query and show similarity to all docs
# ---------------------------------------------------------------------------

@app.post("/api/vectorstore/inspect")
def vectorstore_inspect(req: VectorInspectRequest):
    """
    Embed the given query using the TF-IDF vectorizer and return:
      - the query's top features (weights)
      - cosine similarity to every document in the store
      - the expanded query (after synonym expansion)
    """
    expanded = _expand_query(req.query)
    q_vec = rag_engine.vectorizer.transform([expanded]).toarray()[0]
    vocab = rag_engine.vectorizer.get_feature_names_out()
    matrix = rag_engine.tfidf_matrix.toarray()

    # Top query features
    top_q_idx = np.argsort(q_vec)[::-1][:req.top_features]
    query_features = [
        {"feature": vocab[j], "weight": round(float(q_vec[j]), 5)}
        for j in top_q_idx if q_vec[j] > 0
    ]

    # Cosine similarity to each doc
    from sklearn.metrics.pairwise import cosine_similarity
    scores = cosine_similarity(q_vec.reshape(1, -1), matrix).flatten()

    similarities = []
    for i, score in enumerate(scores):
        doc_vec = matrix[i]
        top_doc_idx = np.argsort(doc_vec)[::-1][:req.top_features]
        doc_features = [
            {"feature": vocab[j], "weight": round(float(doc_vec[j]), 5)}
            for j in top_doc_idx if doc_vec[j] > 0
        ]
        similarities.append({
            "index": i,
            "id": rag_engine.cases[i]["id"],
            "title": rag_engine.cases[i]["title"],
            "category": rag_engine.cases[i]["category"],
            "similarity": round(float(score), 5),
            "top_features": doc_features,
        })

    similarities.sort(key=lambda x: x["similarity"], reverse=True)

    return {
        "query": req.query,
        "expanded_query": expanded,
        "query_top_features": query_features,
        "similarities": similarities,
    }


# ---------------------------------------------------------------------------
# MCP TOOLS – definitions and dispatcher
# ---------------------------------------------------------------------------

MCP_TOOLS = [
    {
        "name": "analyze_query",
        "description": "Analyse a SQL query or natural language question using RAG retrieval. Returns intent, confidence, root cause, and suggestions.",
        "category": "RAG",
        "params": {
            "q": {"type": "string", "required": True, "description": "SQL query or natural-language question"},
            "top_k": {"type": "integer", "required": False, "default": 3, "description": "Number of cases to retrieve (1–5)"},
            "execution_time_sec": {"type": "number", "required": False, "description": "Observed execution time in seconds"},
        },
    },
    {
        "name": "detect_anomaly",
        "description": "Detect whether an execution time represents a performance anomaly. Returns severity verdict (none/low/medium/high/critical) and spike factor.",
        "category": "Anomaly",
        "params": {
            "query": {"type": "string", "required": True, "description": "SQL query being tested"},
            "execution_time_sec": {"type": "number", "required": True, "description": "Observed execution time in seconds"},
            "baseline_sec": {"type": "number", "required": False, "description": "Expected/baseline execution time in seconds"},
        },
    },
    {
        "name": "suggest_optimization",
        "description": "Generate step-by-step optimisation suggestions for a SQL query pattern using RAG-retrieved knowledge.",
        "category": "Optimization",
        "params": {
            "q": {"type": "string", "required": True, "description": "SQL query or pattern to optimise"},
            "execution_time_sec": {"type": "number", "required": False, "description": "Current execution time in seconds"},
        },
    },
    {
        "name": "classify_intent",
        "description": "Classify the intent of a natural-language question into one of: is_anomaly, system_design, why_slow, how_optimize, general.",
        "category": "NLP",
        "params": {
            "query": {"type": "string", "required": True, "description": "Natural language query to classify"},
        },
    },
    {
        "name": "expand_query",
        "description": "Apply synonym expansion to a query to reveal how the RAG engine enriches it before vectorisation.",
        "category": "NLP",
        "params": {
            "query": {"type": "string", "required": True, "description": "Query to expand with synonyms"},
        },
    },
    {
        "name": "search_knowledge_base",
        "description": "Directly search the curated knowledge base of 10 PAS performance cases using TF-IDF similarity.",
        "category": "RAG",
        "params": {
            "query": {"type": "string", "required": True, "description": "Search query"},
            "top_k": {"type": "integer", "required": False, "default": 3, "description": "Number of results to return"},
        },
    },
    {
        "name": "inspect_embedding",
        "description": "Embed a query in the vector space and see its top TF-IDF features and similarity scores against all indexed documents.",
        "category": "Vector Store",
        "params": {
            "query": {"type": "string", "required": True, "description": "Query to embed and inspect"},
            "top_features": {"type": "integer", "required": False, "default": 12, "description": "Number of top features to return"},
        },
    },
    {
        "name": "get_cases",
        "description": "Retrieve all dataset cases, optionally filtered by category or anomaly flag.",
        "category": "Dataset",
        "params": {
            "category": {"type": "string", "required": False, "description": "Filter by category (e.g. full_table_scan, json_filtering)"},
            "anomaly_only": {"type": "boolean", "required": False, "default": False, "description": "Only return anomaly cases"},
        },
    },
]


@app.get("/mcp/tools")
def mcp_list_tools():
    """Return all available MCP-style callable tools with their schemas."""
    return {
        "total": len(MCP_TOOLS),
        "tools": MCP_TOOLS,
    }


@app.post("/mcp/call")
def mcp_call_tool(req: MCPCallRequest):
    """
    Execute a named MCP tool with the provided parameters.
    Acts as a unified dispatcher for all analytical capabilities.
    """
    t0 = time.perf_counter()
    name = req.tool
    p = req.params

    if name == "analyze_query":
        q = p.get("q") or p.get("query", "")
        if not q:
            raise HTTPException(400, "param 'q' is required")
        top_k = int(p.get("top_k", 3))
        exec_time = p.get("execution_time_sec")
        intent = rag_engine.classify_intent(q)
        retrieved = rag_engine.retrieve_with_category_boost(q, top_k=top_k)
        anomaly_result = None
        if exec_time is not None:
            best_case = retrieved[0] if retrieved else None
            baseline = best_case.get("baseline_latency_sec") if best_case else None
            anomaly_result = rag_engine.detect_anomaly(float(exec_time), baseline)
        analysis = generate_analysis(q, intent, retrieved, anomaly_result)
        result = {"query": q, "intent": intent, "analysis": analysis, "retrieved_count": len(retrieved)}

    elif name == "detect_anomaly":
        query = p.get("query", "")
        exec_time = p.get("execution_time_sec")
        if exec_time is None:
            raise HTTPException(400, "param 'execution_time_sec' is required")
        baseline = p.get("baseline_sec")
        anomaly_result = rag_engine.detect_anomaly(float(exec_time), float(baseline) if baseline else None)
        result = {"anomaly_detection": anomaly_result}

    elif name == "suggest_optimization":
        q = p.get("q") or p.get("query", "")
        if not q:
            raise HTTPException(400, "param 'q' is required")
        opt_q = q + " optimise improve index performance"
        retrieved = rag_engine.retrieve_with_category_boost(opt_q, top_k=3)
        analysis = generate_analysis(opt_q, "how_optimize", retrieved)
        steps = []
        if retrieved:
            for i, step in enumerate(retrieved[0]["suggestion"].split(". "), 1):
                step = step.strip()
                if step:
                    steps.append({"step": i, "action": step + ("." if not step.endswith(".") else "")})
        result = {"query": q, "optimisation_steps": steps, "analysis": analysis}

    elif name == "classify_intent":
        query = p.get("query", "")
        if not query:
            raise HTTPException(400, "param 'query' is required")
        intent = rag_engine.classify_intent(query)
        result = {
            "query": query,
            "intent": intent,
            "intent_descriptions": {
                "is_anomaly": "Query involves detecting a performance spike or anomaly",
                "system_design": "Query is about architecture, scaling, or production systems",
                "why_slow": "Query asks for root cause of slow performance",
                "how_optimize": "Query asks for optimisation recommendations",
                "general": "General SQL performance question",
            },
        }

    elif name == "expand_query":
        query = p.get("query", "")
        if not query:
            raise HTTPException(400, "param 'query' is required")
        expanded = _expand_query(query)
        expansions = [w for w in expanded[len(query):].split() if w] if len(expanded) > len(query) else []
        result = {
            "original": query,
            "expanded": expanded,
            "added_terms": list(dict.fromkeys(expansions)),
            "synonyms_matched": len(expansions) > 0,
        }

    elif name == "search_knowledge_base":
        query = p.get("query", "")
        if not query:
            raise HTTPException(400, "param 'query' is required")
        top_k = int(p.get("top_k", 3))
        retrieved = rag_engine.retrieve_with_category_boost(query, top_k=top_k)
        result = {
            "query": query,
            "results": [
                {
                    "id": c["id"],
                    "title": c["title"],
                    "category": c["category"],
                    "similarity_score": c["_similarity_score"],
                    "problem": c["problem"],
                    "root_cause": c["root_cause"],
                    "suggestion": c["suggestion"],
                    "tags": c.get("tags", []),
                }
                for c in retrieved
            ],
        }

    elif name == "inspect_embedding":
        query = p.get("query", "")
        if not query:
            raise HTTPException(400, "param 'query' is required")
        top_features = int(p.get("top_features", 12))
        expanded = _expand_query(query)
        q_vec = rag_engine.vectorizer.transform([expanded]).toarray()[0]
        vocab = rag_engine.vectorizer.get_feature_names_out()
        matrix = rag_engine.tfidf_matrix.toarray()
        from sklearn.metrics.pairwise import cosine_similarity as cs
        scores = cs(q_vec.reshape(1, -1), matrix).flatten()
        top_q_idx = np.argsort(q_vec)[::-1][:top_features]
        query_features = [{"feature": vocab[j], "weight": round(float(q_vec[j]), 5)} for j in top_q_idx if q_vec[j] > 0]
        similarities = sorted(
            [{"id": rag_engine.cases[i]["id"], "title": rag_engine.cases[i]["title"],
              "category": rag_engine.cases[i]["category"], "similarity": round(float(s), 5)}
             for i, s in enumerate(scores)],
            key=lambda x: x["similarity"], reverse=True,
        )
        result = {"query": query, "expanded_query": expanded, "query_top_features": query_features, "similarities": similarities}

    elif name == "get_cases":
        category = p.get("category")
        anomaly_only = bool(p.get("anomaly_only", False))
        results = CASES
        if category:
            results = [c for c in results if c["category"] == category]
        if anomaly_only:
            results = [c for c in results if c.get("is_anomaly", False)]
        result = {
            "total": len(results),
            "cases": [
                {
                    "id": c["id"], "title": c["title"], "category": c["category"],
                    "execution_time_label": c.get("execution_time_label"),
                    "frequency": c.get("frequency"), "tags": c.get("tags", []),
                    "is_anomaly": c.get("is_anomaly", False),
                    "query_preview": c["query"][:120],
                }
                for c in results
            ],
        }

    else:
        raise HTTPException(404, f"Unknown tool '{name}'. Call GET /mcp/tools for available tools.")

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "tool": name,
        "result": result,
        "meta": {"latency_ms": latency_ms},
    }
