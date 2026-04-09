# Solartis AI Query Analyser

> **RAG-powered SQL performance intelligence for insurance PAS platforms.**

## Problem Understanding

Insurance Policy Administration Systems (PAS) run complex SQL queries against large datasets — millions of policy records, claims, audit logs, and configuration tables. When these queries slow down, diagnosing the root cause requires expert knowledge. This system makes that expertise available instantly via natural language queries.

## Architecture

```
User Query (NL or SQL)
        │
        ▼
 Intent Classifier
 (why_slow / how_optimize / is_anomaly / system_design)
        │
        ▼
TF-IDF Vectoriser  ──→  Cosine Similarity Retrieval ──→  Top-K Cases
        │
        ▼
 Response Generator
 (problem + root_cause + suggestion + confidence + insight)
        │
        ▼
 Structured JSON Response + UI Display
```

**Components:**

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 18 + Vite | Interactive chat, analysis, anomaly UI |
| API | FastAPI (Python) | REST endpoints: /analyze, /detect, /suggest, /chat |
| RAG Engine | TF-IDF (sklearn) + Cosine Similarity | Semantic case retrieval |
| Dataset | 10 curated performance cases | Ground truth knowledge base |
| Anomaly Detection | Rule-based + baseline comparison | Latency spike detection |

## How to Run

```bash
# Option 1: Use the configured workflow (Replit)
# The workflow starts both backend and frontend automatically.

# Option 2: Manual
# Terminal 1 – Backend
cd backend
pip install fastapi uvicorn scikit-learn numpy
uvicorn main:app --reload --port 8000

# Terminal 2 – Frontend
cd frontend
npm install
npm run dev
```

The frontend runs on port 5173 and proxies API calls to the backend at port 8000.

## Dataset Cases (10 Cases)

| ID | Title | Category | Latency |
|----|-------|----------|---------|
| 001 | Full Table Scan | full_table_scan | Very High (2469s) |
| 002 | JSON Field Filtering | json_filtering | High (25s) |
| 003 | Complex Join + JSON | complex_join | Medium-High (38s) |
| 004 | High-Frequency Config Lookup | high_frequency_query | Very Low but 50k/min |
| 005 | Nested Subquery | nested_subquery | High (18s) |
| 006 | Aggregation with Joins | aggregation_query | High (45s) |
| 007 | Large Audit Log Query | logging_query | Very High (120s) |
| 008 | Knowledge Base Lookup | knowledge_base_query | RAG candidate |
| 009 | Bulk Update Performance | update_query | Very High (310s) |
| 010 | Latency Anomaly Spike | anomaly | 1s → 50s (50× spike) |

## Mock APIs

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/analyze/query` | GET | RAG analysis of a SQL query |
| `/detect/anomaly` | POST | Anomaly detection with baseline comparison |
| `/suggest/optimization` | GET | Step-by-step optimisation suggestions |
| `/api/chat` | POST | Conversational NL interface |
| `/api/cases` | GET | Browse the dataset |

## Design Decisions

**Why TF-IDF instead of neural embeddings?**
TF-IDF with bigrams and sublinear TF scaling provides strong retrieval performance for structured text (SQL queries, technical patterns) without requiring any external API or model download. For a 10-case dataset, TF-IDF actually outperforms neural embeddings because it's highly sensitive to exact technical term matches (e.g., "JSON_EXTRACT", "bulk update").

**Why rule-based anomaly detection?**
The anomaly detector uses configurable thresholds and baseline ratios. This is more interpretable and reliable than an ML model for a small dataset, and produces clear, actionable severity classifications.

**Why FastAPI + React?**
FastAPI offers automatic OpenAPI docs, Pydantic validation, and async-ready architecture. React provides a responsive, component-driven UI that maps naturally to the multi-panel structure of the analyser.

## Trade-offs

| Decision | Pro | Con |
|----------|-----|-----|
| TF-IDF RAG | No API key, instant, interpretable | Misses deep semantic similarity |
| Rule-based anomaly | Transparent, no training data needed | Less adaptive than ML |
| In-process vector store | Zero latency, no infra | Doesn't scale to millions of cases |

## Production Improvements

> "If you were designing this system for production at scale, what would you change or improve?"

1. **Neural embeddings**: Replace TF-IDF with `sentence-transformers` (SBERT) or OpenAI `text-embedding-3-small` to capture semantic similarity beyond keyword overlap.

2. **Vector database**: Use `pgvector` (Postgres extension) or Pinecone for ANN (approximate nearest neighbour) search over millions of historical query patterns.

3. **LLM-generated explanations**: Pass RAG-retrieved context to GPT-4o or Claude 3.5 Sonnet as a system prompt. The LLM generates natural, contextual explanations with chain-of-thought reasoning — transforming this from a retrieval system into a true reasoning system.

4. **Real-time query capture**: Connect to MySQL's `slow_query_log` or Postgres's `pg_stat_statements` view to automatically feed new query patterns into the knowledge base.

5. **Streaming anomaly detection**: Replace batch analysis with a Kafka stream consumer that monitors query latency metrics in real time and triggers alerts when P99 exceeds 3× the 7-day baseline.

6. **Feedback loop**: Collect engineer feedback ("Was this suggestion helpful?") to fine-tune retrieval rankings with a learning-to-rank model.

7. **Multi-tenancy**: Namespace knowledge bases per insurance carrier with RBAC, so Carrier A's query patterns don't bleed into Carrier B's analysis.

8. **MCP integration**: Expose the analyser as an MCP (Model Context Protocol) tool so it can be called by any LLM agent needing DB performance expertise.

## AI Usage Disclosure

| Tool | Purpose | Changes Made |
|------|---------|-------------|
| Claude (Replit Agent) | System architecture, code generation | All code reviewed, dataset cases crafted manually, RAG logic designed independently |

**Challenges faced:**
- Designing a RAG system that works well on a small (10-case) dataset without overfitting to any single case
- Balancing TF-IDF sensitivity (SQL keywords) with generality (natural language queries)
- Building an anomaly detector that works with or without a baseline

## Project Structure

```
.
├── backend/
│   ├── main.py              # FastAPI application + all endpoints
│   ├── rag_engine.py        # TF-IDF vectoriser + retrieval + anomaly detection
│   ├── response_generator.py # Structured response synthesis
│   └── dataset.py           # 10 curated performance cases
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Root component + navigation
│   │   ├── api.js           # API client
│   │   ├── components/
│   │   │   ├── Header.jsx
│   │   │   ├── ChatInterface.jsx    # Conversational AI
│   │   │   ├── AnalyzePanel.jsx     # Query analyser
│   │   │   ├── AnomalyPanel.jsx     # Anomaly detector
│   │   │   ├── DatasetExplorer.jsx  # Browse cases
│   │   │   ├── ArchitectureView.jsx # System diagram
│   │   │   └── AnalysisCard.jsx     # Shared result card
│   │   └── index.css        # Design system
│   └── vite.config.js
├── start.sh                 # Startup script
└── README.md
```
