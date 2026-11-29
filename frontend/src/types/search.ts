import type { DuaResource, HadithResource, QuranResource, ResourceType } from './resource'

/** Mirrors backend/app/schemas/search.py */
export type MatchReason = 'topic' | 'category' | 'keyword' | 'synonym'
export interface Match {
  score: number
  reasons: MatchReason[]
  matched_terms: string[]
}
export interface Ranked<T> {
  resource: T
  match: Match
}
export type Notice = 'ai_unavailable' | 'requires_scholar' | 'needs_clarification'

export interface Interpretation {
  source: 'ai' | 'fallback'
  language: 'ar' | 'en'
  status: 'ok' | 'needs_clarification' | 'requires_scholar'
  intent: string
  topic: string
  categories: string[]
  keywords: string[]
  resource_types: ResourceType[]
}

export interface SearchResponse {
  query: string
  interpretation: Interpretation
  notices: Notice[]
  quran: Ranked<QuranResource>[]
  dua: Ranked<DuaResource>[]
  hadith: Ranked<HadithResource>[]
  unavailable: ResourceType[]
}
