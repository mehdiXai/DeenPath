"""Contextual search pipeline: interpret → retrieve from UmmahAPI → normalize → rank."""

import logging

from app.schemas.search import (
    Interpretation,
    RankedDua,
    RankedHadith,
    RankedQuran,
    SearchResponse,
)
from app.services.ai_providers.base import CategoryHint
from app.services.ai_service import SearchInterpreter
from app.services.ranking import RankingContext, rank
from app.services.resource_service import ResourceService

logger = logging.getLogger(__name__)

RESULTS_PER_TYPE = 20


class SearchService:
    def __init__(self, interpreter: SearchInterpreter, resources: ResourceService):
        self.interpreter = interpreter
        self.resources = resources

    async def search(self, query: str, categories: list[CategoryHint]) -> SearchResponse:
        result = await self.interpreter.interpret(query, categories)
        intent = result.intent
        known = {c.slug: c for c in categories}
        dua_categories = [known[s].ummah_dua_category for s in intent.categories if known[s].ummah_dua_category]
        # Only English terms are sent upstream; transliterations are used for ranking bonuses only
        # (models sometimes get them wrong, e.g. "yawm" (day) for sleep).
        search_terms = intent.keywords_en[:3]
        clarify = intent.status == "needs_clarification" or not search_terms

        notices = []
        if result.ai_failed or result.source == "fallback":
            notices.append("ai_unavailable")
        if intent.status == "requires_scholar":
            notices.append("requires_scholar")

        response = SearchResponse(
            query=query,
            interpretation=Interpretation(
                source=result.source,
                language=intent.language,
                status=intent.status,
                intent=intent.intent,
                topic=intent.topic,
                categories=intent.categories,
                keywords=[] if clarify else search_terms,
                resource_types=intent.resource_types,
            ),
            notices=notices,
        )
        if clarify:
            response.notices.append("needs_clarification")
            return response

        grouped = await self.resources.retrieve(
            search_terms,
            dua_category=dua_categories[0] if dua_categories else None,
            # All three tabs are always shown, so all types are fetched; the AI's order only
            # decides the default tab and a small ranking bonus.
            types=("quran", "dua", "hadith"),
            limit=40,  # fetch wide, then rank and keep the best
        )
        ctx = RankingContext(intent=intent, dua_categories=frozenset(dua_categories))
        response.quran = [RankedQuran(resource=r, match=m) for r, m in rank(grouped.quran, ctx, RESULTS_PER_TYPE)]
        response.dua = [RankedDua(resource=r, match=m) for r, m in rank(grouped.dua, ctx, RESULTS_PER_TYPE)]
        response.hadith = [RankedHadith(resource=r, match=m) for r, m in rank(grouped.hadith, ctx, RESULTS_PER_TYPE)]
        response.unavailable = grouped.unavailable
        logger.info(
            "search source=%s status=%s results=%d/%d/%d",
            result.source,
            intent.status,
            len(response.quran),
            len(response.dua),
            len(response.hadith),
        )  # query text deliberately not logged
        return response
