from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, DateTime, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, utcnow


class CachedResource(Base):
    """Time-limited cache of public UmmahAPI responses (normalized payloads).

    Every row has an expiry so changing upstream data is never cached forever.
    `resource_type` also allows "search" and "daily" entries; see docs/database.md.
    """

    __tablename__ = "cached_resources"
    __table_args__ = (
        UniqueConstraint("resource_type", "external_resource_id", "language"),
        CheckConstraint(
            "resource_type IN ('quran', 'dua', 'hadith', 'tafsir', 'search', 'daily', 'meta')",
            name="resource_type",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    external_resource_id: Mapped[str] = mapped_column(String(255))
    resource_type: Mapped[str] = mapped_column(String(16))
    language: Mapped[str] = mapped_column(String(8), default="any")
    payload: Mapped[dict] = mapped_column(JSON)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
