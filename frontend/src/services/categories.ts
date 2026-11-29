import type { Category } from '../types/category'
import { api } from './api'

export const listCategories = () => api.get<Category[]>('/categories').then((r) => r.data)
export const getCategory = (slug: string) =>
  api.get<Category>(`/categories/${encodeURIComponent(slug)}`).then((r) => r.data)
