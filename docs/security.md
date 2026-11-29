# Security and Privacy Review

Review performed in Phase 6 (manual code review plus bandit, ruff `S` rules, pip-audit, npm audit,
and dedicated tests in `backend/tests/test_security.py`, `test_auth.py` and `test_personal.py`).

## Controls

| Area | Control | Verified by |
|---|---|---|
| Passwords | Argon2id (`argon2-cffi`), max 128 chars (hashing DoS guard), rule: 8+ chars with a letter and a digit; rehash on login if parameters change | `test_auth.py` |
| Account enumeration | Identical error and similar timing for unknown email vs wrong password (dummy-hash verification) | `test_login_and_generic_error_messages` |
| Brute force | Per-IP rate limits: auth 10/min and 100/h; search 20/min and 300/day (slowapi) | `test_login_is_rate_limited`, `test_search_is_rate_limited` |
| Tokens | HS256 JWT, fixed algorithm list, required `exp/iat/sub/jti`, `typ=access`, 24 h lifetime; logout revokes the `jti` (server-side denylist); a secret is mandatory in production | expired / forged / `alg=none` tests; logout revocation test |
| Authorization | Every personal query is scoped by `user_id`; another user's IDs return 404 (existence not revealed) | `test_users_cannot_access_each_others_data` |
| Data integrity | Saved references are derived server-side from the real resource; clients cannot inject text or references | `test_favorites_flow_with_server_side_reference` |
| Input validation | Pydantic on every body/path/query; search text 2–300 chars with control and bidi-override characters stripped; strict regexes for IDs and slugs | validation tests |
| SQL injection | SQLAlchemy ORM / bound parameters only; no string-built SQL | code review, bandit |
| XSS | React escaping; no `dangerouslySetInnerHTML`, `innerHTML` or `eval` (grep: none); CSP without `unsafe-inline` or `unsafe-eval` | `test_security_headers_on_every_response` |
| Security headers | CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY` + `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy, COOP; HSTS in production | `test_security.py` |
| CORS | Only the configured frontend origin; no credentials (Bearer auth, no cookies → no CSRF surface) | `test_cors_allows_only_the_configured_frontend` |
| Request size | 64 KB limit enforced on Content-Length **and** while reading streamed bodies | `test_chunked_body_without_content_length_is_limited` |
| Open redirect | Post-login redirect accepts same-site paths only | `account.test.tsx` |
| Path traversal | SPA file serving resolves paths inside `dist/` only | `test_spa_is_served_…_no_path_traversal` |
| Error handling | Generic messages; upstream URLs, stack traces and DB details never returned | `test_upstream_outage_returns_503_with_safe_message` |
| Secrets | Read only from environment (`.env` git-ignored, file mode 600); never sent to the browser; UmmahAPI key in a header (not URLs); Gemini key in `x-goog-api-key` | secret scan of the repository, request-shape tests |
| Supply chain | pip-audit: 0 known vulnerabilities; npm audit: 0 | Phase 6 run |
| Source integrity | No invisible bidi/zero-width characters in source (Trojan Source) | bandit B613 (fixed) |
| API docs | `/api/docs` and OpenAPI disabled in production | config |

## Privacy

| Data | Handling |
|---|---|
| Anonymous searches | Not stored. Sent to Gemini for interpretation (no personal data); English keywords sent to UmmahAPI and used as cache keys |
| Access logs | Query strings and client IPs removed (`PrivacyAccessLogFilter`); outbound request URLs not logged |
| Application logs | Never contain query text, tokens or passwords (search logs only counts and source) |
| Account data | Username, email, password hash, language, history setting |
| Search history | Only for signed-in users with history enabled; capped at 200; deletable one by one or entirely; can be switched off |
| Account deletion | Password-confirmed; cascades to favorites, collections and history; token revoked |
| AI prompts | Contain only the request text inside a "data" block; no account information |

## Accepted risks / limitations

- **JWT in `localStorage`.** Simple and CSRF-free, but readable by injected script. Mitigated by the strict
  CSP and the absence of raw-HTML rendering. An httpOnly cookie with CSRF protection would be stronger.
- **No refresh tokens or password reset by email** (no email service in scope).
- **Registration reveals whether a username or email is taken.** This is standard UX; the rate limit slows enumeration.
- **The rate limiter uses in-process memory.** It is correct for one instance; several instances need shared
  storage (e.g. Redis). Behind a reverse proxy, run uvicorn with `--proxy-headers` and
  `--forwarded-allow-ips` so limits apply per real client.
- **The CSP is not applied by the Vite dev server.** It applies in production, where FastAPI serves the build.
- **Prompt injection.** Model output is limited to a validated metadata schema and never displayed as
  content. The worst case is irrelevant keywords, which produce honest results or "no results".
