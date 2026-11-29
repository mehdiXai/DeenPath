"""Small, deterministic text helpers for Arabic/English matching (no AI involved)."""

import re
import unicodedata

ARABIC_CHARS = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
LATIN_CHARS = re.compile(r"[A-Za-z]")
ARABIC_DIACRITICS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")  # harakat, Quranic marks, tatweel
CONTROL_CHARS = re.compile("[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069]")
WORD = re.compile(r"[\w']+", re.UNICODE)

# Common Arabic proclitics, longest first ("وبال" = "and with the").
ARABIC_PREFIXES = ("وبال", "وال", "بال", "كال", "فال", "لل", "ال", "و", "ب", "ل", "ف")

EN_STOPWORDS = {
    "a",
    "about",
    "after",
    "an",
    "and",
    "any",
    "are",
    "as",
    "at",
    "be",
    "before",
    "can",
    "could",
    "do",
    "does",
    "for",
    "from",
    "give",
    "help",
    "how",
    "i",
    "i'm",
    "im",
    "in",
    "into",
    "is",
    "it",
    "learn",
    "looking",
    "me",
    "more",
    "my",
    "need",
    "of",
    "on",
    "or",
    "please",
    "read",
    "say",
    "search",
    "should",
    "show",
    "some",
    "tell",
    "that",
    "the",
    "there",
    "this",
    "to",
    "tomorrow",
    "today",
    "towards",
    "want",
    "what",
    "when",
    "which",
    "while",
    "who",
    "with",
    "would",
    "you",
    "your",
    "am",
    "find",
    "know",
    "something",
    "things",
    "islam",
    "islamic",
    "muslim",
    "quran",
    "quranic",
    "verse",
    "verses",
    "ayah",
    "ayat",
    "hadith",
    "hadiths",
    "dua",
    "duas",
    "supplication",
    "supplications",
    "allah",
    "god",
    "resources",
    "resource",
}


def clean_query(text: str) -> str:
    """Strip control/bidi-override characters and collapse whitespace (user input sanitation)."""
    text = unicodedata.normalize("NFC", CONTROL_CHARS.sub(" ", text))
    return re.sub(r"\s+", " ", text).strip()


def detect_language(text: str) -> str:
    """'ar' if the text is mostly Arabic script, otherwise 'en'."""
    arabic = len(ARABIC_CHARS.findall(text))
    latin = len(LATIN_CHARS.findall(text))
    return "ar" if arabic > latin else "en"


def normalize_arabic(text: str) -> str:
    """Matching-only normalization (never used to display religious text)."""
    text = ARABIC_DIACRITICS.sub("", text)
    text = re.sub("[إأآٱ]", "ا", text)
    return text.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")


def arabic_stems(word: str) -> set[str]:
    """The word plus versions with one common proclitic removed (keeps >= 2 letters)."""
    word = normalize_arabic(word)
    forms = {word}
    for prefix in ARABIC_PREFIXES:
        if word.startswith(prefix) and len(word) - len(prefix) >= 2:
            forms.add(word[len(prefix) :])
    return forms


def tokens(text: str) -> list[str]:
    return [t.lower() for t in WORD.findall(text)]


def english_content_words(text: str) -> list[str]:
    seen: dict[str, None] = {}
    for t in tokens(text):
        if len(t) > 2 and t not in EN_STOPWORDS and not t.isdigit() and LATIN_CHARS.search(t):
            seen.setdefault(t, None)
    return list(seen)


def contains_term(haystack: str, term: str) -> bool:
    """Whole-word (or whole-phrase) case-insensitive match; avoids 'trip' matching 'stripped'."""
    if not term or not haystack:
        return False
    return re.search(rf"(?<![\w]){re.escape(term.lower())}(?![\w])", haystack.lower()) is not None
