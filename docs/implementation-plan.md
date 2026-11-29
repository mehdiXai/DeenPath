# DeenPath — Architecture & Implementation Plan

## 1. Architecture

```
┌──────────────────────┐   /api (JSON, JWT)   ┌───────────────────────────────────────────┐
│  React + Vite + TS   │ ───────────────────▶ │                FastAPI                    │
│  Tailwind, i18next   │                      │  routers → services → repositories        │
│  (ar RTL / en LTR)   │ ◀─────────────────── │                                           │
└──────────────────────┘                      │  ai_service ──(provider interface)──▶ Gemini
                                              │  ummah_service ──httpx + retry──▶ UmmahAPI │
                                              │  search_service: interpret → fetch →       │
                                              │                  normalize → rank          │
                                              │  cache_service (TTL, DB-backed)            │
                                              └───────────────┬───────────────────────────┘
                                                              │ SQLAlchemy (async) + Alembic
                                                              ▼
                                                         PostgreSQL
```

Rules enforced by the architecture:
- The browser only talks to the DeenPath backend. Gemini/UmmahAPI keys live in backend env vars.
- The AI returns **search metadata only** (validated by Pydantic). Religious text is only
  ever taken from UmmahAPI responses, never from the model.
- Every external response is normalized into one internal `Resource` shape, so the
  frontend never depends on UmmahAPI's inconsistent field names (`results` vs `hadiths`,
  `translation` vs `translations{}`, int vs string IDs).

## 2. Contextual search pipeline (Phase 4)

1. Validate query (length 2–300, strip control chars); detect script (Arabic vs Latin).
2. `AIProvider.interpret(query)` → `SearchIntent` JSON (topic, intent, categories,
   `keywords_en`, `keywords_translit`, `keywords_ar`, `resource_types`, `status` ∈
   {ok, needs_clarification, requires_scholar}). Timeout 15 s, rejected if schema invalid.
3. On AI failure → `KeywordFallbackProvider`: match query tokens against the
   `category_keywords` table (ar + en) → same `SearchIntent` shape, flagged `fallback=true`.
4. Because UmmahAPI search is effectively English/transliteration-only (verified), query
   UmmahAPI with English + transliterated keywords, plus dua category endpoints for mapped
   categories. Calls run concurrently, cached with TTL.
5. Normalize → de-duplicate → deterministic ranking (exact keyword in text, category
   match, synonym match, requested type, language availability) with an explainable
   `match_reason` label shown in the UI.
6. If nothing matches → honest empty state. Never fabricated.

## 3. Phases

| Phase | Deliverable | Status |
|---|---|---|
| 1. Setup | Running frontend + backend + PostgreSQL, migrations, i18n/RTL foundation, tests | ✅ done |
| 2. UI | Home page, navigation, categories (seeded DB table + API), reusable cards, responsive layouts, placeholder data clearly marked | ✅ done |
| 3. UmmahAPI | `ummah_service` (httpx, retry, timeouts), normalization, cache, resource detail + daily discovery endpoints, real data in UI | ✅ done (search page stays in preview until Phase 4) |
| 4. AI | Gemini provider, system prompt file, structured output, Pydantic validation, keyword fallback, `/api/search`, ranking | ✅ done (see docs/ai-integration.md) |
| 5. Accounts | Register/login (Argon2 + JWT), profile, favorites, history, collections | ✅ done (see docs/database.md) |
| 6. Hardening | Rate limiting, security review, full test suites, integration tests (ar + en + AI-down), responsive/RTL checks | ✅ done (see docs/testing.md, docs/security.md) |
| 7. Docs & deploy | README, architecture, ERD, UML (use case, class, sequence), deployment config (Docker) | ⏳ |

## 4. Deviations from the brief (justified)

| Brief | Decision | Why |
|---|---|---|
| `GET /api/quran/surah/{n}/{ayah}` | Use `/api/quran/surah/{s}/ayah/{a}` | Brief's path returns 404; the corrected path is in the official docs and verified |
| Search UmmahAPI with the user's words | Search with AI/dictionary-derived English & transliterated keywords | Arabic search returns 0 results upstream (verified) |
| `categories` columns | Added `resource_types` (JSON), `ummah_dua_category`, `icon`, `sort_order`, `is_active` | Brief requires "related resource types" per category; mapping to verified dua categories enables direct retrieval |
| `favorites` / `collection_items` | Added small `source_metadata` JSON | Brief requires favorites to "retain source metadata" without copying full texts |
| `cached_resources.resource_type` | Also allows `search`, `daily`, `meta` | One expiring cache table for search results and daily content too |
| Example JWT secret in the brief | A fresh secret was generated | The example value had been shared in plain text |
| Sync vs async DB | Async SQLAlchemy (psycopg 3 / aiosqlite) | The search endpoint is I/O-bound (AI + several API calls) |
| `GET /api/search/categories` | `GET /api/categories` and `GET /api/categories/{slug}` | Categories are a resource of their own (also used by the explorer pages), not a search sub-feature |
| Colour palette (`#758079` secondary text, `#C8A96A` gold) | Text uses `#5F6B65` and `#7A6230`; brief gold kept for icons/decoration | Brief colours fail WCAG AA contrast for text (3.9:1 and 2.1:1; axe found 120+ violations) |
| Placeholder data (Phase 2) | Real UmmahAPI responses, normalized by the backend normalizers, behind a visible "Preview mode" banner | The brief forbids fabricated religious text even in placeholders; fixtures are removed in Phase 3 |
