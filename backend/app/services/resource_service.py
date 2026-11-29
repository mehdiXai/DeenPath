"""Resource retrieval on top of UmmahClient: normalized single resources, navigation,
related resources, daily discovery, featured items, tafsir and keyword-based retrieval.

Nothing here generates content: every resource comes from an UmmahAPI response.
"""

import asyncio
import logging
import re
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, time, timedelta

from app.core.errors import AppError, NotFoundError
from app.schemas.resource import (
    DailyResources,
    DuaResource,
    GroupedResources,
    HadithResource,
    Navigation,
    QuranResource,
    RelatedResources,
    ResourceDetail,
    TafsirInfo,
    TafsirText,
)
from app.services.normalizers import (
    normalize_dua,
    normalize_hadith,
    normalize_quran_search_hit,
    normalize_quran_verse,
)
from app.services.ummah_service import UmmahClient

logger = logging.getLogger(__name__)

QURAN_ID = re.compile(r"^(\d{1,3}):(\d{1,3})$")
HADITH_ID = re.compile(r"^([a-z]{2,20})-(\d{1,6})$")
DUA_ID = re.compile(r"^\d{1,6}$")

# Editorial selection of widely known references (content itself is fetched live).
FEATURED = [("quran", "2:255"), ("dua", "19"), ("hadith", "nawawi-1")]

PER_TYPE_LIMIT = 10


def _not_found() -> NotFoundError:
    return NotFoundError("Resource not found.")


def parse_quran_id(resource_id: str) -> tuple[int, int]:
    m = QURAN_ID.match(resource_id)
    if not m or not (1 <= int(m[1]) <= 114) or int(m[2]) < 1:
        raise _not_found()
    return int(m[1]), int(m[2])


def parse_hadith_id(resource_id: str) -> tuple[str, int]:
    m = HADITH_ID.match(resource_id)
    if not m or int(m[2]) < 1:
        raise _not_found()
    return m[1], int(m[2])


def _dedupe(items: list, limit: int) -> list:
    seen, out = set(), []
    for item in items:
        if item.id not in seen:
            seen.add(item.id)
            out.append(item)
    return out[:limit]


class ResourceService:
    def __init__(self, ummah: UmmahClient):
        self.ummah = ummah
        self._daily_lock = asyncio.Lock()

    # -- metadata --------------------------------------------------------------
    async def surah_map(self) -> dict[int, dict]:
        return {s["number"]: s for s in await self.ummah.surahs() if isinstance(s.get("number"), int)}

    async def collection_map(self) -> dict[str, dict]:
        return {c["key"]: c for c in await self.ummah.hadith_collections() if c.get("key")}

    # -- single resources ------------------------------------------------------
    async def get_quran(self, resource_id: str) -> QuranResource:
        surah, ayah = parse_quran_id(resource_id)
        return normalize_quran_verse(await self.ummah.ayah(surah, ayah))

    async def get_dua(self, resource_id: str) -> DuaResource:
        if not DUA_ID.match(resource_id):
            raise _not_found()
        return normalize_dua(await self.ummah.dua(int(resource_id)))

    async def get_hadith(self, resource_id: str) -> HadithResource:
        collection, number = parse_hadith_id(resource_id)
        return normalize_hadith(await self.ummah.hadith(collection, number))

    async def get(self, resource_type: str, resource_id: str):
        getter = {"quran": self.get_quran, "dua": self.get_dua, "hadith": self.get_hadith}.get(resource_type)
        if getter is None:
            raise _not_found()
        return await getter(resource_id)

    async def detail(self, resource_type: str, resource_id: str) -> ResourceDetail:
        resource = await self.get(resource_type, resource_id)
        return ResourceDetail(resource=resource, navigation=await self.navigation(resource))

    # -- navigation ------------------------------------------------------------
    async def navigation(self, resource) -> Navigation | None:
        if resource.type == "quran":
            surahs = await self.surah_map()
            s, a = resource.surah.number, resource.ayah
            count = lambda n: int(surahs.get(n, {}).get("verses_count") or 0)  # noqa: E731
            prev = f"{s}:{a - 1}" if a > 1 else (f"{s - 1}:{count(s - 1)}" if s > 1 and count(s - 1) else None)
            nxt = f"{s}:{a + 1}" if a < count(s) else (f"{s + 1}:1" if s < 114 else None)
            return Navigation(prev=prev, next=nxt)
        if resource.type == "hadith":
            total = int((await self.collection_map()).get(resource.collection.key, {}).get("total_hadiths") or 0)
            n, key = resource.number, resource.collection.key
            # Hadith numbering can have gaps; a missing neighbour simply shows "not found".
            return Navigation(prev=f"{key}-{n - 1}" if n > 1 else None, next=f"{key}-{n + 1}" if n < total else None)
        return None

    # -- related ---------------------------------------------------------------
    async def related(self, resource_type: str, resource_id: str) -> RelatedResources:
        resource = await self.get(resource_type, resource_id)
        if resource.type == "dua" and resource.category:
            others = [normalize_dua(d) for d in await self.ummah.duas_by_category(resource.category.id)]
            return RelatedResources(relation="same_category", items=[d for d in others if d.id != resource.id][:4])
        nav = await self.navigation(resource)
        ids = [i for i in (nav.prev, nav.next) if i] if nav else []
        relation = "adjacent_verses" if resource.type == "quran" else "same_collection"
        found = await asyncio.gather(*(self.get(resource.type, i) for i in ids), return_exceptions=True)
        items = [r for r in found if not isinstance(r, BaseException)]
        return RelatedResources(relation=relation if items else "none", items=items)

    # -- daily & featured ------------------------------------------------------
    async def daily(self, now: datetime | None = None) -> DailyResources:
        now = now or datetime.now(UTC)
        day = now.date().isoformat()
        expires = datetime.combine(now.date() + timedelta(days=1), time.min, tzinfo=UTC)
        async with self._daily_lock:  # avoid two concurrent "random" picks for the same day
            results = await asyncio.gather(
                *(self.ummah.random(k, day=day, expires_at=expires) for k in ("quran", "dua", "hadith")),
                return_exceptions=True,
            )
        normalizers = (normalize_quran_verse, normalize_dua, normalize_hadith)
        values = []
        for raw, normalize in zip(results, normalizers, strict=True):
            if isinstance(raw, BaseException):
                logger.warning("Daily resource unavailable: %s", raw)
                values.append(None)
            else:
                values.append(normalize(raw))
        return DailyResources(date=day, quran=values[0], dua=values[1], hadith=values[2])

    async def featured(self) -> list:
        found = await asyncio.gather(*(self.get(t, i) for t, i in FEATURED), return_exceptions=True)
        return [r for r in found if not isinstance(r, BaseException)]

    # -- tafsir ----------------------------------------------------------------
    async def tafsirs(self) -> list[TafsirInfo]:
        return [
            TafsirInfo(key=t["key"], name=t.get("name") or t["key"], language=t.get("language"), author=t.get("author"))
            for t in await self.ummah.tafsirs()
            if t.get("key")
        ]

    async def tafsir(self, verse_key: str, tafsir_key: str) -> TafsirText:
        surah, ayah = parse_quran_id(verse_key)
        if not re.fullmatch(r"[a-z_]{2,30}", tafsir_key):
            raise _not_found()
        data = await self.ummah.tafsir(tafsir_key, surah, ayah)
        t = data["tafsir"]
        text = (t.get("text") or "").strip()
        if not text:
            raise NotFoundError("No tafsir text is available for this verse.")
        info = TafsirInfo(
            key=t.get("key") or tafsir_key, name=t.get("name") or tafsir_key, language=t.get("language"), author=t.get("author")
        )
        return TafsirText(verse_key=data.get("verse_key") or verse_key, tafsir=info, text=text)

    # -- keyword retrieval (categories now, contextual search in Phase 4) --------
    async def retrieve(
        self,
        keywords: list[str],
        *,
        dua_category: str | None = None,
        types: tuple[str, ...] = ("quran", "dua", "hadith"),
        limit: int = PER_TYPE_LIMIT,
        max_keywords: int = 3,
    ) -> GroupedResources:
        """Query UmmahAPI with English/transliterated keywords (Arabic search is not supported
        upstream — see docs/api-integration.md) and return normalized, de-duplicated results."""
        keywords = [k for k in dict.fromkeys(k.strip() for k in keywords) if k][:max_keywords]
        per_call = min(limit, 25)

        async def quran() -> list:
            surahs = await self.surah_map()
            hits = await self._gather_keywords(lambda k: self.ummah.search_quran(k, per_call), keywords)
            return [normalize_quran_search_hit(h, surahs) for h in hits]

        async def dua() -> list:
            raw = await self.ummah.duas_by_category(dua_category) if dua_category else []
            raw += await self._gather_keywords(self.ummah.search_duas, keywords[:2])
            return [normalize_dua(d) for d in raw]

        async def hadith() -> list:
            hits = await self._gather_keywords(lambda k: self.ummah.search_hadith(k, min(per_call, 15)), keywords[:2])
            return [normalize_hadith(h) for h in hits]

        jobs = {"quran": quran, "dua": dua, "hadith": hadith}
        selected = [t for t in ("quran", "dua", "hadith") if t in types]
        results = await asyncio.gather(*(jobs[t]() for t in selected), return_exceptions=True)
        grouped = GroupedResources()
        for t, result in zip(selected, results, strict=True):
            if isinstance(result, BaseException):
                if not isinstance(result, AppError):
                    logger.exception("Unexpected retrieval error for %s", t, exc_info=result)
                grouped.unavailable.append(t)
            else:
                setattr(grouped, t, _dedupe(result, limit))
        return grouped

    @staticmethod
    async def _gather_keywords(fetch: Callable[[str], Awaitable[list[dict]]], keywords: list[str]) -> list[dict]:
        """Run one search per keyword concurrently. Fails only if *every* keyword failed."""
        if not keywords:
            return []
        results = await asyncio.gather(*(fetch(k) for k in keywords), return_exceptions=True)
        ok = [r for r in results if not isinstance(r, BaseException)]
        if not ok:
            raise next(r for r in results if isinstance(r, BaseException))
        return [item for batch in ok for item in batch]
