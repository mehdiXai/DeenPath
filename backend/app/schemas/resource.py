"""DeenPath's normalized resource format.

UmmahAPI responses differ between services (`results` vs `hadiths`, a single `translation`
vs a `translations{}` map, integer vs string ids). Everything is converted into these
models so the frontend depends on one stable contract.

No field here is ever filled by the AI: every value comes from an UmmahAPI response.
Optional fields stay `None` when the source does not provide them; nothing is invented.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, Field


class SourceInfo(BaseModel):
    provider: str = "UmmahAPI"
    name: str  # e.g. "Tanzil.net / quran.com", "Sahih al-Bukhari"
    attribution: str | None = None
    url: str | None = None


class SurahInfo(BaseModel):
    number: int
    name_en: str
    name_ar: str | None = None
    name_translation: str | None = None


class QuranResource(BaseModel):
    type: Literal["quran"] = "quran"
    id: str  # verse key, e.g. "2:255"
    verse_key: str
    surah: SurahInfo
    ayah: int
    arabic: str
    transliteration: str | None = None
    translation: str | None = None
    translation_source: str | None = None  # display name, e.g. "Saheeh International"
    audio_url: str | None = None
    reference: str
    source: SourceInfo


class DuaCategoryInfo(BaseModel):
    id: str
    name: str | None = None


class DuaResource(BaseModel):
    type: Literal["dua"] = "dua"
    id: str
    title: str
    category: DuaCategoryInfo | None = None
    arabic: str | None = None
    transliteration: str | None = None
    translation: str | None = None
    source_text: str | None = None  # UmmahAPI "source" field, shown verbatim
    reference: str | None = None  # UmmahAPI "reference" field, shown verbatim
    repeat: int | None = None
    authenticity_note: str | None = None
    audio_url: str | None = None
    source: SourceInfo


class HadithCollectionInfo(BaseModel):
    key: str
    name: str
    name_ar: str | None = None


class HadithResource(BaseModel):
    type: Literal["hadith"] = "hadith"
    id: str  # e.g. "bukhari-923"
    collection: HadithCollectionInfo
    number: int
    arabic: str | None = None
    english: str | None = None
    grade: str | None = None  # only when provided by the source
    reference: str
    source: SourceInfo


Resource = Annotated[QuranResource | DuaResource | HadithResource, Field(discriminator="type")]


# --- API response wrappers ------------------------------------------------------------


class Navigation(BaseModel):
    """Previous / next resource ids (Quran: adjacent ayahs across surahs; hadith: adjacent numbers)."""

    prev: str | None = None
    next: str | None = None


class ResourceDetail(BaseModel):
    resource: Resource
    navigation: Navigation | None = None


class RelatedResources(BaseModel):
    # adjacent_verses | same_category | same_collection | none
    relation: str
    items: list[Resource]


class DailyResources(BaseModel):
    date: str  # UTC date the selection belongs to
    quran: QuranResource | None = None
    dua: DuaResource | None = None
    hadith: HadithResource | None = None


class TafsirInfo(BaseModel):
    key: str
    name: str
    language: str | None = None  # "english" / "arabic", as provided
    author: str | None = None


class TafsirText(BaseModel):
    verse_key: str
    tafsir: TafsirInfo
    text: str


class GroupedResources(BaseModel):
    quran: list[QuranResource] = []
    dua: list[DuaResource] = []
    hadith: list[HadithResource] = []
    # resource types whose retrieval failed (shown as an error, never silently empty)
    unavailable: list[str] = []
