# Solartis AI Query Analyser

**Version:** 1.0 — Solartis AI Engineering Internship – 3 Day Challenge
**Date:** 2026-03-22
**Classification:** Proprietary & Confidential

---

## Table of Contents

1. [Problem Understanding](#1-problem-understanding)
2. [Architecture](#2-architecture)
3. [How to Run](#3-how-to-run)
4. [Design Decisions](#4-design-decisions)
5. [Trade-offs](#5-trade-offs)
6. [Open-Ended Question — Production at Scale](#6-open-ended-question--production-at-scale)
7. [Improvements I Would Make](#7-improvements-i-would-make-summary)
8. [Project Structure](#8-project-structure)
9. [Dataset Cases](#9-dataset-cases)
10. [API Reference](#10-api-reference)
11. [AI Usage Disclosure](#11-ai-usage-disclosure)

---

## 1. Problem Understanding

Insurance Policy Administration Systems (PAS) manage millions of records across large relational tables — policies, claims, audit logs, and configuration data. As these systems scale, SQL query performance degrades in well-understood but hard-to-diagnose ways: full table scans, missing indexes on JSON fields, lock contention from bulk updates, unbounded audit log queries, and sudden unexplained latency spikes.

The challenge was to build a **Mini AI System** capable of:

- Understanding **natural language queries** about SQL performance (e.g. "Why is my audit log query taking 2 minutes?")
- **Retrieving relevant context** from a curated knowledge base using RAG (Retrieval-Augmented Generation)
- **Analysing** system and query performance issues and explaining root causes clearly
- **Suggesting concrete improvements** and step-by-step optimisation actions
- Exposing a **mock API (MCP-style tool dispatcher)** for programmatic, agent-compatible interaction

The system operates entirely without an external LLM API. A user types a question or pastes a SQL fragment, the system retrieves the closest matching known performance pattern using TF-IDF cosine similarity, and responds with a structured explanation — root cause, suggestion, confidence score, and a system design insight — all in milliseconds.

---

## 2. Architecture

> A visual overview of the full system architecture is stored in [`docs/architecture-diagram.png`](docs/architecture-diagram.png).

![Solartis AI Architecture Diagram](docs/architecture-diagram.png)

```
┌──────────────────────────────────────────────────────────────┐
│                        USER (Browser)                        │
│   AI Chat | Query Analyzer | Anomaly Detector |              │
│   Dataset Explorer | Vector Store | MCP Tools | Architecture │
└──────────────────────────────┬───────────────────────────────┘
                               │  HTTP
                               ▼
┌──────────────────────────────────────────────────────────────┐
│           React 18 + Vite  Frontend  (port 5000)             │
│                                                              │
│  ChatInterface.jsx       AnomalyPanel.jsx                    │
│  AnalyzePanel.jsx        DatasetExplorer.jsx                 │
│  VectorStorePanel.jsx    MCPToolPanel.jsx                    │
│  ArchitectureView.jsx    AnalysisCard.jsx                    │
│                                                              │
│  All API calls proxied via Vite → localhost:8000             │
└──────────────────────────────┬───────────────────────────────┘
                               │  Vite proxy
                               ▼
┌──────────────────────────────────────────────────────────────┐
│              FastAPI Backend  (port 8000)                    │
│                                                              │
│  GET  /health                    – health check              │
│  GET  /api/cases                 – dataset browser           │
│  GET  /analyze/query             – RAG analysis              │
│  POST /detect/anomaly            – anomaly detection         │
│  GET  /suggest/optimization      – optimisation steps        │
│  POST /api/chat                  – conversational interface  │
│  GET  /api/vectorstore/info      – vector store metadata     │
│  GET  /api/vectorstore/embeddings – TF-IDF feature weights   │
│  POST /api/vectorstore/inspect   – query embedding debug     │
│  GET  /mcp/tools                 – list callable tools       │
│  POST /mcp/call                  – execute tool by name      │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                       RAG Engine                             │
│                                                              │
│  Step 1 — Synonym Expansion                                  │
│    "taking forever" → "full table scan high latency"         │
│    "hanging"        → "slow execution timeout lock wait"     │
│                                                              │
│  Step 2 — Intent Classification                              │
│    why_slow | how_optimize | is_anomaly |                    │
│    system_design | general                                   │
│                                                              │
│  Step 3 — TF-IDF Vectorisation                               │
│    TfidfVectorizer(ngram_range=(1,2), sublinear_tf=True)     │
│    Vocabulary: ~8,000 features                               │
│                                                              │
│  Step 4 — Cosine Similarity                                  │
│    Query vector × Document matrix → similarity scores        │
│                                                              │
│  Step 5 — Category Boost Heuristics                          │
│    "JSON_EXTRACT" in query → +0.5 to json_filtering case     │
│    "spike" in query        → +0.5 to anomaly case            │
│                                                              │
│  Step 6 — Top-K Retrieval + Response Generation              │
│    Intent-aware narrative, confidence, system design insight  │
│                                                              │
│  Step 7 — Anomaly Detection (if exec time provided)          │
│    Rule-based: none / low / medium / high / critical         │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│              Knowledge Base  (dataset.py)                    │
│                                                              │
│  case_001 – Full Table Scan (SELECT * no filter, 2469s)      │
│  case_002 – JSON Field Filtering, no index (25s)             │
│  case_003 – Complex Join with JSON_TABLE (38s)               │
│  case_004 – High-Frequency Config Lookup (50k calls/min)     │
│  case_005 – Nested Subquery in WHERE clause (18s)            │
│  case_006 – Aggregation with Multi-Table Join (45s)          │
│  case_007 – Large Logging Table, no LIMIT (120s)             │
│  case_008 – Knowledge Base / Semantic Search Query           │
│  case_009 – Bulk UPDATE lock contention (310s)               │
│  case_010 – Latency Anomaly — 1s → 50s sudden spike         │
└──────────────────────────────────────────────────────────────┘
```

**End-to-end data flow (summary):**
```
User query
  → Synonym expansion
  → TF-IDF vectorise
  → Cosine similarity against 10 indexed cases
  → Category-boost heuristics
  → Top-K retrieve
  → Intent-aware response generation
  → Rule-based anomaly detection (optional)
  → Structured JSON response
  → UI render
```

---

## 3. How to Run

### Prerequisites

- Python 3.11+
- Node.js 20+

### Backend

```bash
# Install Python dependencies
pip install fastapi uvicorn scikit-learn numpy pydantic python-multipart

# Start the API server (from project root)
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

API available at: `http://localhost:8000`
Swagger UI (interactive docs): `http://localhost:8000/docs`

### Frontend

```bash
cd frontend
npm install
npm run dev
# App available at http://localhost:5000
```

The Vite dev server proxies all `/api`, `/analyze`, `/detect`, `/suggest`, `/health`, and `/mcp` requests to the backend on port 8000.

### On Replit

Both services are pre-configured as workflows and start automatically. No additional setup is required.

### Quick API Test (curl)

```bash
# Health check
curl http://localhost:8000/health

# Analyse a SQL query
curl "http://localhost:8000/analyze/query?q=Why+is+SELECT+*+FROM+policy_data+so+slow"

# Detect an anomaly
curl -X POST http://localhost:8000/detect/anomaly \
  -H "Content-Type: application/json" \
  -d '{"query": "SELECT * FROM policy_data WHERE status=ACTIVE", "execution_time_sec": 50, "baseline_sec": 1}'

# Chat (natural language)
curl -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Why does my audit log query take 120 seconds?"}'

# List MCP tools
curl http://localhost:8000/mcp/tools

# Call an MCP tool
curl -X POST http://localhost:8000/mcp/call \
  -H "Content-Type: application/json" \
  -d '{"tool": "classify_intent", "params": {"query": "my query is hanging"}}'
```

---

## 4. Design Decisions

### 4.1 TF-IDF over Neural Embeddings

TF-IDF with cosine similarity was chosen deliberately over a transformer-based embedding model:

- **No external dependencies** — no API key, no network call, no cost, no rate limit.
- **Deterministic and inspectable** — every feature weight in the matrix is readable. The Vector Store tab shows exactly which TF-IDF features drove a retrieval decision.
- **Fast startup** — the index builds in milliseconds from 10 documents and fits entirely in memory.
- **Domain-appropriate** — SQL performance vocabulary is narrow and keyword-driven. TF-IDF is highly sensitive to exact technical terms (`JSON_EXTRACT`, `GROUP BY`, `lock_contention`) which are the strongest signals in this domain.

### 4.2 Synonym Expansion Layer

A hand-crafted synonym dictionary maps natural language phrases to domain terms before vectorisation:

```
"taking forever" → "slow execution very high latency full table scan"
"hanging"        → "slow execution timeout lock wait"
"spike"          → "latency spike anomaly sudden increase abnormal"
"bulk"           → "bulk update lock contention undo_log batch"
```

This bridges the vocabulary gap between how users ask questions and how the knowledge base is indexed, improving recall for non-technical queries without any ML model. 50+ phrase mappings cover the most common natural language patterns.

### 4.3 Category-Boost Heuristics

After TF-IDF cosine scoring, a secondary keyword-signal layer applies additive score boosts when the query contains strong categorical markers:

- `JSON_EXTRACT` or `json field` → +0.5 to `json_filtering` case
- `spike`, `sudden`, `jumped` → +0.5 to `anomaly` case
- `GROUP BY`, `COUNT`, `SUM` → +0.4 to `aggregation_query` case

This ensures that highly specific technical queries route to the correct case even when cosine similarity alone would underrank it due to a small vocabulary intersection.

### 4.4 Intent Classification Before Response Generation

The system classifies query intent before generating a response so the narrative tone matches what the user is actually asking:

| Intent | Narrative leads with |
|---|---|
| `why_slow` | Root cause explanation |
| `how_optimize` | Step-by-step suggestions |
| `is_anomaly` | Anomaly verdict + severity |
| `system_design` | Architectural insight |
| `general` | Broad knowledge base answer |

### 4.5 Rule-Based Anomaly Detection

Anomaly detection uses a deterministic rule set with two modes:

- **With baseline:** `spike_factor = observed / baseline`. Classified as medium (≥2×), high (≥5×), or critical (≥10×).
- **Without baseline:** Absolute thresholds — low (>5s), medium (>15s), high (>60s), critical (>300s).

A rule-based system is more auditable and production-safe than an ML model for a dataset of this size. Every decision has a clear, explainable reason.

### 4.6 MCP-Style Tool Dispatcher

The `/mcp/tools` + `/mcp/call` pattern mirrors the Model Context Protocol concept: a catalogue of named tools with typed JSON schemas that can be invoked by any orchestrator — a human via the UI, a cURL call, or a future LLM agent — without knowing the underlying implementation. This makes the backend composable and agent-ready from day one.

### 4.7 Rich Document Construction for Indexing

Each knowledge base case is not indexed as-is. The `_build_document()` function enriches each case by concatenating: title, SQL query, category, problem description, root cause, suggestion, system design insight, tags, and category-specific alias phrases. This dramatically increases vocabulary overlap with user queries and improves retrieval quality.

---

## 5. Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| TF-IDF instead of neural embeddings | No dependencies, fast, inspectable, exact keyword match | Cannot capture deep semantic similarity; paraphrases with no keyword overlap may not retrieve correctly |
| In-memory vector index | Zero latency, zero infrastructure | Rebuilt on every server restart; does not scale beyond ~10,000 documents without memory pressure |
| Rule-based anomaly detection | Auditable, no training data needed, production-safe | Cannot learn from historical data; fixed thresholds may not suit every workload profile |
| Synonym expansion via dictionary | Improves recall without ML, immediate | Dictionary maintained manually; new domain vocabulary requires code changes |
| Category-boost heuristics | High accuracy for well-known patterns | Brittle; different phrasing for the same concept may not trigger the correct boost |
| 10-case knowledge base | Covers the most common PAS anti-patterns | Real system needs 100–500 cases; retrieval degrades as query space grows beyond what 10 cases represent |
| FastAPI with no persistence layer | Simple deployment, no infra dependencies | All state is in-memory; adding sessions, feedback, or history requires adding a database |
| Vite proxy for API routing | Eliminates CORS issues in development | Proxy is dev-only; production requires a reverse proxy (Nginx) or a unified origin |

---

## 6. Open-Ended Question — Production at Scale

> **"If you were designing this system for production at scale, what would you change or improve?"**

This is the most important engineering question for a system like this, so I'll answer it directly and concretely.

The current system is a working RAG prototype — it retrieves correctly, explains clearly, and runs end-to-end with no external dependencies. But it makes deliberate simplifications that would not survive production load. Here is what I would change, in order of priority:

### Replace TF-IDF with Dense Semantic Embeddings

TF-IDF works well when users phrase questions using the exact vocabulary of the knowledge base. In production, they won't. A DBA might type "why is the expiry job crawling?" — none of those words appear in the knowledge base, so TF-IDF returns a weak match. A dense embedding model (e.g. `all-MiniLM-L6-v2` via `sentence-transformers`, 90MB, fully local) converts both the query and the documents into fixed-size vectors that encode meaning. Semantic similarity then replaces keyword overlap — "crawling" lands near "slow execution" in vector space without any synonym dictionary. This is the single highest-leverage improvement.

### Move to a Persistent Vector Database

The in-memory TF-IDF matrix is rebuilt from scratch on every server restart, and it cannot be updated incrementally. In production I would use `pgvector` (a PostgreSQL extension) or `ChromaDB` (lightweight, embedded, no server required). The knowledge base becomes a persistent table. New cases can be inserted without a full reindex. The vector store survives deployments. Metadata filtering (by category, severity, or carrier) can happen at the database layer before the similarity search, which reduces both latency and noise.

### Connect an LLM for Reasoning, Not Just Retrieval

The current response generator is a template engine — it formats retrieved fields into sentences. It cannot reason across multiple cases, explain a contradiction, or answer a follow-up question. I would add an LLM layer (Ollama + Mistral 7B running locally, or OpenAI GPT-4o as a fallback) that receives the retrieved cases as grounding context and generates a free-form, chain-of-thought response. The RAG cases prevent hallucination by keeping the LLM anchored to verified knowledge — this is the standard RAG + LLM architecture used in production AI systems.

### Ingest Real Slow Query Logs

Right now, engineers manually paste queries into the UI. In production, the system should automatically read from `pg_stat_statements` (PostgreSQL) or `slow_query_log` (MySQL), normalise query patterns (strip literal values, parameterise), hash them into signatures, and feed new high-latency patterns directly into the knowledge base. Engineers would review and approve new cases, but discovery would be automatic.

### Statistical Baseline Anomaly Detection

Fixed thresholds (e.g. >60s = high severity) are too coarse. A query that normally takes 55s spiking to 80s is anomalous; a query that normally takes 200s running at 220s is fine. I would compute rolling P50/P95/P99 latency per query signature from real traffic, and alert when the observed value exceeds `baseline_P99 × k` (typically k = 3) for a sustained window (e.g. 2 minutes). This adapts automatically to each query's natural variance.

### Production Hardening

- **Authentication:** API key or JWT on all endpoints — currently completely open.
- **Rate limiting:** The chat endpoint especially; without it, a single misbehaving client can saturate the server.
- **Structured logging:** JSON logs shipped to a monitoring backend (Loki, Datadog, or CloudWatch) with correlation IDs per request.
- **Reverse proxy:** Nginx in front of both services so the frontend and API share a single origin — the Vite dev proxy is not suitable for production.
- **Docker:** The current setup relies on the Replit environment. A Dockerfile makes the system portable and deployable anywhere.
- **Multi-tenancy:** In a real PAS deployment serving multiple insurance carriers, each carrier's knowledge base and query history must be namespaced and access-controlled.

### Feedback Loop

Every response the system gives should be rateable (thumbs up / down). Low-rated responses are the most valuable training signal — they tell you exactly where retrieval fails. Store them, review them weekly, and use them to expand the synonym dictionary, add new cases, and eventually fine-tune the retrieval model. Without a feedback loop, the system is static and its quality degrades relative to user expectations over time.

---

## 7. Improvements I Would Make (Summary)

### 7.1 Dense Vector Embeddings
Replace TF-IDF with a local embedding model such as `all-MiniLM-L6-v2` via `sentence-transformers`. Dense embeddings capture semantic meaning rather than keyword overlap and handle paraphrases, abbreviations, and domain-adjacent language far more robustly. The model is ~90MB and runs locally with no API dependency.

### 7.2 Persistent Vector Store
Replace the in-memory TF-IDF matrix with an embedded vector database — `pgvector` (if already using PostgreSQL) or `ChromaDB`. This enables:
- Persistent index that survives server restarts
- Incremental case additions without full reindex
- Metadata filtering at the database layer (e.g. filter by category before similarity search)

### 7.3 Expand the Knowledge Base
10 cases cover the most common anti-patterns but the long tail is large. A production system would need 100–500 cases covering: query plan regressions, connection pool exhaustion, replication lag, foreign key scan overhead, temp table spills to disk, deadlocks, and histogram statistics staleness. Cases should be sourced directly from real slow-query logs reviewed by DBAs.

### 7.4 LLM Integration for Richer Reasoning
Connect to a local LLM (Ollama + Mistral or Llama 3) or a hosted API (OpenAI GPT-4o, Anthropic Claude) to generate free-form, context-aware explanations using the RAG-retrieved cases as grounding context. The current response generator produces good structured output but cannot reason across multiple cases, maintain conversation state, or handle multi-step follow-up questions.

### 7.5 Feedback Loop and Active Learning
Add thumbs up / thumbs down rating on each response. Store rated responses in a database. Use low-rated responses to identify retrieval failures, then expand the synonym dictionary and knowledge base to cover those gaps. Over time the system self-improves from real engineer usage patterns.

### 7.6 Real Slow Query Log Integration
Add a connector that ingests MySQL `slow_query_log` or PostgreSQL `pg_stat_statements` data directly. The system would then automatically analyse actual queries from a live database, normalise query patterns (strip literals, parameterise), and feed new cases into the knowledge base rather than requiring manual paste.

### 7.7 Statistical Anomaly Detection
Replace the fixed-threshold rules with statistical baselines: compute rolling P50/P95/P99 latency per query signature (via normalised query hashing) and alert when the observed value exceeds `baseline_P99 × k` for a configurable `k`. This adapts to each query's natural variance rather than applying global thresholds that are too sensitive for some queries and too lenient for others.

### 7.8 Production Hardening
- Authentication (API key or JWT) on all endpoints
- Rate limiting on chat and analysis endpoints
- Structured JSON logging → Loki / Datadog / CloudWatch
- Nginx reverse proxy to serve frontend static files and proxy `/api` from a single origin
- Docker packaging for reproducible deployment across environments
- Multi-tenancy: namespace knowledge bases per insurance carrier with RBAC

---

## 8. Project Structure

```
.
├── backend/
│   ├── main.py               # FastAPI application, all endpoints, MCP dispatcher
│   ├── rag_engine.py         # TF-IDF vectoriser, retrieval, intent classification,
│   │                         # anomaly detection, synonym expansion
│   ├── response_generator.py # Structured narrative synthesis from RAG results
│   └── dataset.py            # 10 curated PAS performance cases (knowledge base)
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Root component, tab navigation
│   │   ├── api.js            # Axios API client
│   │   ├── index.css         # Design system
│   │   └── components/
│   │       ├── Header.jsx
│   │       ├── ChatInterface.jsx     # Conversational AI panel
│   │       ├── AnalyzePanel.jsx      # Query analyser + optimisation steps
│   │       ├── AnomalyPanel.jsx      # Anomaly detector
│   │       ├── DatasetExplorer.jsx   # Browse and filter knowledge base cases
│   │       ├── VectorStorePanel.jsx  # TF-IDF embeddings inspector
│   │       ├── MCPToolPanel.jsx      # MCP tool caller with schema explorer
│   │       ├── ArchitectureView.jsx  # System architecture diagram
│   │       └── AnalysisCard.jsx      # Shared result card component
│   ├── package.json
│   └── vite.config.js        # Dev server config + API proxy rules
├── pyproject.toml            # Python dependency specification
└── README.md
```

---

## 9. Dataset Cases

| ID | Title | Category | Execution Time | Key Anti-Pattern |
|----|-------|----------|----------------|-----------------|
| 001 | Full Table Scan — No Filter | full_table_scan | 2469s | SELECT * with no WHERE on 12M rows |
| 002 | JSON Field Filtering | json_filtering | 25s | JSON_EXTRACT in WHERE, no generated column index |
| 003 | Complex Join with JSON_TABLE | complex_join | 38s | JSON_TABLE creates un-indexable virtual derived table |
| 004 | High-Frequency Config Lookup | high_frequency_query | 0.002s × 50k/min | Fast query, excessive call rate — DB pressure |
| 005 | Nested Subquery in WHERE | nested_subquery | 18s | IN(subquery) prevents optimal join strategy |
| 006 | Aggregation with Multi-Table Join | aggregation_query | 45s | COUNT/SUM across full join, no materialized view |
| 007 | Large Audit Log Query | logging_query | 120s | 80M-row table, no LIMIT, full sort |
| 008 | Knowledge Base / Semantic Search | knowledge_base_query | 0.8s | Exact-match SQL misses semantically similar queries |
| 009 | Bulk UPDATE Lock Contention | update_query | 310s | 500k-row UPDATE holds locks, fills undo log |
| 010 | Latency Anomaly — Sudden Spike | anomaly | 1s → 50s | Lock wait / stale statistics / buffer pool eviction |

---

## 10. API Reference

| Endpoint | Method | Key Parameters | Description |
|----------|--------|----------------|-------------|
| `/health` | GET | — | Health check, returns case count |
| `/api/cases` | GET | `category`, `anomaly_only` | Browse knowledge base cases |
| `/analyze/query` | GET | `q`, `top_k`, `execution_time_sec` | RAG analysis of a query |
| `/detect/anomaly` | POST | `query`, `execution_time_sec`, `baseline_sec` | Anomaly detection |
| `/suggest/optimization` | GET | `q`, `execution_time_sec` | Step-by-step optimisation |
| `/api/chat` | POST | `message`, `history` | Conversational interface |
| `/api/vectorstore/info` | GET | — | TF-IDF index metadata |
| `/api/vectorstore/embeddings` | GET | `top_n` | Top features per document |
| `/api/vectorstore/inspect` | POST | `query`, `top_features` | Query embedding + similarities |
| `/mcp/tools` | GET | — | List all MCP-style tools with schemas |
| `/mcp/call` | POST | `tool`, `params` | Execute a named tool |

**Available MCP tools:** `analyze_query`, `detect_anomaly`, `suggest_optimization`, `classify_intent`, `expand_query`, `search_knowledge_base`, `inspect_embedding`, `get_cases`

---

## 11. AI Usage Disclosure

This section transparently documents how AI assistance was used during the development of this project, what was changed based on that assistance, and the challenges encountered along the way.

### 11.1 Tools Used

| Tool / Model | Purpose |
|---|---|
| **Replit AI Agent** | Primary development assistant — code generation, architecture decisions, debugging, and iterative feature building across the full stack |
| **google/flan-t5-small** (HuggingFace Inference API) | Integrated as the on-device Small Language Model (SLM) to generate natural-language root-cause explanations for SQL performance issues in the chat endpoint |
| **scikit-learn TF-IDF** | AI/ML library used for vectorisation and cosine similarity — forms the core retrieval layer of the RAG engine (no external API dependency) |

> No output from any AI tool was submitted verbatim without review and adaptation. All generated code was read, understood, tested, and intentionally modified to fit the project's requirements.

---

### 11.2 What Was Changed or Adapted

The following describes areas where AI-generated suggestions were used as a starting point and then deliberately modified:

**RAG Engine (`backend/rag_engine.py`)**
- AI suggested a basic TF-IDF retrieval loop; this was extended with a **synonym expansion dictionary** (50+ mappings bridging natural language to SQL/DB vocabulary), **category-boost heuristics** (+0.3–0.5 to TF-IDF scores when keyword signals are detected), and **multi-intent blending** to handle queries that span multiple categories.

**Response Generator (`backend/response_generator.py`)**
- AI generated a template-based response skeleton; adapted to produce **intent-aware narratives** with structured sections (root cause, immediate fix, long-term strategy, system design insight), confidence scoring, and case-specific explanations drawn from the curated dataset.

**Anomaly Detection (`backend/main.py` — `/detect/anomaly` and `/detect/anomaly/scan`)**
- AI suggested a threshold comparison; extended to include **spike factor calculation**, **severity classification** (WARNING / CRITICAL / EXTREME), absolute execution time thresholds per case type, and an auto-scan mode that sweeps all 10 dataset cases automatically.

**SLM Engine (`backend/slm_engine.py`)**
- AI outlined the HuggingFace Inference API integration; manually refined to include **graceful fallback** to template responses when the model is loading or rate-limited, a `/slm/status` health probe, and badge display logic in the frontend to clearly label which responses were SLM-enhanced.

**Frontend Components (`frontend/src/components/`)**
- AI scaffolded base components; each panel was individually styled to match the dark-mode design system, adapted to handle loading states, error boundaries, empty states, and responsive layouts suited to the insurance PAS domain.

---

### 11.3 Challenges Faced

**1. Bridging Natural Language to Technical Vocabulary**
Insurance PAS queries use domain-specific language ("endorsement processing", "policy bind", "premium audit") that TF-IDF alone cannot match to SQL terms ("full_table_scan", "json_filtering"). Solved by building a hand-curated synonym expansion layer that runs before vectorisation.

**2. TF-IDF Retrieval Quality on a Small Dataset**
With only 10 cases, cosine similarity scores are often very close together, making the top-K selection unreliable without boosting. Introduced category-boost heuristics based on keyword signal detection to push the correct case higher when intent signals are present.

**3. SLM Cold-Start and Rate Limiting**
The HuggingFace free Inference API cold-starts `flan-t5-small` after periods of inactivity, returning a 503 for 20–30 seconds. The system was designed to detect this and fall back immediately to template-based responses, ensuring zero downtime for the user while displaying the SLM badge only when the model is genuinely available.

**4. Vite Proxy Configuration**
Several backend routes (`/mcp`, `/slm`, `/detect`, `/suggest`) were not initially included in Vite's proxy rules, causing the frontend to receive 404s for those endpoints. Resolved by explicitly adding each route prefix to `vite.config.js`.

**5. React State vs. URL Routing**
The tab-based navigation uses React `useState` rather than URL routing, which means deep-linking to specific tabs is not possible via query parameters. For a production system, React Router with URL-based tab state would be the correct approach.

**6. Package Installation in Replit Environment**
The Replit environment does not support editable pip installs (`pip install -e .`) without a full package structure. Python dependencies were installed directly via `pip install` rather than via `pyproject.toml`, and the backend entry point was configured as a plain module rather than an installed package.

---

*Solartis AI Query Analyser — Version 1.0 | Solartis AI Engineering Internship – 3 Day Challenge | 2026-03-22 | Proprietary & Confidential*
