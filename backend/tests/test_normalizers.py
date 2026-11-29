"""Normalizers are fed payloads shaped exactly like real UmmahAPI responses (docs/api-integration.md)."""

from app.services.normalizers import (
    normalize_dua,
    normalize_hadith,
    normalize_quran_search_hit,
    normalize_quran_verse,
)


def test_quran_verse_uses_sahih_international_and_ayah_audio():
    r = normalize_quran_verse(
        {
            "surah": {"number": 2, "name_arabic": "البقرة", "name_english": "Al-Baqarah", "name_translation": "The Cow"},
            "verse": {
                "verse_key": "2:255",
                "ayah": 255,
                "arabic": "ٱللَّهُ",
                "transliteration": "Allahu",
                "translations": {"sahih_international": "Allah", "pickthall": "Allah!"},
            },
            "audio": [{"reciter_id": 1, "ayah_audio": "https://everyayah.com/data/Alafasy_128kbps/002255.mp3"}],
        }
    )
    assert r.id == "2:255" and r.surah.name_ar == "البقرة"
    assert r.translation == "Allah" and r.translation_source == "Saheeh International"
    assert r.audio_url.endswith("002255.mp3")
    assert r.reference == "Al-Baqarah 2:255"


def test_quran_missing_translation_is_not_invented():
    r = normalize_quran_verse(
        {
            "surah": {"number": 1, "name_english": "Al-Fatihah"},
            "verse": {"verse_key": "1:1", "ayah": 1, "arabic": "بِسْمِ", "translations": {}},
        }
    )
    assert r.translation is None and r.translation_source is None and r.audio_url is None


def test_quran_search_hit_enriched_with_surah_metadata():
    r = normalize_quran_search_hit(
        {
            "verse_key": "2:45",
            "surah_number": 2,
            "surah_name": "Al-Baqarah",
            "ayah": 45,
            "arabic": "وَٱسْتَعِينُوا۟",
            "translation": "And seek help through patience",
            "translation_source": "sahih_international",
        },
        {2: {"name_arabic": "البقرة", "name_translation": "The Cow"}},
    )
    assert r.surah.name_ar == "البقرة" and r.translation_source == "Saheeh International"


def test_dua_keeps_source_and_reference_verbatim_and_handles_nulls():
    r = normalize_dua(
        {
            "id": 5,
            "category": "evening",
            "title": "Evening Protection",
            "arabic": "أَعُوذُ",
            "translation": "I seek refuge",
            "source": "Sahih Muslim 4:2081",
            "reference": "Sahih Muslim 2709",
            "repeat": 3,
            "authenticity_note": None,
            "category_info": {"id": "evening", "name": "Evening Adhkar"},
        }
    )
    assert r.id == "5" and r.source_text == "Sahih Muslim 4:2081" and r.reference == "Sahih Muslim 2709"
    assert r.category.name == "Evening Adhkar" and r.authenticity_note is None and r.audio_url is None


def test_hadith_grade_only_when_provided():
    r = normalize_hadith(
        {
            "id": "dehlawi-40",
            "collection": "dehlawi",
            "collection_name": "Shah Waliullah's 40 Hadith",
            "hadithnumber": 40,
            "arabic": "الْمَجَالِسُ",
            "english": "Meetings are under trust",
            "grade": None,
        }
    )
    assert r.grade is None and r.reference == "Shah Waliullah's 40 Hadith 40"
    assert r.collection.name_ar == "الأربعون لولي الله الدهلوي"
    assert normalize_hadith({"collection": "bukhari", "hadithnumber": "923", "grade": "Sahih"}).id == "bukhari-923"
