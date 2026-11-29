import { ArrowLeft, ArrowRight, FileQuestion } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { GradeBadge } from '../components/resource/HadithCard'
import ResourceCard from '../components/resource/ResourceCard'
import TafsirSection from '../components/resource/TafsirSection'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton, { ResourceCardSkeleton } from '../components/ui/LoadingSkeleton'
import SectionHeading from '../components/ui/SectionHeading'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLang } from '../hooks/useLang'
import { getRelated, getResource } from '../services/resources'
import type { Navigation, Resource, ResourceType } from '../types/resource'
import { isNotFound } from '../utils/errors'
import { collectionLabel, resourcePath, RESOURCE_TABS, surahLabel } from '../utils/resource'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm text-ink sm:col-span-2">{children}</dd>
    </div>
  )
}

function SourcePanel({ r }: { r: Resource }) {
  const { t } = useTranslation()
  const { lang } = useLang()
  return (
    <dl className="divide-y divide-primary/10 rounded-2xl border border-primary/10 bg-surface px-5">
      {r.type === 'quran' && (
        <>
          <Row label={t('resource.surah')}>
            {surahLabel(r, lang)} ({r.surah.number}){r.surah.name_translation && ` · ${r.surah.name_translation}`}
          </Row>
          <Row label={t('resource.ayah')}>{r.ayah}</Row>
          {r.translation_source && <Row label={t('resource.translation')}>{r.translation_source}</Row>}
        </>
      )}
      {r.type === 'dua' && (
        <>
          {r.category && <Row label={t('resource.category')}>{r.category.name ?? r.category.id}</Row>}
          {r.source_text && <Row label={t('resource.source')}><bdi>{r.source_text}</bdi></Row>}
          {r.repeat && <Row label={t('resource.repeat')}>{t('resource.repeatTimes', { count: r.repeat })}</Row>}
        </>
      )}
      {r.type === 'hadith' && (
        <>
          <Row label={t('resource.collection')}>{collectionLabel(r, lang)}</Row>
          <Row label={t('resource.hadithNumber')}>{r.number}</Row>
          {r.grade && <Row label={t('resource.grade')}><GradeBadge grade={r.grade} /></Row>}
        </>
      )}
      {r.reference && <Row label={t('resource.reference')}><bdi>{r.reference}</bdi></Row>}
      <Row label={t('resource.attribution')}>
        {t('resource.providedBy', { provider: r.source.provider })}
        {r.source.attribution && (
          <span className="block text-muted">
            <bdi>{r.source.attribution}</bdi>
          </span>
        )}
      </Row>
    </dl>
  )
}

function PrevNext({ type, nav }: { type: ResourceType; nav: Navigation }) {
  const { t } = useTranslation()
  const labels = type === 'quran' ? ['detail.prevAyah', 'detail.nextAyah'] : ['detail.prevHadith', 'detail.nextHadith']
  const cls = 'inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-surface px-4 py-2 text-sm font-medium text-primary hover:border-primary/40'
  return (
    <nav aria-label={t('resource.details')} className="flex justify-between gap-3">
      {nav.prev ? (
        <Link to={resourcePath({ type, id: nav.prev })} className={cls}>
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {t(labels[0])} <bdi className="text-muted">{nav.prev}</bdi>
        </Link>
      ) : <span />}
      {nav.next && (
        <Link to={resourcePath({ type, id: nav.next })} className={cls}>
          <bdi className="text-muted">{nav.next}</bdi> {t(labels[1])} <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />
        </Link>
      )}
    </nav>
  )
}

function Related({ type, id }: { type: ResourceType; id: string }) {
  const { t } = useTranslation()
  const related = useAsync(() => getRelated(type, id), [type, id])
  if (related.status === 'error' || (related.status === 'success' && related.data.items.length === 0)) return null
  return (
    <section className="pt-4">
      {related.status === 'success' && <SectionHeading title={t(`detail.related.${related.data.relation}`)} />}
      <div className="space-y-4">
        {related.status === 'loading' ? <LoadingSkeleton count={2} /> : related.data.items.map((r) => <ResourceCard key={`${r.type}-${r.id}`} resource={r} />)}
      </div>
    </section>
  )
}

export default function ResourceDetailPage() {
  const { type = '', id = '' } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const valid = (RESOURCE_TABS as string[]).includes(type)
  const detail = useAsync(() => (valid ? getResource(type as ResourceType, id) : Promise.resolve(null)), [type, id])
  const data = detail.status === 'success' ? detail.data : null
  useDocumentTitle(data?.resource.reference ?? t('resource.details'))

  const notFound = (detail.status === 'success' && !data) || (detail.status === 'error' && isNotFound(detail.error))

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {t('resource.back')}
      </button>
      {detail.status === 'loading' && <ResourceCardSkeleton />}
      {notFound && <EmptyState icon={FileQuestion} title={t('resource.notFoundTitle')} text={t('resource.notFoundText')} />}
      {detail.status === 'error' && !notFound && <ErrorState onRetry={detail.retry} />}
      {data && (
        <>
          <ResourceCard resource={data.resource} showDetailsLink={false} />
          {data.navigation && <PrevNext type={data.resource.type} nav={data.navigation} />}
          <SourcePanel r={data.resource} />
          {data.resource.type === 'quran' && <TafsirSection verseKey={data.resource.verse_key} />}
          <Related type={data.resource.type} id={data.resource.id} />
        </>
      )}
    </div>
  )
}
