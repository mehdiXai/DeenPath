import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '../contexts/AuthContext'

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const { user, updateProfile } = useAuth()
  const next = i18n.resolvedLanguage === 'ar' ? 'en' : 'ar'

  return (
    <button
      type="button"
      onClick={() => {
        void i18n.changeLanguage(next)
        if (user) void updateProfile({ preferred_language: next }).catch(() => undefined)
      }}
      aria-label={t('nav.language')}
      lang={next}
      className="inline-flex items-center gap-2 rounded-full border border-primary/20 px-3 py-1.5 text-sm font-medium text-primary transition hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Languages className="size-4" aria-hidden />
      <span className={next === 'ar' ? 'text-arabic' : ''}>{t('nav.switchTo')}</span>
    </button>
  )
}
