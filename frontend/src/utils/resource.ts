import type { HadithResource, QuranResource, Resource, ResourceType } from '../types/resource'

export const RESOURCE_TABS: ResourceType[] = ['quran', 'dua', 'hadith']

export const resourcePath = (r: Pick<Resource, 'type' | 'id'>) =>
  `/resources/${r.type}/${encodeURIComponent(r.id)}`

export const resourceUrl = (r: Pick<Resource, 'type' | 'id'>) => `${window.location.origin}${resourcePath(r)}`

/** Plain-text version for "copy": original text, translation and reference — nothing added. */
export function resourceToText(r: Resource): string {
  const parts: (string | null)[] = []
  if (r.type === 'quran') parts.push(r.arabic, r.translation, `— ${r.reference}`)
  if (r.type === 'dua') parts.push(r.title, r.arabic, r.transliteration, r.translation, r.reference ? `— ${r.reference}` : null)
  if (r.type === 'hadith') parts.push(r.arabic, r.english, `— ${r.reference}`)
  return parts.filter(Boolean).join('\n\n')
}

export function surahLabel(r: QuranResource, lang: 'ar' | 'en') {
  return lang === 'ar' && r.surah.name_ar ? `سورة ${r.surah.name_ar}` : `Surah ${r.surah.name_en}`
}

export function collectionLabel(r: HadithResource, lang: 'ar' | 'en') {
  return lang === 'ar' && r.collection.name_ar ? r.collection.name_ar : r.collection.name
}
