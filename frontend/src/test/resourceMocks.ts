/** Default test doubles for the live resource service, built from the real-data preview fixtures. */
import { AxiosError, AxiosHeaders } from 'axios'
import { vi } from 'vitest'

import preview from './fixtures/preview.json'
import type { Resource, ResourceType } from '../types/resource'

const fx = preview as unknown as {
  daily: { quran: Resource; dua: Resource; hadith: Resource }
  featured: Resource[]
  search: { quran: Resource[]; dua: Resource[]; hadith: Resource[] }
  extra: Resource[]
}

export const allResources = (): Resource[] => [
  fx.daily.quran, fx.daily.dua, fx.daily.hadith, ...fx.featured,
  ...fx.search.quran, ...fx.search.dua, ...fx.search.hadith, ...fx.extra,
]

export const axios404 = () =>
  new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404, statusText: 'Not Found', data: {}, headers: {}, config: { headers: new AxiosHeaders() },
  })

export const TAFSIRS = [
  { key: 'ibn_kathir', name: 'Ibn Kathir (Abridged)', language: 'english', author: 'Hafiz Ibn Kathir' },
  { key: 'muyassar', name: 'Tafsir Muyassar', language: 'arabic', author: 'Ministry of Islamic Affairs, Saudi Arabia' },
]

export function resourceMocks() {
  return {
    getDaily: vi.fn(async () => ({ date: '2026-11-29', ...fx.daily })),
    getFeatured: vi.fn(async () => fx.featured),
    getResource: vi.fn(async (type: ResourceType, id: string) => {
      const resource = allResources().find((r) => r.type === type && r.id === id)
      if (!resource) throw axios404()
      const navigation = type === 'quran' ? { prev: '2:254', next: '2:256' } : null
      return { resource, navigation }
    }),
    getRelated: vi.fn(async () => ({ relation: 'none', items: [] })),
    listTafsirs: vi.fn(async () => TAFSIRS),
    getTafsir: vi.fn(async (verseKey: string, key: string) => ({
      verse_key: verseKey,
      tafsir: TAFSIRS.find((t) => t.key === key)!,
      text: `[test tafsir text: ${key}]`,
    })),
    getCategoryResources: vi.fn(async () => ({ quran: fx.search.quran, dua: [], hadith: [], unavailable: ['hadith'] })),
  }
}

/** A realistic SearchResponse built from the real-data fixtures (ranking fields are test values). */
export function searchResponse(query: string, overrides: Partial<import('../types/search').SearchResponse> = {}) {
  const match = { score: 7.75, reasons: ['topic', 'keyword'] as import('../types/search').MatchReason[], matched_terms: ['patience'] }
  return {
    query,
    interpretation: {
      source: 'ai' as const, language: 'en' as const, status: 'ok' as const, intent: 'educational_discovery',
      topic: 'patience', categories: ['patience'], keywords: ['patience', 'patient'],
      resource_types: ['quran', 'hadith', 'dua'] as ResourceType[],
    },
    notices: [],
    quran: fx.search.quran.map((resource) => ({ resource, match })),
    dua: fx.search.dua.map((resource) => ({ resource, match: { ...match, reasons: ['category' as const], matched_terms: [] } })),
    hadith: fx.search.hadith.map((resource) => ({ resource, match })),
    unavailable: [],
    ...overrides,
  } as import('../types/search').SearchResponse
}
