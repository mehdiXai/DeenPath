"""UmmahAPI response bodies shaped exactly like the verified live responses (docs/api-integration.md)."""


def ok(service: str, data) -> dict:
    return {"success": True, "service": service, "data": data, "timestamp": "2026-11-29T00:00:00Z"}


def error(message: str = "Not found") -> dict:
    return {"success": False, "error": message, "message": message}


SURAHS = ok(
    "quran-surahs",
    {
        "total": 3,
        "surahs": [
            {
                "number": 1,
                "name_arabic": "الفاتحة",
                "name_english": "Al-Fatihah",
                "name_translation": "The Opener",
                "verses_count": 7,
            },
            {
                "number": 2,
                "name_arabic": "البقرة",
                "name_english": "Al-Baqarah",
                "name_translation": "The Cow",
                "verses_count": 286,
            },
            {"number": 114, "name_arabic": "الناس", "name_english": "An-Nas", "name_translation": "Mankind", "verses_count": 6},
        ],
    },
)


def ayah(surah: int, number: int, name="Al-Baqarah", name_ar="البقرة") -> dict:
    return ok(
        "quran-ayah",
        {
            "surah": {"number": surah, "name_arabic": name_ar, "name_english": name, "name_translation": "The Cow"},
            "verse": {
                "verse_key": f"{surah}:{number}",
                "ayah": number,
                "arabic": f"نص {surah}:{number}",
                "transliteration": "translit",
                "translations": {"sahih_international": f"Translation {surah}:{number}"},
            },
            "audio": [{"reciter_id": 1, "ayah_audio": f"https://everyayah.com/data/Alafasy_128kbps/{surah:03d}{number:03d}.mp3"}],
        },
    )


def dua(dua_id: int, category="travel", title="Travel Dua") -> dict:
    return {
        "id": dua_id,
        "category": category,
        "title": title,
        "arabic": "سُبْحَانَ",
        "transliteration": "Subhana",
        "translation": "Glory be",
        "source": "Quran 43:13-14",
        "reference": "Sahih Muslim 1342",
        "repeat": 1,
        "authenticity_note": None,
        "same_as": None,
    }


def hadith(collection="bukhari", number=1, name="Sahih al-Bukhari", grade=None) -> dict:
    return {
        "id": f"{collection}-{number}",
        "collection": collection,
        "collection_name": name,
        "hadithnumber": number,
        "arabic": "حَدَّثَنَا",
        "english": "Narrated ...",
        "grade": grade,
    }


COLLECTIONS = ok(
    "hadith-collections",
    {
        "collections": [
            {"key": "bukhari", "name": "Sahih al-Bukhari", "arabic_name": "صحيح البخاري", "total_hadiths": 7580},
            {"key": "nawawi", "name": "Nawawi's 40 Hadith", "arabic_name": "الأربعون النووية", "total_hadiths": 42},
        ]
    },
)
