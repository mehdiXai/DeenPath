import { useTranslation } from 'react-i18next'

export default function Transliteration({ text }: { text: string | null }) {
  const { t } = useTranslation()
  if (!text) return null
  return (
    <details className="group text-sm">
      <summary className="cursor-pointer select-none text-muted hover:text-primary">{t('resource.transliteration')}</summary>
      <p dir="ltr" lang="en" className="mt-1.5 text-start font-sans italic text-muted">
        {text}
      </p>
    </details>
  )
}
