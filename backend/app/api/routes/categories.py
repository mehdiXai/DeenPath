from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_resource_service
from app.core.errors import AppError
from app.database.session import get_db
from app.repositories.category_repository import CategoryRepository
from app.schemas.category import CategoryOut
from app.schemas.resource import GroupedResources
from app.services.resource_service import ResourceService

router = APIRouter(prefix="/categories", tags=["categories"])


def get_repo(db: AsyncSession = Depends(get_db)) -> CategoryRepository:
    return CategoryRepository(db)


@router.get("", response_model=list[CategoryOut])
async def list_categories(repo: CategoryRepository = Depends(get_repo)) -> list[CategoryOut]:
    """All active discovery categories (bilingual), ordered for display."""
    return [CategoryOut.from_model(c) for c in await repo.list_active()]


@router.get("/{slug}", response_model=CategoryOut)
async def get_category(
    slug: str = Path(pattern=r"^[a-z0-9-]{1,50}$"),
    repo: CategoryRepository = Depends(get_repo),
) -> CategoryOut:
    category = await repo.get_by_slug(slug)
    if category is None:
        raise AppError("Category not found.", code="not_found", status_code=status.HTTP_404_NOT_FOUND)
    return CategoryOut.from_model(category)


@router.get("/{slug}/resources", response_model=GroupedResources)
async def category_resources(
    slug: str = Path(pattern=r"^[a-z0-9-]{1,50}$"),
    repo: CategoryRepository = Depends(get_repo),
    svc: ResourceService = Depends(get_resource_service),
) -> GroupedResources:
    """Real UmmahAPI resources for a category, retrieved with its English keywords
    (UmmahAPI search does not support Arabic) and its mapped dua category, if any."""
    category = await repo.get_by_slug(slug)
    if category is None:
        raise AppError("Category not found.", code="not_found", status_code=status.HTTP_404_NOT_FOUND)
    keywords = [k.keyword for k in sorted(category.keywords, key=lambda k: k.position) if k.language == "en"]
    return await svc.retrieve(
        keywords,
        dua_category=category.ummah_dua_category,
        types=tuple(category.resource_types or ("quran", "dua", "hadith")),
    )
