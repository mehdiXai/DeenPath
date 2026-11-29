"""Idempotent category seeding.

Categories live in the database (not the frontend). Edit `categories.json` (or the
tables directly) and run:

    python -m app.database.seed

Existing categories are updated by slug; their keyword lists are replaced. Categories
that are no longer in the file are left untouched (deactivate them with is_active=false).
"""

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Category, CategoryKeyword

SEED_FILE = Path(__file__).with_name("categories.json")
FIELDS = (
    "name_en",
    "name_ar",
    "description_en",
    "description_ar",
    "resource_types",
    "ummah_dua_category",
    "icon",
    "sort_order",
)


def load_seed() -> list[dict]:
    return json.loads(SEED_FILE.read_text(encoding="utf-8"))


def _sync_keywords(category: Category, keywords: dict[str, list[str]]) -> None:
    """Diff-based update (avoids delete+insert unique-constraint races in one flush).
    Keeps the order given in the seed file: earlier keywords are searched first."""
    wanted: dict[tuple[str, str], int] = {}
    for lang, words in keywords.items():
        for kw in (w.strip() for w in words):
            if kw and (kw, lang) not in wanted:
                wanted[(kw, lang)] = sum(1 for k in wanted if k[1] == lang)
    current = {(k.keyword, k.language): k for k in category.keywords}
    for key, obj in current.items():
        if key not in wanted:
            category.keywords.remove(obj)
    for (kw, lang), position in wanted.items():
        if (kw, lang) in current:
            current[(kw, lang)].position = position
        else:
            category.keywords.append(CategoryKeyword(keyword=kw, language=lang, position=position))


async def seed_categories(session: AsyncSession, data: list[dict] | None = None) -> int:
    data = data if data is not None else load_seed()
    existing = {c.slug: c for c in (await session.scalars(select(Category).options(selectinload(Category.keywords)))).all()}
    for item in data:
        category = existing.get(item["slug"]) or Category(slug=item["slug"])
        for field in FIELDS:
            setattr(category, field, item.get(field))
        category.is_active = item.get("is_active", True)
        _sync_keywords(category, item.get("keywords", {}))
        session.add(category)
    await session.commit()
    return len(data)


async def _main() -> None:
    from app.database.session import SessionLocal, engine

    async with SessionLocal() as session:
        count = await seed_categories(session)
    await engine.dispose()
    print(f"Seeded {count} categories.")
