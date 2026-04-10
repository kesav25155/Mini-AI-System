# Solartis AI Query Analyser

## Overview
RAG-powered SQL performance intelligence system built for the Solartis AI Engineering Internship Challenge. Analyses SQL query performance, detects anomalies, and generates structured optimisation recommendations using a Retrieval-Augmented Generation (RAG) architecture.

## Architecture
- **Backend**: FastAPI (Python) on port 8000
- **Frontend**: React 18 + Vite on port 5000 (proxies API calls to 8000)
- **RAG Engine**: TF-IDF vectoriser + cosine similarity (scikit-learn)
- **Dataset**: 10 curated performance cases (full table scans, JSON filtering, anomalies, etc.)
- **Anomaly Detection**: Rule-based with baseline comparison

## Workflows
- `Backend API` — `cd backend && uvicorn main:app --port 8000 --reload` (console)
- `Start application` — `cd frontend && npm run dev` (webview, port 5000)

## Key Files
- `backend/main.py` — FastAPI endpoints including Vector Store and MCP tools
- `backend/rag_engine.py` — TF-IDF indexer, retrieval, anomaly detection
- `backend/response_generator.py` — Structured response synthesis
- `backend/dataset.py` — 10 curated SQL performance cases
- `frontend/src/App.jsx` — Root component with 7-tab navigation
- `frontend/src/components/ChatInterface.jsx` — Conversational AI interface
- `frontend/src/components/AnalyzePanel.jsx` — Query analyser with quick examples
- `frontend/src/components/AnomalyPanel.jsx` — Anomaly detection with pre-built scenarios
- `frontend/src/components/DatasetExplorer.jsx` — Browse all 10 cases with filtering
- `frontend/src/components/VectorStorePanel.jsx` — In-memory vector store with embedding inspection
- `frontend/src/components/MCPToolPanel.jsx` — MCP-style callable tool panel with 8 tools
- `frontend/src/components/ArchitectureView.jsx` — System architecture + production improvements

## Features
- Natural language and SQL query analysis
- Intent classification (why_slow, how_optimize, is_anomaly, system_design)
- Top-K RAG retrieval with similarity scoring
- Confidence scoring for responses
- Structured output: problem, root_cause, suggestion, confidence
- Anomaly detection with severity levels (none/low/medium/high/critical)
- Pre-built example queries and scenarios
- Full dataset explorer with category filtering
- **Vector Store Panel** — live embedding inspection, TF-IDF feature weights per document, query embedding + cosine similarity ranking, synonym expansion visualisation
- **MCP Tool Panel** — 8 callable tools (analyze_query, detect_anomaly, suggest_optimization, classify_intent, expand_query, search_knowledge_base, inspect_embedding, get_cases), interactive parameter forms, call history, JSON result inspector
- Architecture diagram and production improvement guide

## API Endpoints
- `GET /analyze/query?q=...` — RAG analysis
- `POST /detect/anomaly` — Anomaly detection
- `GET /suggest/optimization?q=...` — Step-by-step optimisation
- `POST /api/chat` — Conversational NL interface
- `GET /api/cases` — Dataset browser
- `GET /health` — Health check
- `GET /api/vectorstore/info` — Vector store metadata (vocab size, dims, sparsity)
- `GET /api/vectorstore/embeddings?top_n=12` — Top TF-IDF features per document
- `POST /api/vectorstore/inspect` — Query embedding + similarity to all docs
- `GET /mcp/tools` — List all 8 MCP tools with schemas
- `POST /mcp/call` — Execute any tool by name with params
