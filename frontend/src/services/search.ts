import type { SearchResponse } from '../types/search'
import { api } from './api'

/** Contextual search: interpretation (AI or keyword fallback) + live UmmahAPI results, ranked. */
export const search = (query: string) => api.post<SearchResponse>('/search', { query }).then((r) => r.data)
