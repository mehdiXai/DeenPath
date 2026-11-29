"""Favorites, search history and collections.

Saving a resource stores only its reference and small source metadata. The reference is
derived on the server from the real UmmahAPI resource; clients cannot submit their own text.
"""

import asyncio
import logging
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError, NotFoundError
from app.models import Collection, CollectionItem, Favorite, SearchHistory, User
from app.repositories.personal_repository import CollectionRepository, FavoriteRepository, HistoryRepository
from app.schemas.personal import CollectionDetail, CollectionOut, ResourceRef, SavedItemOut
from app.services.resource_service import ResourceService

logger = logging.getLogger(__name__)

MAX_CONCURRENT_FETCHES = 8
DUPLICATE_WINDOW = timedelta(seconds=60)


def describe(resource) -> tuple[str, dict]:
    """Reference string + minimal source metadata kept with a saved item."""
    if resource.type == "quran":
        return resource.reference, {
            "surah_number": resource.surah.number,
            "surah_name_en": resource.surah.name_en,
            "surah_name_ar": resource.surah.name_ar,
            "verse_key": resource.verse_key,
            "translation_source": resource.translation_source,
        }
    if resource.type == "dua":
        return resource.reference or resource.title, {
            "title": resource.title,
            "source": resource.source_text,
            "category": resource.category.id if resource.category else None,
        }
    return resource.reference, {
        "collection": resource.collection.key,
        "collection_name": resource.collection.name,
        "number": resource.number,
        "grade": resource.grade,
    }


def conflict(message: str, code: str) -> AppError:
    return AppError(message, code=code, status_code=status.HTTP_409_CONFLICT)


class PersonalService:
    def __init__(self, session: AsyncSession, resources: ResourceService):
        self.session = session
        self.resources = resources
        self.favorites = FavoriteRepository(session)
        self.history = HistoryRepository(session)
        self.collections = CollectionRepository(session)
        self.settings = get_settings()

    # -- shared --------------------------------------------------------------------
    async def _resolve(self, ref: ResourceRef):
        """Fetch the real resource (404 if it does not exist, 503 if UmmahAPI is down)."""
        return await self.resources.get(ref.resource_type, ref.external_resource_id)

    async def _with_resources(self, rows) -> list[SavedItemOut]:
        sem = asyncio.Semaphore(MAX_CONCURRENT_FETCHES)

        async def load(row):
            async with sem:
                try:
                    return await self.resources.get(row.resource_type, row.external_resource_id)
                except AppError:
                    return None  # content temporarily unavailable: still list the saved reference

        fetched = await asyncio.gather(*(load(r) for r in rows))
        return [SavedItemOut.model_validate(r).model_copy(update={"resource": res}) for r, res in zip(rows, fetched, strict=True)]

    # -- favorites -------------------------------------------------------------------
    async def list_favorites(self, user: User, resource_type: str | None) -> list[SavedItemOut]:
        return await self._with_resources(await self.favorites.list(user.id, resource_type))

    async def favorite_keys(self, user: User) -> list[Favorite]:
        return await self.favorites.list(user.id)

    async def add_favorite(self, user: User, ref: ResourceRef) -> SavedItemOut:
        if await self.favorites.find(user.id, ref.resource_type, ref.external_resource_id):
            raise conflict("This resource is already in your favorites.", "already_favorited")
        if await self.favorites.count(user.id) >= self.settings.max_favorites_per_user:
            raise conflict("You have reached the maximum number of favorites.", "limit_reached")
        resource = await self._resolve(ref)
        reference, meta = describe(resource)
        fav = Favorite(
            user_id=user.id,
            resource_type=resource.type,
            external_resource_id=resource.id,
            resource_reference=reference[:255],
            source_metadata=meta,
        )
        self.session.add(fav)
        try:
            await self.session.commit()
        except IntegrityError as exc:  # double click / concurrent request
            await self.session.rollback()
            raise conflict("This resource is already in your favorites.", "already_favorited") from exc
        await self.session.refresh(fav)
        return SavedItemOut.model_validate(fav).model_copy(update={"resource": resource})

    async def remove_favorite(self, user: User, favorite_id: int) -> None:
        fav = await self.favorites.get_owned(user.id, favorite_id)
        if fav is None:  # also when it belongs to someone else: do not reveal it exists
            raise NotFoundError("Favorite not found.")
        await self.session.delete(fav)
        await self.session.commit()

    # -- history ---------------------------------------------------------------------
    async def record_search(self, user: User, query: str, language: str, topic: str | None) -> None:
        if not user.history_enabled:
            return
        # Skip an identical query repeated within a minute (refresh, double submit, retries).
        last = await self.history.latest(user.id)
        if last and last.original_query == query[:500]:
            created = last.created_at if last.created_at.tzinfo else last.created_at.replace(tzinfo=UTC)
            if datetime.now(UTC) - created < DUPLICATE_WINDOW:
                return
        await self.history.add(
            SearchHistory(
                user_id=user.id, original_query=query[:500], language=language, detected_topic=(topic or None) and topic[:100]
            ),
            keep=self.settings.history_max_entries,
        )
        await self.session.commit()

    async def delete_history_entry(self, user: User, entry_id: int) -> None:
        if not await self.history.delete_one(user.id, entry_id):
            raise NotFoundError("History entry not found.")
        await self.session.commit()

    async def clear_history(self, user: User) -> int:
        n = await self.history.clear(user.id)
        await self.session.commit()
        return n

    # -- collections ---------------------------------------------------------------------
    async def list_collections(self, user: User) -> list[CollectionOut]:
        return [
            CollectionOut(id=c.id, name=c.name, created_at=c.created_at, item_count=n)
            for c, n in await self.collections.list_with_counts(user.id)
        ]

    async def create_collection(self, user: User, name: str) -> CollectionOut:
        if await self.collections.by_name(user.id, name):
            raise conflict("You already have a collection with this name.", "collection_exists")
        if await self.collections.count(user.id) >= self.settings.max_collections_per_user:
            raise conflict("You have reached the maximum number of collections.", "limit_reached")
        col = Collection(user_id=user.id, name=name)
        self.session.add(col)
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise conflict("You already have a collection with this name.", "collection_exists") from exc
        await self.session.refresh(col)
        return CollectionOut(id=col.id, name=col.name, created_at=col.created_at, item_count=0)

    async def _owned(self, user: User, collection_id: int) -> Collection:
        col = await self.collections.get_owned(user.id, collection_id)
        if col is None:
            raise NotFoundError("Collection not found.")
        return col

    async def get_collection(self, user: User, collection_id: int) -> CollectionDetail:
        col = await self._owned(user, collection_id)
        items = await self._with_resources(await self.collections.items(col.id))
        return CollectionDetail(id=col.id, name=col.name, created_at=col.created_at, items=items)

    async def delete_collection(self, user: User, collection_id: int) -> None:
        await self.session.delete(await self._owned(user, collection_id))
        await self.session.commit()

    async def add_collection_item(self, user: User, collection_id: int, ref: ResourceRef) -> SavedItemOut:
        col = await self._owned(user, collection_id)
        if await self.collections.find_item(col.id, ref.resource_type, ref.external_resource_id):
            raise conflict("This resource is already in the collection.", "already_in_collection")
        if await self.collections.item_count(col.id) >= self.settings.max_items_per_collection:
            raise conflict("This collection is full.", "limit_reached")
        resource = await self._resolve(ref)
        reference, meta = describe(resource)
        item = CollectionItem(
            collection_id=col.id,
            resource_type=resource.type,
            external_resource_id=resource.id,
            resource_reference=reference[:255],
            source_metadata=meta,
        )
        self.session.add(item)
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise conflict("This resource is already in the collection.", "already_in_collection") from exc
        await self.session.refresh(item)
        return SavedItemOut.model_validate(item).model_copy(update={"resource": resource})

    async def remove_collection_item(self, user: User, collection_id: int, item_id: int) -> None:
        col = await self._owned(user, collection_id)
        item = await self.collections.get_item(col.id, item_id)
        if item is None:
            raise NotFoundError("Item not found.")
        await self.session.delete(item)
        await self.session.commit()
