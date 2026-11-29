import { isAxiosError } from 'axios'
import type { TFunction } from 'i18next'

export const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404

export const errorCode = (error: unknown): string | null =>
  isAxiosError(error) ? ((error.response?.data as { error?: { code?: string } })?.error?.code ?? null) : null

const KNOWN = new Set([
  'invalid_credentials', 'username_taken', 'email_taken', 'account_exists', 'rate_limited', 'invalid_password',
  'already_favorited', 'already_in_collection', 'collection_exists', 'limit_reached',
])

/** Translated, user-safe message for an API error (never the raw server text). */
export function errorMessage(t: TFunction, error: unknown): string {
  const code = errorCode(error)
  if (code && KNOWN.has(code)) return t(`errors.${code}`)
  if (isAxiosError(error) && !error.response) return t('errors.network')
  return t('states.errorText')
}
