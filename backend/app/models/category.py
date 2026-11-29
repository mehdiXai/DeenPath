from sqlalchemy import JSON, Boolean, CheckConstraint, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin


class Category(CreatedAtMixin, Base):
    """A DeenPath *discovery/navigation* category (editorial, not an official religious
    classification). Managed in the database so it can change without frontend edits."""

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    name_en: Mapped[str] = mapped_column(String(100))
    name_ar: Mapped[str] = mapped_column(String(100))
    description_en: Mapped[str] = mapped_column(Text, default="")
    description_ar: Mapped[str] = mapped_column(Text, default="")
    # Which resource types this category is most useful for, e.g. ["quran", "dua"].
    resource_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    # Optional mapping onto a verified UmmahAPI dua category id (e.g. "travel", "sleep").
    ummah_dua_category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    icon: Mapped[str | None] = mapped_column(String(50), nullable=True)  # lucide icon name
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    keywords = relationship(
        "CategoryKeyword",
        back_populates="category",
        cascade="all, delete-orphan",
        order_by="(CategoryKeyword.language, CategoryKeyword.position)",
    )


class CategoryKeyword(Base):
    __tablename__ = "category_keywords"
    __table_args__ = (
        UniqueConstraint("category_id", "keyword", "language"),
        CheckConstraint("language IN ('ar', 'en')", name="language"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="CASCADE"), index=True)
    keyword: Mapped[str] = mapped_column(String(100), index=True)
    language: Mapped[str] = mapped_column(String(2))
    # Priority within the category (0 = most important); keyword searches use this order.
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    category = relationship("Category", back_populates="keywords")
