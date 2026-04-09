#!/usr/bin/env bash
set -e

echo "Starting Solartis AI Query Analyser..."

# Start FastAPI backend in background
cd /home/runner/workspace/backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &

BACKEND_PID=$!
echo "Backend started (PID: $BACKEND_PID)"

# Wait for backend to be ready
echo "Waiting for backend..."
for i in $(seq 1 15); do
  if curl -sf http://localhost:8000/health > /dev/null 2>&1; then
    echo "Backend is ready!"
    break
  fi
  sleep 1
done

# Start frontend
cd /home/runner/workspace/frontend
npm run dev
