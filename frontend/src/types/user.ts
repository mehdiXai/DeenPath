import type { Resource, ResourceType } from './resource'

export interface User {
  id: number
  username: string
  email: string
  preferred_language: 'ar' | 'en'
  history_enabled: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: 'bearer'
  expires_at: string
  user: User
}

export interface SavedItem {
  id: number
  resource_type: ResourceType
  external_resource_id: string
  resource_reference: string
  source_metadata: Record<string, unknown>
  created_at: string
  resource: Resource | null
}

export interface FavoriteKey {
  id: number
  resource_type: ResourceType
  external_resource_id: string
}

export interface HistoryEntry {
  id: number
  original_query: string
  language: 'ar' | 'en'
  detected_topic: string | null
  created_at: string
}

export interface Collection {
  id: number
  name: string
  created_at: string
  item_count: number
}

export interface CollectionDetail {
  id: number
  name: string
  created_at: string
  items: SavedItem[]
}
