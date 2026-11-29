# Testing Methodology

DeenPath is tested at four levels. External services are **mocked** in unit and integration tests,
so they are deterministic and offline. They are **real** in end-to-end tests, which prove the whole
system works.

| Level | Tool | Scope | External APIs | Count |
|---|---|---|---|---|
| Backend unit & API | pytest, pytest-asyncio, httpx ASGI client, respx | services, normalizers, ranking, AI validation, every endpoint | mocked (respx) | 130 tests |
| Frontend unit & component | Vitest, Testing Library, jsdom | components, pages, contexts, i18n, RTL, forms | mocked (`vi.mock`) | 61 tests |
| End-to-end | Playwright 1.63 + axe-core | full stack in a real browser (production build served by FastAPI) | **live** UmmahAPI and Gemini | 24 tests |
| Static analysis | ruff, bandit, pip-audit, oxlint, tsc, npm audit | code quality, security lint, known CVEs | — | — |

## Running

```bash
cd backend && .venv/bin/pytest --cov          # unit/API tests + coverage
cd backend && .venv/bin/ruff check . && .venv/bin/bandit -q -r app && .venv/bin/pip-audit -r requirements.txt
cd frontend && npm run typecheck && npm run lint && npm run test:coverage
cd frontend && npm run test:e2e               # builds, starts 2 full instances, runs Playwright
```

The end-to-end suite starts two complete DeenPath instances from `frontend/e2e/serve.sh`. Each has
its own fresh SQLite database:

- `ai` (port 8100): the real Gemini key from `.env`;
- `fallback` (port 8101): an invalid Gemini key. The real Gemini API rejects it, so the
  "AI unavailable" path is exercised for real, not simulated.

## Coverage (Phase 6)

| Part | Statements | Lines |
|---|---|---|
| Backend (`app/`) | 95% | — |
| Frontend (`src/`) | 80% | 87% |

Backend coverage needs `concurrency = ["greenlet", "thread"]` (pyproject). SQLAlchemy's async engine
runs code in greenlets, and without this setting it is not counted. The remaining frontend gap is mostly
`services/*.ts`: thin HTTP wrappers that are mocked in unit tests and exercised by the e2e suite.

## What is tested (mapping to the project brief)

| Brief requirement | Where |
|---|---|
| Registration, login, authentication | `test_auth.py` (validation, duplicates, generic errors, expired/forged/`none`-alg tokens, logout revocation, rate limit); `account*.test.tsx`; e2e journeys |
| Search endpoint | `test_search_api.py` (Arabic + English pipelines, ruling, clarification, outage, validation, rate limit) |
| AI metadata validation / invalid AI responses | `test_ai_interpretation.py` (schema rejection, sanitising, 8 Gemini failure modes, timeout, the mandatory prompt text) |
| UmmahAPI integration, missing fields, timeouts | `test_ummah_service.py`, `test_resources_api.py`, `test_normalizers.py`, `test_cache_service.py` |
| Favorites, search history, unauthorized requests | `test_personal.py` (server-side references, duplicates, cross-user isolation, history privacy and cap) |
| Navigation, language switching, RTL/LTR | `i18n.test.tsx` (identical ar/en keys, dir/lang, persistence, state kept on switch); e2e `a11y-rtl.spec.ts` |
| Search form validation, results, empty and loading states | `search.test.tsx` |
| Integration: Arabic query → AI → UmmahAPI → normalization → display → save | e2e `journeys.spec.ts` (Arabic journey) |
| Same in English | e2e `journeys.spec.ts` (English journey) |
| Search fallback when Gemini is unavailable | e2e `fallback.spec.ts` (real API rejection), `test_search_api.py` |
| Responsive (mobile, tablet, desktop) | e2e: no horizontal overflow at 360, 768 and 1280 px on 8 pages × 2 languages |
| Arabic typography and RTL validation | e2e: `<html dir/lang>`, mirrored layout (logo position), religious text has `lang="ar" dir="rtl"`, Quran text uses Amiri Quran |
| Accessibility | e2e: axe-core WCAG 2.1 A/AA on 8 pages × 2 languages; keyboard search |

## Defects found by testing (selection)

| Found by | Defect | Fix |
|---|---|---|
| Live verification (Phase 1) | Brief's `/quran/surah/{n}/{ayah}` returns 404 | Documented endpoint `/surah/{s}/ayah/{a}` |
| Live verification | Arabic search returns 0 results upstream | English keyword pipeline (AI + dictionary) |
| Browser console (Phase 2) | Effects returned non-functions (`destroy is not a function`) | Effect bodies wrapped in braces |
| Live API (Phase 3) | Seed lost keyword order (Python `set`); wrong keywords searched | `position` column + migration |
| Live AI (Phase 4) | Model transliteration errors ("yawm" for sleep) | Transliterations used only as ranking bonus |
| Unit test (Phase 4) | Arabic diacritics split words in fallback tokenizer | Normalize before tokenizing |
| Smoke test (Phase 5) | Shared `Path()` object bound wrong parameter name | Fresh `Path()` per parameter |
| E2E (Phase 5) | Duplicate history entries (double submit) | 60 s duplicate suppression |
| bandit (Phase 6) | Invisible bidi/zero-width characters in regex source | `\u` escapes |
| Unit test (Phase 6) | Logging out or deleting an account from a private page bounced to `/login` (React Router transition ordering) | Clear the session inside the same transition |
| E2E (Phase 6) | Logout waited for the network before clearing the local token | Clear locally first, then revoke the captured token |
| axe (Phase 6) | 120+ contrast failures: brief colour `#758079` is 3.9:1, gold text 2.1:1 | `#5F6B65` (5.2:1) and `gold-ink` `#7A6230` (5.4:1) for text |
| Security review (Phase 6) | Access log stored search queries and IP addresses | Privacy log filter |

## Known test limitations

- E2E tests depend on live UmmahAPI and Gemini. They can fail if those services are down; that is
  the price of testing the real integration. Unit tests cover the same logic offline.
- Gemini's output is not deterministic. The AI journeys assert behaviour (correct tab, relevant
  result, labels) and record which interpreter answered (`annotations`), not exact keywords.
- Cross-browser runs (Firefox/WebKit) and real-device mobile testing were not performed; mobile
  layouts are checked with Chromium at phone widths.
