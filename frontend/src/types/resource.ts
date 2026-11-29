/** Mirrors backend/app/schemas/resource.py — the single normalized resource contract. */
export type ResourceType = 'quran' | 'dua' | 'hadith'

export interface SourceInfo {
  provider: string
  name: string
  attribution: string | null
  url: string | null
}

export interface QuranResource {
  type: 'quran'
  id: string
  verse_key: string
  surah: { number: number; name_en: string; name_ar: string | null; name_translation: string | null }
  ayah: number
  arabic: string
  transliteration: string | null
  translation: string | null
  translation_source: string | null
  audio_url: string | null
  reference: string
  source: SourceInfo
}

export interface DuaResource {
  type: 'dua'
  id: string
  title: string
  category: { id: string; name: string | null } | null
  arabic: string | null
  transliteration: string | null
  translation: string | null
  source_text: string | null
  reference: string | null
  repeat: number | null
  authenticity_note: string | null
  audio_url: string | null
  source: SourceInfo
}

export interface HadithResource {
  type: 'hadith'
  id: string
  collection: { key: string; name: string; name_ar: string | null }
  number: number
  arabic: string | null
  english: string | null
  grade: string | null
  reference: string
  source: SourceInfo
}

export type Resource = QuranResource | DuaResource | HadithResource

export interface DailyResources {
  /** UTC date the selection belongs to (YYYY-MM-DD) */
  date: string
  quran: QuranResource | null
  dua: DuaResource | null
  hadith: HadithResource | null
}

export interface Navigation {
  prev: string | null
  next: string | null
}

export interface ResourceDetail {
  resource: Resource
  navigation: Navigation | null
}

export type Relation = 'adjacent_verses' | 'same_category' | 'same_collection' | 'none'

export interface RelatedResources {
  relation: Relation
  items: Resource[]
}

export interface TafsirInfo {
  key: string
  name: string
  language: string | null
  author: string | null
}

export interface TafsirText {
  verse_key: string
  tafsir: TafsirInfo
  text: string
}

export interface GroupedResources {
  quran: QuranResource[]
  dua: DuaResource[]
  hadith: HadithResource[]
  /** resource types whose retrieval failed upstream */
  unavailable: ResourceType[]
}
