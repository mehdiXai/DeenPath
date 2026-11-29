"""Favorites, search history and collections — all require authentication and are scoped to the user."""

from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth_deps import get_current_user
from app.api.deps import get_resource_service
from app.database.session import get_db
from app.models import User
from app.schemas.personal import (
    CollectionCreate,
    CollectionDetail,
    CollectionOut,
    FavoriteKey,
    HistoryOut,
    HistoryPage,
    ResourceRef,
    SavedItemOut,
)
from app.services.personal_service import PersonalService
from app.services.resource_service import ResourceService


def ID():  # noqa: N802 - a fresh Path() per parameter (a shared instance gets bound to one name)
    return Path(ge=1, le=2**31 - 1)


def get_service(
    db: AsyncSession = Depends(get_db), resources: ResourceService = Depends(get_resource_service)
) -> PersonalService:
    return PersonalService(db, resources)


def no_content() -> Response:
    return Response(status_code=status.HTTP_204_NO_CONTENT)


favorites = APIRouter(prefix="/favorites", tags=["favorites"])


@favorites.get("", response_model=list[SavedItemOut])
async def list_favorites(
    resource_type: str | None = Query(None, pattern="^(quran|dua|hadith)$"),
    user: User = Depends(get_current_user),
    svc: PersonalService = Depends(get_service),
):
    """Saved resources with their live content (fetched from UmmahAPI, cached)."""
    return await svc.list_favorites(user, resource_type)


@favorites.get("/keys", response_model=list[FavoriteKey])
async def favorite_keys(user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)):
    """Lightweight list used by the UI to show which resources are already saved."""
    return [
        FavoriteKey(id=f.id, resource_type=f.resource_type, external_resource_id=f.external_resource_id)
        for f in await svc.favorite_keys(user)
    ]


@favorites.post("", response_model=SavedItemOut, status_code=status.HTTP_201_CREATED)
async def add_favorite(body: ResourceRef, user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)):
    return await svc.add_favorite(user, body)


@favorites.delete("/{favorite_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_favorite(
    favorite_id: int = ID(), user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)
) -> Response:
    await svc.remove_favorite(user, favorite_id)
    return no_content()


history = APIRouter(prefix="/history", tags=["history"])


@history.get("", response_model=HistoryPage)
async def list_history(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0, le=10_000),
    user: User = Depends(get_current_user),
    svc: PersonalService = Depends(get_service),
):
    items, total = await svc.history.page(user.id, limit, offset)
    return HistoryPage(items=[HistoryOut.model_validate(i) for i in items], total=total)


@history.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_history_entry(
    entry_id: int = ID(), user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)
) -> Response:
    await svc.delete_history_entry(user, entry_id)
    return no_content()


@history.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def clear_history(user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)) -> Response:
    await svc.clear_history(user)
    return no_content()


collections = APIRouter(prefix="/collections", tags=["collections"])


@collections.get("", response_model=list[CollectionOut])
async def list_collections(user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)):
    return await svc.list_collections(user)


@collections.post("", response_model=CollectionOut, status_code=status.HTTP_201_CREATED)
async def create_collection(
    body: CollectionCreate, user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)
):
    return await svc.create_collection(user, body.name)


@collections.get("/{collection_id}", response_model=CollectionDetail)
async def get_collection(
    collection_id: int = ID(), user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)
):
    return await svc.get_collection(user, collection_id)


@collections.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection(
    collection_id: int = ID(), user: User = Depends(get_current_user), svc: PersonalService = Depends(get_service)
) -> Response:
    await svc.delete_collection(user, collection_id)
    return no_content()


@collections.post("/{collection_id}/items", response_model=SavedItemOut, status_code=status.HTTP_201_CREATED)
async def add_collection_item(
    body: ResourceRef,
    collection_id: int = ID(),
    user: User = Depends(get_current_user),
    svc: PersonalService = Depends(get_service),
):
    return await svc.add_collection_item(user, collection_id, body)


@collections.delete("/{collection_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_collection_item(
    collection_id: int = ID(),
    item_id: int = ID(),
    user: User = Depends(get_current_user),
    svc: PersonalService = Depends(get_service),
) -> Response:
    await svc.remove_collection_item(user, collection_id, item_id)
    return no_content()
