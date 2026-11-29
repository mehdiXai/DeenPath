"""Data access for favorites, search history and collections. Every query is scoped by user_id."""

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Collection, CollectionItem, Favorite, SearchHistory


class FavoriteRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list(self, user_id: int, resource_type: str | None = None) -> list[Favorite]:
        stmt = select(Favorite).where(Favorite.user_id == user_id)
        if resource_type:
            stmt = stmt.where(Favorite.resource_type == resource_type)
        return list((await self.session.scalars(stmt.order_by(Favorite.created_at.desc(), Favorite.id.desc()))).all())

    async def count(self, user_id: int) -> int:
        return await self.session.scalar(select(func.count()).select_from(Favorite).where(Favorite.user_id == user_id))

    async def find(self, user_id: int, resource_type: str, external_id: str) -> Favorite | None:
        return await self.session.scalar(
            select(Favorite).where(
                Favorite.user_id == user_id, Favorite.resource_type == resource_type, Favorite.external_resource_id == external_id
            )
        )

    async def get_owned(self, user_id: int, favorite_id: int) -> Favorite | None:
        return await self.session.scalar(select(Favorite).where(Favorite.id == favorite_id, Favorite.user_id == user_id))


class HistoryRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def page(self, user_id: int, limit: int, offset: int) -> tuple[list[SearchHistory], int]:
        total = await self.session.scalar(select(func.count()).select_from(SearchHistory).where(SearchHistory.user_id == user_id))
        rows = await self.session.scalars(
            select(SearchHistory)
            .where(SearchHistory.user_id == user_id)
            .order_by(SearchHistory.created_at.desc(), SearchHistory.id.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(rows.all()), total or 0

    async def latest(self, user_id: int) -> SearchHistory | None:
        return await self.session.scalar(
            select(SearchHistory)
            .where(SearchHistory.user_id == user_id)
            .order_by(SearchHistory.created_at.desc(), SearchHistory.id.desc())
            .limit(1)
        )

    async def add(self, entry: SearchHistory, keep: int) -> None:
        self.session.add(entry)
        await self.session.flush()
        # Keep only the most recent `keep` entries (data minimisation).
        old_ids = (
            await self.session.scalars(
                select(SearchHistory.id)
                .where(SearchHistory.user_id == entry.user_id)
                .order_by(SearchHistory.created_at.desc(), SearchHistory.id.desc())
                .offset(keep)
            )
        ).all()
        if old_ids:
            await self.session.execute(delete(SearchHistory).where(SearchHistory.id.in_(old_ids)))

    async def delete_one(self, user_id: int, entry_id: int) -> bool:
        result = await self.session.execute(
            delete(SearchHistory).where(SearchHistory.id == entry_id, SearchHistory.user_id == user_id)
        )
        return result.rowcount > 0

    async def clear(self, user_id: int) -> int:
        result = await self.session.execute(delete(SearchHistory).where(SearchHistory.user_id == user_id))
        return result.rowcount


class CollectionRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_with_counts(self, user_id: int) -> list[tuple[Collection, int]]:
        stmt = (
            select(Collection, func.count(CollectionItem.id))
            .outerjoin(CollectionItem, CollectionItem.collection_id == Collection.id)
            .where(Collection.user_id == user_id)
            .group_by(Collection.id)
            .order_by(Collection.created_at.desc(), Collection.id.desc())
        )
        return [(c, n) for c, n in (await self.session.execute(stmt)).all()]

    async def count(self, user_id: int) -> int:
        return await self.session.scalar(select(func.count()).select_from(Collection).where(Collection.user_id == user_id))

    async def get_owned(self, user_id: int, collection_id: int) -> Collection | None:
        return await self.session.scalar(select(Collection).where(Collection.id == collection_id, Collection.user_id == user_id))

    async def by_name(self, user_id: int, name: str) -> Collection | None:
        return await self.session.scalar(
            select(Collection).where(Collection.user_id == user_id, func.lower(Collection.name) == name.lower())
        )

    async def items(self, collection_id: int) -> list[CollectionItem]:
        return list(
            (
                await self.session.scalars(
                    select(CollectionItem)
                    .where(CollectionItem.collection_id == collection_id)
                    .order_by(CollectionItem.created_at.desc(), CollectionItem.id.desc())
                )
            ).all()
        )

    async def item_count(self, collection_id: int) -> int:
        return await self.session.scalar(
            select(func.count()).select_from(CollectionItem).where(CollectionItem.collection_id == collection_id)
        )

    async def find_item(self, collection_id: int, resource_type: str, external_id: str) -> CollectionItem | None:
        return await self.session.scalar(
            select(CollectionItem).where(
                CollectionItem.collection_id == collection_id,
                CollectionItem.resource_type == resource_type,
                CollectionItem.external_resource_id == external_id,
            )
        )

    async def get_item(self, collection_id: int, item_id: int) -> CollectionItem | None:
        return await self.session.scalar(
            select(CollectionItem).where(CollectionItem.id == item_id, CollectionItem.collection_id == collection_id)
        )
