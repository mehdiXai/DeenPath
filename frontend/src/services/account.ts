import type { ResourceType } from '../types/resource'
import type { Collection, CollectionDetail, FavoriteKey, HistoryEntry, SavedItem, TokenResponse, User } from '../types/user'
import { api } from './api'

// --- auth ---------------------------------------------------------------------------
export const register = (body: { username: string; email: string; password: string; preferred_language: 'ar' | 'en' }) =>
  api.post<TokenResponse>('/auth/register', body).then((r) => r.data)
export const login = (body: { email: string; password: string }) => api.post<TokenResponse>('/auth/login', body).then((r) => r.data)
/** Revokes a specific token server-side (the local session is already cleared by then). */
export const logout = (token: string) => api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } })
export const getMe = () => api.get<User>('/auth/me').then((r) => r.data)
export const updateMe = (body: Partial<Pick<User, 'preferred_language' | 'history_enabled'>>) =>
  api.patch<User>('/auth/me', body).then((r) => r.data)
export const changePassword = (body: { current_password: string; new_password: string }) => api.post('/auth/me/password', body)
export const deleteAccount = (password: string) => api.delete('/auth/me', { data: { password } })

// --- favorites ----------------------------------------------------------------------
type Ref = { resource_type: ResourceType; external_resource_id: string }
export const listFavorites = (type?: ResourceType) =>
  api.get<SavedItem[]>('/favorites', { params: type ? { resource_type: type } : {} }).then((r) => r.data)
export const favoriteKeys = () => api.get<FavoriteKey[]>('/favorites/keys').then((r) => r.data)
export const addFavorite = (ref: Ref) => api.post<SavedItem>('/favorites', ref).then((r) => r.data)
export const removeFavorite = (id: number) => api.delete(`/favorites/${id}`)

// --- history ------------------------------------------------------------------------
export const listHistory = (limit = 20, offset = 0) =>
  api.get<{ items: HistoryEntry[]; total: number }>('/history', { params: { limit, offset } }).then((r) => r.data)
export const deleteHistoryEntry = (id: number) => api.delete(`/history/${id}`)
export const clearHistory = () => api.delete('/history')

// --- collections ----------------------------------------------------------------------
export const listCollections = () => api.get<Collection[]>('/collections').then((r) => r.data)
export const createCollection = (name: string) => api.post<Collection>('/collections', { name }).then((r) => r.data)
export const getCollection = (id: number) => api.get<CollectionDetail>(`/collections/${id}`).then((r) => r.data)
export const deleteCollection = (id: number) => api.delete(`/collections/${id}`)
export const addCollectionItem = (id: number, ref: Ref) => api.post<SavedItem>(`/collections/${id}/items`, ref).then((r) => r.data)
export const removeCollectionItem = (id: number, itemId: number) => api.delete(`/collections/${id}/items/${itemId}`)
