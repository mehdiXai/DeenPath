#!/usr/bin/env bash
# Starts a complete DeenPath instance (FastAPI serving the built SPA) for end-to-end tests.
#   e2e/serve.sh <port> <ai|fallback>
# Each instance uses its own fresh SQLite database. "fallback" uses an invalid Gemini key, so the
# real Gemini API rejects it and the keyword fallback path is exercised end to end.
set -euo pipefail
PORT="$1"
MODE="$2"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT/backend"
export DATABASE_URL="sqlite+aiosqlite:///./e2e-${MODE}.db"
rm -f "e2e-${MODE}.db"
export FRONTEND_DIST_DIR="$ROOT/frontend/dist"
export FRONTEND_URL="http://127.0.0.1:${PORT}"
export SEARCH_RATE_LIMIT="1000/minute"
export AUTH_RATE_LIMIT="1000/minute"
if [ "$MODE" = "fallback" ]; then export GEMINI_API_KEY="invalid-key-for-e2e-fallback"; fi
PY="${PYTHON:-.venv/bin/python}"
"$PY" -m alembic upgrade head > /dev/null
"$PY" -m app.database.seed > /dev/null
exec "$PY" -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT" --log-level warning
