from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Category


class CategoryRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_active(self) -> list[Category]:
        stmt = (
            select(Category)
            .where(Category.is_active.is_(True))
            .options(selectinload(Category.keywords))
            .order_by(Category.sort_order, Category.slug)
        )
        return list((await self.session.scalars(stmt)).all())

    async def get_by_slug(self, slug: str) -> Category | None:
        stmt = (
            select(Category).where(Category.slug == slug, Category.is_active.is_(True)).options(selectinload(Category.keywords))
        )
        return await self.session.scalar(stmt)
