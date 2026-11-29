import axios from 'axios'

import i18n from '../i18n'

/** Single HTTP client for the DeenPath backend. External APIs are never called from the browser. */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 30_000,
})

let authToken: string | null = null
let onUnauthorized: (() => void) | null = null

export const setAuthToken = (token: string | null) => {
  authToken = token
}
/** Called when an authenticated request is rejected (expired or revoked token). */
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler
}

api.interceptors.request.use((config) => {
  config.headers.set('Accept-Language', i18n.resolvedLanguage ?? 'en')
  if (authToken) config.headers.set('Authorization', `Bearer ${authToken}`)
  return config
})

api.interceptors.response.use(undefined, (error) => {
  const url: string = error?.config?.url ?? ''
  const sentToken = Boolean(error?.config?.headers?.Authorization)
  if (error?.response?.status === 401 && sentToken && !url.startsWith('/auth/login')) onUnauthorized?.()
  return Promise.reject(error)
})

export interface HealthStatus {
  status: 'ok' | 'degraded'
  version: string
  database: 'ok' | 'unavailable'
  ai_configured: boolean
}

export const getHealth = () => api.get<HealthStatus>('/health').then((r) => r.data)
