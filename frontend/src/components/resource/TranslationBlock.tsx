import { useTranslation } from 'react-i18next'

import ExpandableText from '../ui/ExpandableText'

/** English text from the source. If missing, says so — DeenPath never generates a translation. */
export default function TranslationBlock({
  text,
  source,
  label,
  expandable = false,
}: {
  text: string | null
  source?: string | null
  label?: string
  expandable?: boolean
}) {
  const { t } = useTranslation()
  if (!text) {
    return <p className="rounded-lg bg-background px-3 py-2 text-sm italic text-muted">{t('resource.translationUnavailable')}</p>
  }
  const body = (
    <p dir="ltr" lang="en" className="text-start font-sans text-base leading-relaxed text-ink/90">
      {text}
    </p>
  )
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label ?? t('resource.englishTranslation')}</p>
      {expandable ? <ExpandableText length={text.length}>{body}</ExpandableText> : body}
      {source && <p className="text-xs text-muted">{t('resource.translationSource', { source })}</p>}
    </div>
  )
}
