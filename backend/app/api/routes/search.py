from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth_deps import get_optional_user
from app.api.deps import get_resource_service, get_search_service
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.database.session import get_db
from app.models import User
from app.repositories.category_repository import CategoryRepository
from app.schemas.search import SearchRequest, SearchResponse
from app.services.ai_providers.base import CategoryHint
from app.services.personal_service import PersonalService
from app.services.resource_service import ResourceService
from app.services.search_service import SearchService

router = APIRouter(prefix="/search", tags=["search"])


async def category_hints(db: AsyncSession) -> list[CategoryHint]:
    hints = []
    for c in await CategoryRepository(db).list_active():
        ordered = sorted(c.keywords, key=lambda k: k.position)
        hints.append(
            CategoryHint(
                slug=c.slug,
                name_en=c.name_en,
                name_ar=c.name_ar,
                keywords_en=[k.keyword for k in ordered if k.language == "en"],
                keywords_ar=[k.keyword for k in ordered if k.language == "ar"],
                resource_types=list(c.resource_types or []),
                ummah_dua_category=c.ummah_dua_category,
            )
        )
    return hints


@router.post("", response_model=SearchResponse)
@limiter.limit(lambda: get_settings().search_rate_limit)
async def search(
    request: Request,  # required by the rate limiter
    body: SearchRequest,
    db: AsyncSession = Depends(get_db),
    svc: SearchService = Depends(get_search_service),
    resources: ResourceService = Depends(get_resource_service),
    user: User | None = Depends(get_optional_user),
) -> SearchResponse:
    """Contextual search: the AI (or keyword fallback) interprets the request into search
    metadata; resources are then retrieved from UmmahAPI, normalized and ranked.
    Public; for signed-in users with history enabled, the query is added to their history."""
    response = await svc.search(body.query, await category_hints(db))
    if user is not None:
        i = response.interpretation
        await PersonalService(db, resources).record_search(user, body.query, i.language, i.topic)
    return response
