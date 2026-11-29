# External API Integration — Verified Findings

Every endpoint below was called against the live service on **2026-11-29** and its real
JSON response inspected before any integration code was written. Nothing here is assumed
from documentation alone.

## 1. UmmahAPI (`https://ummahapi.com`)

### 1.1 Access, authentication and limits

| Item | Verified behaviour |
|---|---|
| Auth | Optional. Key accepted via `X-API-Key` header (also `?apikey=`; DeenPath uses the header so the key never appears in URLs/logs). `Authorization: Bearer` is **not** recognized. |
| Anonymous limit | 5,000 requests / 15 min per IP (`GET /api/limits`, `ratelimit-*` headers) |
| With key | 100,000 requests / 15 min |
| Envelope | `{ "success": bool, "service": str, "data": {...}, "timestamp": str }`; errors: `{ "success": false, "error": str, "message": str }` |
| Attribution | `GET /api/quran` → `"Quran text from Tanzil.net (CC BY 3.0). Translations via quran.com."`; hadith data: `"fawazahmed0/hadith-api (via jsDelivr CDN)"` |

### 1.2 Endpoint verification

| Endpoint (from project brief) | Status | Notes |
|---|---|---|
| `GET /api/quran/surahs` | ✅ 200 | 114 surahs: `number, name_arabic, name_english, name_translation, revelation_place, verses_count, audio.example_audio` |
| `GET /api/quran/surah/{number}` | ✅ 200 | Full surah with per-verse data + audio per reciter |
| `GET /api/quran/surah/{number}/{ayah}` | ❌ **404** | **Does not exist.** Correct documented path: **`/api/quran/surah/{surah}/ayah/{ayah}`** ✅ |
| `GET /api/quran/search?q=` | ✅ 200 | Params: `q`, `translation` (default `sahih_international`, or `all`), `limit` 1–50 (default 25). Result: `verse_key, surah_number, surah_name, ayah, arabic, transliteration, translation, translation_source, matched_in` |
| `GET /api/quran/random` | ✅ 200 | `data.surah{number,name_arabic,name_english,name_translation}`, `data.verse{verse_key, ayah, arabic, transliteration, translations{sahih_international, pickthall, yusuf_ali, …}}` |
| `GET /api/duas` | ✅ 200 | All duas (~127) |
| `GET /api/duas/categories` | ✅ 200 | 27 categories: `id, name, description, count` (e.g. `travel`, `sleep`, `morning`, `parents`, `forgiveness`, `gratitude`, `knowledge`, `marriage`, `distress`) |
| `GET /api/duas/random` | ✅ 200 | `id, category, title, arabic, transliteration, translation, source, reference, repeat, authenticity_note, same_as, category_info` |
| `GET /api/duas/search?q=` | ✅ 200 | Searches title, translation, transliteration, category |
| `GET /api/duas/category/{category}` | ✅ 200 | |
| `GET /api/duas/{id}` | ✅ 200 | Single dua (not in brief; needed for detail pages & favorites) |
| `GET /api/hadith/collections` | ✅ 200 | 10 collections: `key, name, arabic_name, author, reliability, total_hadiths` |
| `GET /api/hadith/random` | ✅ 200 | `id ("dehlawi-40"), collection, collection_name, hadithnumber, arabic, english, grade (nullable)` |
| `GET /api/hadith/search?q=` | ✅ 200 | **English text only.** Params: `q`, `collection`, `limit` 1–100. Result list key is `data.hadiths` (not `results`); count is `total_found` |
| `GET /api/hadith/{collection}` | ✅ 200 | Paginated: `page`, `limit` (default 50) |
| `GET /api/hadith/{collection}/{number}` | ✅ 200 | Single hadith |
| `GET /api/tafsir` | ✅ 200 | 4 tafsirs: `ibn_kathir` (en), `maarif` (en), `muyassar` (ar), `ibn_kathir_ar` (ar), with `author` |
| `GET /api/tafsir/{tafsir}/surah/{s}/ayah/{a}` | ✅ 200 | `data.tafsir{key, name, language, author, text}` |

### 1.3 Limitations that shape the design

1. **Arabic search returns zero results on every search endpoint.** Tested `الصبر`, `صبر`,
   `السفر`, `الشكر`, and fully-vowelled forms like `ٱلصَّبْرِ` on Quran, Dua and Hadith
   search → 0 results. (`صَبْر` happened to match 11 Quran verses, which shows matching is
   on exact diacritised substrings and is unreliable.) Searching the transliteration
   `sabr` works for Quran (15) and Hadith (25).
   **Consequence:** Arabic user queries must be converted into **English and transliterated
   search keywords** before calling UmmahAPI. This is done by the AI interpretation layer
   (search *metadata* only, never religious text), and by a curated Arabic→English
   keyword dictionary in the database when AI is unavailable. Arabic *content* is still
   displayed exactly as UmmahAPI returns it.
2. **Hadith search is English-only**, and returns long narrations including the chain
   (isnad). Some hadiths have `grade: null` — DeenPath shows a grade **only** when present.
3. **Quran search is substring-based** on one translation by default; multi-keyword
   searches require several calls, which are merged and de-duplicated by `verse_key`.
4. **Only English translations matter for DeenPath** (`sahih_international` default);
   other languages (incl. French) are ignored per the brief.
5. Hadith IDs are strings (`"bukhari-923"`), dua IDs are integers, Quran IDs are
   `verse_key` (`"2:255"`). DeenPath normalizes all to an `external_resource_id` string.
6. The service is free and community-run; availability is not guaranteed → caching
   (with expiry) + graceful error states are mandatory.

## 2. Google Gemini (Google AI Studio)

| Item | Verified behaviour |
|---|---|
| Endpoint | `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, key in `x-goog-api-key` header |
| Structured output | `generationConfig.responseMimeType = "application/json"` + `responseSchema` works; returned valid JSON for an Arabic travel query |
| `gemini-2.5-flash` | ❌ 404 — "no longer available to new users" |
| `gemini-flash-latest`, `gemini-3.5-flash`, `gemini-3.8-flash` | ⚠️ 503 "high demand" at test time |
| `gemini-flash-lite-latest` | ✅ 200 (resolved to `gemini-3.5-flash-lite`) |

**Consequences:** the model is configurable (`GEMINI_MODEL`, default
`gemini-flash-lite-latest` — an alias, so it does not break when versions retire); 503s were
observed in practice, so the keyword fallback is a real requirement, not a formality.

## 3. How DeenPath integrates UmmahAPI (Phase 3)

All calls go through `backend/app/services/ummah_service.py` (`UmmahClient`). The browser
never calls UmmahAPI.

| Concern | Implementation |
|---|---|
| HTTP | One shared `httpx.AsyncClient`, 10 s timeout (5 s connect), `X-API-Key` header when configured |
| Retries | Only for temporary failures: timeouts, connection errors, 429, 500/502/503/504. Up to 2 retries with exponential backoff; `Retry-After` honoured (capped at 3 s). 400/404 are never retried |
| Validation | Envelope `{success, data}` validated with Pydantic; list fields (`surahs`, `results`, `hadiths`, `duas`, `tafasir`, …) must be lists; anything else → `503 content_unavailable` |
| Errors | Upstream 400/404 → DeenPath `404 not_found`. Outages → `503 content_unavailable` with a generic message (no upstream URLs or details leaked) |
| Normalization | `normalizers.py` → `QuranResource` / `DuaResource` / `HadithResource` (`schemas/resource.py`). Missing fields stay `null`; nothing is generated |
| Cache | `cache_service.py`: in-memory LRU + `cached_resources` table. Every entry expires (meta 7 d, ayah/hadith/tafsir 30 d, dua 7 d, search 12 h, daily until next UTC midnight). Expired entries are served **only** if UmmahAPI is down, and refreshed as soon as it is back |
| Daily discovery | `/api/quran|duas|hadith/random`, cached per UTC day, so every visitor sees the same three items and the API is called 3× per day. Partial outages return the remaining items |

### DeenPath endpoints backed by UmmahAPI

| DeenPath endpoint | UmmahAPI calls |
|---|---|
| `GET /api/resources/{quran|dua|hadith}/{id}` (+ prev/next navigation) | `/quran/surah/{s}/ayah/{a}` + `/quran/surahs`; `/duas/{id}`; `/hadith/{c}/{n}` + `/hadith/collections` |
| `GET /api/resources/related/{type}/{id}` | adjacent ayahs; same dua category (`/duas/category/{c}`); adjacent hadith numbers |
| `GET /api/resources/daily` | the three `/random` endpoints |
| `GET /api/resources/featured` | 2:255, dua 19, Nawawi 1 (editorial list of well-known references; text fetched live) |
| `GET /api/resources/tafsirs`, `GET /api/resources/quran/{key}/tafsir/{tafsir}` | `/tafsir`, `/tafsir/{t}/surah/{s}/ayah/{a}` |
| `GET /api/categories/{slug}/resources` | `/quran/search`, `/hadith/search`, `/duas/search` with the category's **English** keywords (in priority order) + `/duas/category/{c}` when mapped |

Measured against the live API: a cold single resource takes 0.2–0.9 s; a cached one takes about 2–7 ms.
