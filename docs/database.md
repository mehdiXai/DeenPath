# Database Design

PostgreSQL 16 (SQLite supported for quick local development). The schema is managed with Alembic
(`backend/alembic/versions/`). All timestamps are stored in UTC (`timestamptz`).

## Entity–relationship diagram

```mermaid
erDiagram
    users ||--o{ favorites : saves
    users ||--o{ search_history : searches
    users ||--o{ collections : owns
    collections ||--o{ collection_items : contains
    categories ||--o{ category_keywords : "described by"

    users {
        int id PK
        varchar username UK "lowercase, 3-30 chars"
        varchar email UK "lowercase"
        varchar password_hash "Argon2id"
        varchar preferred_language "ar | en"
        bool history_enabled
        timestamptz created_at
        timestamptz updated_at
    }
    revoked_tokens {
        varchar jti PK "JWT id revoked at logout"
        timestamptz expires_at "indexed; purged after expiry"
    }
    categories {
        int id PK
        varchar slug UK
        varchar name_en
        varchar name_ar
        text description_en
        text description_ar
        json resource_types
        varchar ummah_dua_category "verified UmmahAPI dua category"
        varchar icon
        int sort_order
        bool is_active
    }
    category_keywords {
        int id PK
        int category_id FK
        varchar keyword
        varchar language "ar | en"
        int position "search priority"
    }
    favorites {
        int id PK
        int user_id FK
        varchar resource_type "quran | dua | hadith | tafsir"
        varchar external_resource_id
        varchar resource_reference
        json source_metadata
        timestamptz created_at
    }
    search_history {
        int id PK
        int user_id FK
        varchar original_query
        varchar language
        varchar detected_topic
        timestamptz created_at
    }
    collections {
        int id PK
        int user_id FK
        varchar name
        timestamptz created_at
    }
    collection_items {
        int id PK
        int collection_id FK
        varchar resource_type
        varchar external_resource_id
        varchar resource_reference
        json source_metadata
        timestamptz created_at
    }
    cached_resources {
        int id PK
        varchar resource_type "quran|dua|hadith|tafsir|search|daily|meta"
        varchar external_resource_id "request key"
        varchar language
        json payload
        timestamptz fetched_at
        timestamptz expires_at "indexed"
    }
```

## Constraints and indexes

| Table | Constraint / index | Purpose |
|---|---|---|
| users | `UNIQUE(username)`, `UNIQUE(email)`, `CHECK(preferred_language IN ('ar','en'))` | Accounts; values are stored lowercase, so uniqueness is case-insensitive |
| favorites | `UNIQUE(user_id, resource_type, external_resource_id)`, `CHECK(resource_type …)`, index `user_id` | **Prevents duplicate favorites** at the database level |
| collections | `UNIQUE(user_id, name)` (+ case-insensitive check in the service) | One name per user |
| collection_items | `UNIQUE(collection_id, resource_type, external_resource_id)` | No duplicates within a collection |
| search_history | index `(user_id, created_at)` | Fast "latest first" listing and pruning |
| category_keywords | `UNIQUE(category_id, keyword, language)`, index `keyword` | Fallback matching |
| cached_resources | `UNIQUE(resource_type, external_resource_id, language)`, index `expires_at` | One entry per request; expiry scans |
| revoked_tokens | PK `jti`, index `expires_at` | Logout; expired rows are purged |

Foreign keys use `ON DELETE CASCADE`. Deleting a user removes their favorites, history and
collections, and deleting a collection removes its items. Constraint names follow a fixed naming
convention, so migrations stay stable across databases.

## Design decisions (deviations from the brief are justified here)

- **No copies of religious texts per user.** `favorites` and `collection_items` store only the
  reference (e.g. `Al-Baqarah 2:255`) and small `source_metadata` (surah names, collection, grade).
  Content is fetched live from UmmahAPI through the cache when the list is shown. If UmmahAPI is down,
  the saved reference is still listed.
- **References are derived on the server.** Clients send only `resource_type` and `external_resource_id`.
  The backend fetches the real resource to confirm it exists and builds the reference itself. A client
  cannot save a fabricated reference.
- **External id formats** (verified): Quran `"2:255"`, dua `"19"`, hadith `"bukhari-923"`.
- **`categories` additions**: `resource_types`, `ummah_dua_category`, `icon`, `sort_order`, `is_active`
  (the brief requires "related resource types"; the mapping enables direct dua retrieval).
  `category_keywords.position` keeps keyword priority. Search uses the most important keywords first.
- **`cached_resources`** stores normalized-ready upstream payloads with an expiry (never permanent).
  It also holds search results (`search`) and the per-day selection (`daily`). Anonymous search queries
  are not stored as such. Only the upstream request (English keywords) is used as a cache key.
- **`search_history`** is written only for signed-in users with `history_enabled = true`. It keeps the
  200 most recent entries per user (configurable) and skips an identical query repeated within 60 seconds.
- **`revoked_tokens`** adds real logout to stateless JWTs without signing users out of other devices.

## Data that is never stored

Plain-text passwords, tokens, anonymous users' queries (except as English cache keys), IP addresses,
and AI prompts or responses.
