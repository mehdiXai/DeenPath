"""Convert raw UmmahAPI `data` payloads into DeenPath's normalized resources.

Field names below were taken from real responses (see docs/api-integration.md).
Every accessor tolerates missing/null fields; nothing is invented to fill gaps.
"""

from typing import Any

from app.schemas.resource import (
    DuaCategoryInfo,
    DuaResource,
    HadithCollectionInfo,
    HadithResource,
    QuranResource,
    SourceInfo,
    SurahInfo,
)

QURAN_ATTRIBUTION = "Quran text from Tanzil.net (CC BY 3.0). Translations via quran.com."
HADITH_ATTRIBUTION = "fawazahmed0/hadith-api (via jsDelivr CDN)"
DEFAULT_TRANSLATION = "sahih_international"

TRANSLATION_NAMES = {
    "sahih_international": "Saheeh International",
    "pickthall": "Pickthall",
    "yusuf_ali": "Yusuf Ali",
}

# Arabic collection names exactly as returned by GET /api/hadith/collections.
HADITH_COLLECTIONS_AR = {
    "bukhari": "صحيح البخاري",
    "muslim": "صحيح مسلم",
    "abudawud": "سنن أبي داود",
    "tirmidhi": "جامع الترمذي",
    "ibnmajah": "سنن ابن ماجه",
    "nasai": "سنن النسائي",
    "malik": "موطأ مالك",
    "nawawi": "الأربعون النووية",
    "qudsi": "الأحاديث القدسية",
    "dehlawi": "الأربعون لولي الله الدهلوي",
}


def _str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _int(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def translation_name(key: str | None) -> str | None:
    if not key:
        return None
    return TRANSLATION_NAMES.get(key, key.replace("_", " ").title())


def quran_source() -> SourceInfo:
    return SourceInfo(name="Tanzil.net / quran.com", attribution=QURAN_ATTRIBUTION)


def _ayah_audio(audio: Any) -> str | None:
    """First reciter's per-ayah audio, if the response includes one."""
    if isinstance(audio, list):
        for item in audio:
            if isinstance(item, dict) and _str(item.get("ayah_audio")):
                return _str(item["ayah_audio"])
    return None


def normalize_quran_verse(data: dict) -> QuranResource:
    """For /api/quran/random and /api/quran/surah/{s}/ayah/{a} (`data` = {surah, verse, audio?})."""
    surah = data.get("surah") or {}
    verse = data.get("verse") or {}
    translations = verse.get("translations") or {}
    translation = _str(translations.get(DEFAULT_TRANSLATION))
    surah_info = SurahInfo(
        number=_int(surah.get("number")) or 0,
        name_en=_str(surah.get("name_english")) or "",
        name_ar=_str(surah.get("name_arabic")),
        name_translation=_str(surah.get("name_translation")),
    )
    ayah = _int(verse.get("ayah")) or 0
    verse_key = _str(verse.get("verse_key")) or f"{surah_info.number}:{ayah}"
    return QuranResource(
        id=verse_key,
        verse_key=verse_key,
        surah=surah_info,
        ayah=ayah,
        arabic=_str(verse.get("arabic")) or "",
        transliteration=_str(verse.get("transliteration")),
        translation=translation,
        translation_source=translation_name(DEFAULT_TRANSLATION) if translation else None,
        audio_url=_ayah_audio(data.get("audio")),
        reference=f"{surah_info.name_en} {verse_key}".strip(),
        source=quran_source(),
    )


def normalize_quran_search_hit(hit: dict, surahs: dict[int, dict] | None = None) -> QuranResource:
    """For items of /api/quran/search `data.results`. Search hits only carry the English surah
    name, so the Arabic name is filled in from the (cached) /api/quran/surahs list when available."""
    number = _int(hit.get("surah_number")) or 0
    meta = (surahs or {}).get(number, {})
    ayah = _int(hit.get("ayah")) or 0
    verse_key = _str(hit.get("verse_key")) or f"{number}:{ayah}"
    translation = _str(hit.get("translation"))
    name_en = _str(hit.get("surah_name")) or _str(meta.get("name_english")) or ""
    return QuranResource(
        id=verse_key,
        verse_key=verse_key,
        surah=SurahInfo(
            number=number,
            name_en=name_en,
            name_ar=_str(meta.get("name_arabic")),
            name_translation=_str(meta.get("name_translation")),
        ),
        ayah=ayah,
        arabic=_str(hit.get("arabic")) or "",
        transliteration=_str(hit.get("transliteration")),
        translation=translation,
        translation_source=translation_name(_str(hit.get("translation_source"))) if translation else None,
        reference=f"{name_en} {verse_key}".strip(),
        source=quran_source(),
    )


def normalize_dua(item: dict) -> DuaResource:
    """For /api/duas/{id}, /api/duas/random, and items of search/category listings."""
    cat_info = item.get("category_info") or {}
    cat_id = _str(item.get("category"))
    return DuaResource(
        id=str(item.get("id")),
        title=_str(item.get("title")) or "",
        category=DuaCategoryInfo(id=cat_id, name=_str(cat_info.get("name"))) if cat_id else None,
        arabic=_str(item.get("arabic")),
        transliteration=_str(item.get("transliteration")),
        translation=_str(item.get("translation")),
        source_text=_str(item.get("source")),
        reference=_str(item.get("reference")),
        repeat=_int(item.get("repeat")),
        authenticity_note=_str(item.get("authenticity_note")),
        audio_url=None,  # verified: UmmahAPI dua responses contain no audio field
        source=SourceInfo(name="UmmahAPI Duas"),
    )


def normalize_hadith(item: dict) -> HadithResource:
    """For /api/hadith/{collection}/{number}, /api/hadith/random and search `data.hadiths` items."""
    key = _str(item.get("collection")) or ""
    name = _str(item.get("collection_name")) or key
    number = _int(item.get("hadithnumber")) or 0
    return HadithResource(
        id=_str(item.get("id")) or f"{key}-{number}",
        collection=HadithCollectionInfo(key=key, name=name, name_ar=HADITH_COLLECTIONS_AR.get(key)),
        number=number,
        arabic=_str(item.get("arabic")),
        english=_str(item.get("english")),
        grade=_str(item.get("grade")),
        reference=f"{name} {number}",
        source=SourceInfo(name=name, attribution=HADITH_ATTRIBUTION),
    )
