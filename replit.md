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
- `backend/main.py` — FastAPI endpoints (/analyze/query, /detect/anomaly, /suggest/optimization, /api/chat)
- `backend/rag_engine.py` — TF-IDF indexer, retrieval, anomaly detection
- `backend/response_generator.py` — Structured response synthesis
- `backend/dataset.py` — 10 curated SQL performance cases
- `frontend/src/App.jsx` — Root component with tab navigation
- `frontend/src/components/ChatInterface.jsx` — Conversational AI interface
- `frontend/src/components/AnalyzePanel.jsx` — Query analyser with quick examples
- `frontend/src/components/AnomalyPanel.jsx` — Anomaly detection with pre-built scenarios
- `frontend/src/components/DatasetExplorer.jsx` — Browse all 10 cases with filtering
- `frontend/src/components/ArchitectureView.jsx` — System architecture + production improvements
- `README.md` — Full submission documentation

## Features
- Natural language and SQL query analysis
- Intent classification (why_slow, how_optimize, is_anomaly, system_design)
- Top-K RAG retrieval with similarity scoring
- Confidence scoring for responses
- Structured output: problem, root_cause, suggestion, confidence
- Anomaly detection with severity levels (none/low/medium/high/critical)
- Pre-built example queries and scenarios
- Full dataset explorer with category filtering
- Architecture diagram and production improvement guide

## Mock API Endpoints
- `GET /analyze/query?q=...` — RAG analysis
- `POST /detect/anomaly` — Anomaly detection
- `GET /suggest/optimization?q=...` — Step-by-step optimisation
- `POST /api/chat` — Conversational NL interface
- `GET /api/cases` — Dataset browser
- `GET /health` — Health check
