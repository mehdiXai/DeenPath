/** Resource data access — every call goes to the DeenPath backend, never to UmmahAPI directly. */
import type {
  DailyResources,
  GroupedResources,
  RelatedResources,
  Resource,
  ResourceDetail,
  ResourceType,
  TafsirInfo,
  TafsirText,
} from '../types/resource'
import { api } from './api'

const enc = encodeURIComponent

export const getDaily = () => api.get<DailyResources>('/resources/daily').then((r) => r.data)

export const getFeatured = () => api.get<Resource[]>('/resources/featured').then((r) => r.data)

export const getResource = (type: ResourceType, id: string) =>
  api.get<ResourceDetail>(`/resources/${type}/${enc(id)}`).then((r) => r.data)

export const getRelated = (type: ResourceType, id: string) =>
  api.get<RelatedResources>(`/resources/related/${type}/${enc(id)}`).then((r) => r.data)

export const listTafsirs = () => api.get<TafsirInfo[]>('/resources/tafsirs').then((r) => r.data)

export const getTafsir = (verseKey: string, tafsirKey: string) =>
  api.get<TafsirText>(`/resources/quran/${enc(verseKey)}/tafsir/${enc(tafsirKey)}`).then((r) => r.data)

export const getCategoryResources = (slug: string) =>
  api.get<GroupedResources>(`/categories/${enc(slug)}/resources`).then((r) => r.data)
