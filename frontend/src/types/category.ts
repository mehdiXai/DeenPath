import type { ResourceType } from './resource'

export interface Category {
  slug: string
  name_en: string
  name_ar: string
  description_en: string
  description_ar: string
  resource_types: ResourceType[]
  ummah_dua_category: string | null
  icon: string | null
  keywords: { en: string[]; ar: string[] }
}
