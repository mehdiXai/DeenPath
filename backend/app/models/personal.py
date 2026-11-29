"""User-owned data: favorites, search history and collections.

Only references + small source metadata are stored (e.g. "2:255" + surah name);
the full religious text is always re-fetched from UmmahAPI (or its cache), so
DeenPath never becomes an unofficial copy of external content.
"""

from sqlalchemy import JSON, CheckConstraint, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import RESOURCE_TYPE_CHECK, Base, CreatedAtMixin


class Favorite(CreatedAtMixin, Base):
    __tablename__ = "favorites"
    __table_args__ = (
        # Prevents duplicate favorites at the database level.
        UniqueConstraint("user_id", "resource_type", "external_resource_id"),
        CheckConstraint(RESOURCE_TYPE_CHECK, name="resource_type"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    resource_type: Mapped[str] = mapped_column(String(16))
    external_resource_id: Mapped[str] = mapped_column(String(100))
    resource_reference: Mapped[str] = mapped_column(String(255))
    source_metadata: Mapped[dict] = mapped_column(JSON, default=dict)

    user = relationship("User", back_populates="favorites")


class SearchHistory(CreatedAtMixin, Base):
    __tablename__ = "search_history"
    __table_args__ = (
        CheckConstraint("language IN ('ar', 'en')", name="language"),
        Index("ix_search_history_user_created", "user_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    original_query: Mapped[str] = mapped_column(String(500))
    language: Mapped[str] = mapped_column(String(2))
    detected_topic: Mapped[str | None] = mapped_column(String(100), nullable=True)

    user = relationship("User", back_populates="search_history")


class Collection(CreatedAtMixin, Base):
    __tablename__ = "collections"
    __table_args__ = (UniqueConstraint("user_id", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))

    user = relationship("User", back_populates="collections")
    items = relationship("CollectionItem", back_populates="collection", cascade="all, delete-orphan")


class CollectionItem(CreatedAtMixin, Base):
    __tablename__ = "collection_items"
    __table_args__ = (
        UniqueConstraint("collection_id", "resource_type", "external_resource_id"),
        CheckConstraint(RESOURCE_TYPE_CHECK, name="resource_type"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    collection_id: Mapped[int] = mapped_column(ForeignKey("collections.id", ondelete="CASCADE"), index=True)
    resource_type: Mapped[str] = mapped_column(String(16))
    external_resource_id: Mapped[str] = mapped_column(String(100))
    resource_reference: Mapped[str] = mapped_column(String(255))
    source_metadata: Mapped[dict] = mapped_column(JSON, default=dict)

    collection = relationship("Collection", back_populates="items")
