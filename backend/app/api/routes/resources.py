from fastapi import APIRouter, Depends, Path, Response

from app.api.deps import get_resource_service
from app.schemas.resource import (
    DailyResources,
    RelatedResources,
    Resource,
    ResourceDetail,
    TafsirInfo,
    TafsirText,
)
from app.services.resource_service import ResourceService

router = APIRouter(prefix="/resources", tags=["resources"])


def TYPE():  # noqa: N802 - fresh Path() per parameter
    return Path(pattern=r"^(quran|dua|hadith)$")


def ID():  # noqa: N802
    return Path(min_length=1, max_length=40)


# Public data: let browsers/CDNs cache briefly. Daily data changes at UTC midnight.
PUBLIC_CACHE = "public, max-age=3600"


@router.get("/daily", response_model=DailyResources)
async def daily(response: Response, svc: ResourceService = Depends(get_resource_service)):
    """A random verse, dua and hadith, chosen once per UTC day (via UmmahAPI /random)."""
    response.headers["Cache-Control"] = "public, max-age=600"
    return await svc.daily()


@router.get("/featured", response_model=list[Resource])
async def featured(response: Response, svc: ResourceService = Depends(get_resource_service)):
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return await svc.featured()


@router.get("/tafsirs", response_model=list[TafsirInfo])
async def tafsirs(svc: ResourceService = Depends(get_resource_service)):
    return await svc.tafsirs()


@router.get("/quran/{verse_key}/tafsir/{tafsir_key}", response_model=TafsirText)
async def tafsir(
    response: Response,
    verse_key: str = Path(max_length=7),
    tafsir_key: str = Path(max_length=30),
    svc: ResourceService = Depends(get_resource_service),
):
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return await svc.tafsir(verse_key, tafsir_key)


@router.get("/related/{resource_type}/{resource_id}", response_model=RelatedResources)
async def related(
    response: Response,
    resource_type: str = TYPE(),
    resource_id: str = ID(),
    svc: ResourceService = Depends(get_resource_service),
):
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return await svc.related(resource_type, resource_id)


@router.get("/{resource_type}/{resource_id}", response_model=ResourceDetail)
async def get_resource(
    response: Response,
    resource_type: str = TYPE(),
    resource_id: str = ID(),
    svc: ResourceService = Depends(get_resource_service),
):
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return await svc.detail(resource_type, resource_id)
