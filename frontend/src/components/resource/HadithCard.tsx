import { useTranslation } from 'react-i18next'

import { useLang } from '../../hooks/useLang'
import type { HadithResource } from '../../types/resource'
import type { Match } from '../../types/search'
import { collectionLabel } from '../../utils/resource'
import ArabicText from '../ui/ArabicText'
import ExpandableText from '../ui/ExpandableText'
import ResourceCardShell from './ResourceCardShell'
import TranslationBlock from './TranslationBlock'

export function GradeBadge({ grade }: { grade: string | null }) {
  const { t } = useTranslation()
  if (!grade) return null // only shown when provided by the source
  return (
    <span title={t('resource.grade')} className="rounded-full border border-primary-light/30 px-2.5 py-0.5 text-xs font-medium text-primary-light">
      {grade}
    </span>
  )
}

export default function HadithCard({ resource: r, showDetailsLink, match }: { resource: HadithResource; showDetailsLink?: boolean; match?: Match }) {
  const { lang } = useLang()
  return (
    <ResourceCardShell
      resource={r}
      showDetailsLink={showDetailsLink}
      match={match}
      meta={
        <span className="inline-flex items-center gap-2">
          {collectionLabel(r, lang)} · <span dir="ltr">#{r.number}</span>
          <GradeBadge grade={r.grade} />
        </span>
      }
      footer={<span dir="ltr">{r.reference}</span>}
    >
      {r.arabic && (
        <ExpandableText length={r.arabic.length} lines={4}>
          <ArabicText text={r.arabic} size="md" />
        </ExpandableText>
      )}
      <TranslationBlock text={r.english} expandable />
    </ResourceCardShell>
  )
}
