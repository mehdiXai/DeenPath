"""Application settings, loaded from environment variables (and an optional .env file).

Secrets (JWT key, Gemini key, UmmahAPI key, DB credentials) are only ever read here,
on the backend. Nothing in this module is exposed to the frontend.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> project root is three levels above "app"
PROJECT_ROOT = Path(__file__).resolve().parents[3]
BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # Root .env first, then backend/.env (later files override earlier ones).
        env_file=(PROJECT_ROOT / ".env", BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- General -----------------------------------------------------------
    app_name: str = "DeenPath API"
    app_version: str = "0.1.0"
    environment: str = Field(default="development", pattern="^(development|test|production)$")

    # --- Database ----------------------------------------------------------
    # Async SQLAlchemy URL. PostgreSQL: postgresql+psycopg://user:pass@host:5432/db
    # Optional local SQLite:          sqlite+aiosqlite:///./deenpath.db
    database_url: str = "sqlite+aiosqlite:///./deenpath.db"

    # --- Auth --------------------------------------------------------------
    jwt_secret_key: SecretStr = SecretStr("")
    jwt_algorithm: str = "HS256"
    # No refresh tokens: one day keeps users signed in reasonably while bounding a stolen token's life.
    access_token_expire_minutes: int = 1440

    # --- AI (Gemini) -------------------------------------------------------
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-flash-lite-latest"
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta"
    gemini_timeout_seconds: float = 15.0

    # --- Rate limiting (per client IP) --------------------------------------
    search_rate_limit: str = "20/minute;300/day"
    auth_rate_limit: str = "10/minute;100/hour"  # login / register (slows password guessing)

    # --- Personal data limits ------------------------------------------------
    history_max_entries: int = 200
    max_collections_per_user: int = 50
    max_items_per_collection: int = 500
    max_favorites_per_user: int = 1000

    # --- UmmahAPI ----------------------------------------------------------
    ummah_api_base_url: str = "https://ummahapi.com"
    ummah_api_key: SecretStr = SecretStr("")
    ummah_api_timeout_seconds: float = 10.0
    ummah_api_max_retries: int = 2  # retries after the first attempt, for timeouts / 429 / 5xx only
    ummah_api_retry_backoff_seconds: float = 0.4

    # --- Cache -------------------------------------------------------------
    cache_memory_max_entries: int = 1000

    # --- URLs / CORS -------------------------------------------------------
    frontend_url: str = "http://localhost:5173"
    # Production: path to the built frontend (frontend/dist) to serve it from FastAPI (single origin).
    frontend_dist_dir: str | None = None
    backend_url: str = "http://localhost:8000"

    @field_validator("frontend_dist_dir", mode="before")
    @classmethod
    def _empty_is_unset(cls, v):
        # An empty line in .env (FRONTEND_DIST_DIR=) must not override the image's value with "".
        return v or None

    @field_validator("database_url")
    @classmethod
    def _normalise_db_url(cls, v: str) -> str:
        # Accept common shorthand forms and map them onto async drivers.
        if v.startswith("postgres://"):
            v = "postgresql://" + v[len("postgres://") :]
        if v.startswith("postgresql://"):
            v = "postgresql+psycopg://" + v[len("postgresql://") :]
        if v.startswith("sqlite:///"):
            v = "sqlite+aiosqlite:///" + v[len("sqlite:///") :]
        return v

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.frontend_url.split(",") if o.strip()]

    @property
    def ai_enabled(self) -> bool:
        return bool(self.gemini_api_key.get_secret_value())


@lru_cache
def get_settings() -> Settings:
    return Settings()
