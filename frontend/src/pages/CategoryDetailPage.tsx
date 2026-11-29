import { ArrowLeft, FolderX, Info, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'

import ResourceCard from '../components/resource/ResourceCard'
import ResultsTabs from '../components/ResultsTabs'
import SuggestedSearches from '../components/SuggestedSearches'
import { TypeBadge } from '../components/resource/ResourceCardShell'
import CategoryIcon from '../components/ui/CategoryIcon'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import SectionHeading from '../components/ui/SectionHeading'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLang } from '../hooks/useLang'
import { getCategory } from '../services/categories'
import { getCategoryResources } from '../services/resources'
import type { Category } from '../types/category'
import type { ResourceType } from '../types/resource'
import { isNotFound } from '../utils/errors'
import { searchPath } from '../utils/search'
import { CategoryDisclaimer } from './CategoriesPage'

/** Real UmmahAPI resources for the category (retrieved by the backend with the category's keywords). */
function CategoryResources({ category }: { category: Category }) {
  const { t } = useTranslation()
  const resources = useAsync(() => getCategoryResources(category.slug), [category.slug])
  const [tab, setTab] = useState<ResourceType | null>(null)
  const data = resources.status === 'success' ? resources.data : null
  const active: ResourceType = tab ?? category.resource_types[0] ?? 'quran'

  return (
    <section className="space-y-4">
      <SectionHeading title={t('categories.resourcesTitle')} />
      <p className="flex items-start gap-2 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {t('categories.resourcesNote')}
      </p>
      <ResultsTabs
        idPrefix="category"
        active={active}
        onSelect={setTab}
        counts={data ? { quran: data.quran.length, dua: data.dua.length, hadith: data.hadith.length } : undefined}
      />
      <div id="category-panel" role="tabpanel" aria-labelledby={`category-tab-${active}`} aria-busy={resources.status === 'loading'} className="space-y-4">
        {resources.status === 'loading' && <LoadingSkeleton count={2} />}
        {resources.status === 'error' && <ErrorState onRetry={resources.retry} />}
        {data &&
          (data.unavailable.includes(active) ? (
            <ErrorState text={t('categories.typeUnavailable')} onRetry={resources.retry} />
          ) : data[active].length === 0 ? (
            <EmptyState title={t('results.emptyTitle')} text={t('results.emptyText', { type: t(`results.tabs.${active}`) })} />
          ) : (
            data[active].map((r) => <ResourceCard key={`${r.type}-${r.id}`} resource={r} />)
          ))}
      </div>
    </section>
  )
}

export default function CategoryDetailPage() {
  const { slug = '' } = useParams()
  const { t } = useTranslation()
  const { lang, pick } = useLang()
  const category = useAsync(() => getCategory(slug), [slug])
  const c = category.status === 'success' ? category.data : null
  useDocumentTitle(c ? pick(c.name_en, c.name_ar) : t('categories.title'))

  const back = (
    <Link to="/categories" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {t('categories.backToAll')}
    </Link>
  )

  if (category.status === 'error') {
    const notFound = isNotFound(category.error)
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        {back}
        {notFound ? (
          <EmptyState icon={FolderX} title={t('categories.notFoundTitle')} text={t('categories.notFoundText')} />
        ) : (
          <ErrorState onRetry={category.retry} />
        )}
      </div>
    )
  }

  if (!c) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10 sm:px-6" aria-busy>
        <div className="h-8 w-48 animate-pulse rounded bg-primary/8" />
        <div className="h-24 animate-pulse rounded-2xl bg-primary/8" />
      </div>
    )
  }

  const keywords = c.keywords[lang].length ? c.keywords[lang] : c.keywords.en
  const name = pick(c.name_en, c.name_ar)
  // Suggested searches built only from the category's own name (no generated religious content).
  const suggestions =
    lang === 'ar'
      ? [`آيات عن ${c.name_ar}`, `أدعية عن ${c.name_ar}`, `أحاديث عن ${c.name_ar}`]
      : [`Quranic verses about ${c.name_en.toLowerCase()}`, `Supplications about ${c.name_en.toLowerCase()}`, `Hadith about ${c.name_en.toLowerCase()}`]

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      {back}
      <header className="flex flex-col gap-5 rounded-3xl border border-primary/10 bg-surface p-6 sm:flex-row sm:items-start sm:p-8">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-white">
          <CategoryIcon name={c.icon} className="size-7" />
        </span>
        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-primary">{name}</h1>
          <p className="text-lg text-muted">{pick(c.description_en, c.description_ar)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">{t('categories.resourceTypes')}:</span>
            {c.resource_types.map((type) => (
              <TypeBadge key={type} type={type} />
            ))}
          </div>
          <Link
            to={searchPath(lang === 'ar' ? c.name_ar : c.name_en)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-light"
          >
            <Search className="size-4" aria-hidden /> {t('categories.searchTopic')}
          </Link>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">{t('categories.keywords')}</h2>
        <ul className="flex flex-wrap gap-2">
          {keywords.map((k) => (
            <li key={k}>
              <Link to={searchPath(k)} dir="auto" className="inline-block rounded-full bg-primary/8 px-3 py-1 text-sm text-primary hover:bg-primary/15">
                {k}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <CategoryResources category={c} />

      <section className="rounded-2xl bg-surface/60 p-6">
        <SuggestedSearches items={suggestions} title={t('categories.suggested')} />
      </section>

      <CategoryDisclaimer />
    </div>
  )
}
