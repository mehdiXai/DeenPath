import { Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { DuaResource } from '../../types/resource'
import type { Match } from '../../types/search'
import ArabicText from '../ui/ArabicText'
import AudioPlayer from './AudioPlayer'
import ResourceCardShell from './ResourceCardShell'
import TranslationBlock from './TranslationBlock'
import Transliteration from './Transliteration'

export function DuaReferences({ r }: { r: DuaResource }) {
  const { t } = useTranslation()
  if (!r.source_text && !r.reference) return null
  return (
    <span className="flex flex-col gap-0.5">
      {r.source_text && (
        <span>
          {t('resource.source')}: <span dir="ltr">{r.source_text}</span>
        </span>
      )}
      {r.reference && r.reference !== r.source_text && (
        <span>
          {t('resource.reference')}: <span dir="ltr">{r.reference}</span>
        </span>
      )}
    </span>
  )
}

export default function DuaCard({ resource: r, showDetailsLink, match }: { resource: DuaResource; showDetailsLink?: boolean; match?: Match }) {
  const { t } = useTranslation()
  return (
    <ResourceCardShell
      resource={r}
      showDetailsLink={showDetailsLink}
      match={match}
      meta={r.category?.name && <span lang="en">{r.category.name}</span>}
      footer={<DuaReferences r={r} />}
    >
      <h3 dir="ltr" lang="en" className="text-start text-lg font-semibold text-primary">
        {r.title}
      </h3>
      {r.arabic ? (
        <ArabicText text={r.arabic} size="lg" />
      ) : (
        <p className="text-sm italic text-muted">{t('resource.arabicUnavailable')}</p>
      )}
      <Transliteration text={r.transliteration} />
      <TranslationBlock text={r.translation} />
      {r.repeat && r.repeat > 1 && (
        <p className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-medium text-primary">
          <Repeat className="size-3.5" aria-hidden /> {t('resource.repeatTimes', { count: r.repeat })}
        </p>
      )}
      {r.authenticity_note && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <strong>{t('resource.note')}:</strong> <span lang="en">{r.authenticity_note}</span>
        </p>
      )}
      <AudioPlayer src={r.audio_url} />
    </ResourceCardShell>
  )
}
