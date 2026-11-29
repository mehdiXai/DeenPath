# DeenPath

**Context-Based Islamic Resource Discovery Platform**: a bilingual (Arabic RTL / English LTR)
web app where users describe their situation in their own words and find relevant Quranic
verses, duas and hadith from documented sources ([UmmahAPI](https://ummahapi.com)).

> DeenPath is a resource-discovery and educational tool, **not** a source of fatwas or
> religious rulings. The AI layer only turns a request into search keywords. It never
> generates religious text.

Status: **Phases 1–6 of 7 complete**: setup, bilingual UI, live UmmahAPI integration, contextual search (Gemini + keyword fallback + explainable ranking), accounts, and hardening (security review, 215 automated tests incl. live end-to-end, accessibility and RTL checks).

Docs: [implementation plan](docs/implementation-plan.md) · [UmmahAPI integration](docs/api-integration.md) · [AI search assistant](docs/ai-integration.md) · [database](docs/database.md) · [testing](docs/testing.md) · [security](docs/security.md) See [docs/implementation-plan.md](docs/implementation-plan.md).

## Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS 4, React Router, i18next, Lucide, Axios, Vitest
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2 (async), Alembic, HTTPX, PyJWT, Argon2
- **Database:** PostgreSQL 16 (SQLite optional for quick local dev)
- **External:** UmmahAPI (content), Google Gemini (query interpretation, optional)

## Getting started

### 1. Configuration

```bash
cp .env.example .env
```

Fill in `.env`: `DATABASE_URL`, `JWT_SECRET_KEY`, and optionally `GEMINI_API_KEY` and `UMMAH_API_KEY`.
`.env` is git-ignored. Never commit it.

### 2. Database

Either run PostgreSQL with Docker:

```bash
docker compose up -d db
```

Or use SQLite with no server: set `DATABASE_URL=sqlite+aiosqlite:///./deenpath.db`.

### 3. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
alembic upgrade head
python -m app.database.seed      # loads/updates the 16 discovery categories
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/api/docs. Health check: http://localhost:8000/api/health.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. In development Vite proxies `/api` to the backend.

## Deployment

- **Docker (full stack):** `cp .env.example .env`, fill it in, then `docker compose up --build`. Open http://localhost:8000.
- **Single image:** `docker build -t deenpath .`. FastAPI serves both the API and the built React app.
  On start, the container runs migrations and seeds the categories (`backend/start.sh`).
- **Render:** `render.yaml` is a Blueprint (web service from the Dockerfile + PostgreSQL).
- **Step-by-step guide in French** (transfer, GitHub, hosting): [docs/GUIDE-HEBERGEMENT.md](docs/GUIDE-HEBERGEMENT.md)
- Housekeeping (daily): `python -m app.maintenance` purges expired cache rows and token revocations.

## Tests

```bash
cd backend && pytest --cov                     # 130 unit/API tests (external APIs mocked)
cd frontend && npm run test:coverage           # 61 component/page tests
cd frontend && npm run test:e2e                # 24 Playwright tests on two full instances (live APIs, AI on and AI off)
cd backend && ruff check . && bandit -q -r app && pip-audit -r requirements.txt
```

See [docs/testing.md](docs/testing.md) for the methodology and what each suite covers.

## Project structure

```
deenpath/
├── backend/            FastAPI app (app/{api,core,models,schemas,services,repositories,database,prompts}), alembic/, tests/
├── frontend/           React app (src/{components,pages,layouts,hooks,services,contexts,i18n,types,utils})
├── docs/               implementation plan, verified API findings, (later) database & user guide
├── docker-compose.yml  local PostgreSQL
└── .env.example        configuration template (no secrets)
```

## Data attribution

Quran text: Tanzil.net (CC BY 3.0). Translations: quran.com. Hadith data: fawazahmed0/hadith-api.
All content is served through UmmahAPI.

## Managing categories

Discovery categories live in the database, not in frontend code. Edit
`backend/app/database/seed/categories.json` (names, descriptions, keywords in both languages,
resource types, UmmahAPI dua-category mapping, icon) and re-run `python -m app.database.seed`.
The seed is idempotent: categories are matched by `slug`, and keyword lists are synced.
Set `"is_active": false` to hide a category.
