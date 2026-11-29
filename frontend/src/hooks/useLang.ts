import { useTranslation } from 'react-i18next'

import type { Language } from '../i18n'

/** Current UI language plus a helper to pick the matching field of a bilingual record. */
export function useLang() {
  const { i18n } = useTranslation()
  const lang: Language = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const pick = <T,>(en: T, ar: T): T => (lang === 'ar' ? ar : en)
  return { lang, isRtl: lang === 'ar', pick }
}
