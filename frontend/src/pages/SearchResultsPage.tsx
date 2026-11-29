import { isAxiosError } from 'axios'
import { ArrowDownWideNarrow, Bot, CircleAlert, MessageSquareText, Scale, Search, Tags } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'

import ResourceCard from '../components/resource/ResourceCard'
import ResultsTabs from '../components/ResultsTabs'
import SearchBar from '../components/SearchBar'
import SuggestedSearches from '../components/SuggestedSearches'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { search } from '../services/search'
import type { ResourceType } from '../types/resource'
import type { Interpretation, SearchResponse } from '../types/search'
import { RESOURCE_TABS } from '../utils/resource'

const PAGE_SIZE = 5
const isTab = (v: string | null): v is ResourceType => !!v && (RESOURCE_TABS as string[]).includes(v)

function InterpretationSummary({ interpretation: i }: { interpretation: Interpretation }) {
  const { t } = useTranslation()
  const ai = i.source === 'ai'
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/10 bg-surface p-4 text-sm sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        {i.topic && (
          <p>
            <span className="text-muted">{t('results.interpretedAs')}: </span>
            <bdi className="font-semibold text-primary">{i.topic}</bdi>
          </p>
        )}
        {i.keywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">{t('results.searchedFor')}:</span>
            {i.keywords.map((k) => (
              <span key={k} dir="ltr" className="rounded-full bg-primary/8 px-2 py-0.5 text-xs text-primary">
                {k}
              </span>
            ))}
          </div>
        )}
        <p className="text-xs text-muted">{t('results.keywordsNote')}</p>
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-medium ${
          ai ? 'bg-primary/8 text-primary' : 'bg-amber-100 text-amber-800'
        }`}
      >
        {ai ? <Bot className="size-3.5" aria-hidden /> : <Tags className="size-3.5" aria-hidden />}
        {ai ? t('results.viaAi') : t('results.viaKeywords')}
      </span>
    </div>
  )
}

function Notices({ data }: { data: SearchResponse }) {
  const { t } = useTranslation()
  return (
    <>
      {data.notices.includes('requires_scholar') && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <Scale className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="font-semibold text-primary">{t('notices.requires_scholar.title')}</p>
            <p className="mt-1 text-sm text-ink/80">{t('notices.requires_scholar.text')}</p>
          </div>
        </div>
      )}
      {data.notices.includes('ai_unavailable') && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {t('notices.ai_unavailable')}
        </p>
      )}
    </>
  )
}

function ResultsPanel({ data, active }: { data: SearchResponse; active: ResourceType }) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(PAGE_SIZE)
  const items = data[active]

  if (data.unavailable.includes(active)) return <ErrorState text={t('results.typeUnavailable')} />
  if (items.length === 0) {
    return (
      <EmptyState
        title={t('results.emptyTitle')}
        text={t('results.emptyText', { type: t(`results.tabs.${active}`) })}
        action={
          <Link to="/categories" className="text-sm font-medium text-primary hover:underline">
            {t('categories.title')}
          </Link>
        }
      />
    )
  }
  return (
    <>
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{t('results.count', { count: items.length })}</span>
        <span className="inline-flex items-center gap-1.5">
          <ArrowDownWideNarrow className="size-4" aria-hidden /> {t('results.sortedBy')}
        </span>
      </div>
      {items.slice(0, shown).map(({ resource, match }) => (
        <ResourceCard key={`${resource.type}-${resource.id}`} resource={resource} match={match} />
      ))}
      {shown < items.length && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE_SIZE)}
          className="w-full rounded-xl border border-primary/15 bg-surface py-3 text-sm font-medium text-primary hover:border-primary/40"
        >
          {t('results.loadMore', { count: items.length - shown })}
        </button>
      )}
    </>
  )
}

export default function SearchResultsPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const tabParam = params.get('tab')
  useDocumentTitle(query ? `${t('results.for')} “${query}”` : t('results.title'))

  const results = useAsync(() => (query ? search(query) : Promise.resolve(null)), [query])
  const data = results.status === 'success' ? results.data : null
  const clarify = data?.notices.includes('needs_clarification') ?? false

  // Default tab: requested one, else the AI's preferred type if it has results, else the first non-empty.
  const preferred = data ? [...data.interpretation.resource_types, ...RESOURCE_TABS] : RESOURCE_TABS
  const active: ResourceType = isTab(tabParam)
    ? tabParam
    : (data && preferred.find((type) => data[type].length > 0)) || preferred[0] || 'quran'

  const selectTab = (type: ResourceType) => {
    const next = new URLSearchParams(params)
    next.set('tab', type)
    setParams(next, { replace: true })
  }

  const rateLimited = results.status === 'error' && isAxiosError(results.error) && results.error.response?.status === 429

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <SearchBar initialQuery={query} size="md" />

      {!query ? (
        <div className="space-y-8 pt-6">
          <EmptyState icon={MessageSquareText} title={t('results.noQueryTitle')} text={t('results.noQueryText')} />
          <SuggestedSearches />
        </div>
      ) : (
        <>
          <div className="space-y-1">
            <p className="text-sm text-muted">{t('results.for')}</p>
            <h1 dir="auto" className="text-start text-2xl font-bold text-primary">
              “{query}”
            </h1>
          </div>

          {data && (
            <>
              <Notices data={data} />
              {!clarify && <InterpretationSummary interpretation={data.interpretation} />}
            </>
          )}

          {clarify ? (
            <div className="space-y-8">
              <EmptyState icon={Search} title={t('notices.needs_clarification.title')} text={t('notices.needs_clarification.text')} />
              <SuggestedSearches />
            </div>
          ) : (
            <>
              <ResultsTabs
                counts={data ? { quran: data.quran.length, dua: data.dua.length, hadith: data.hadith.length } : undefined}
                active={active}
                onSelect={selectTab}
              />
              <section
                id="results-panel"
                role="tabpanel"
                aria-labelledby={`results-tab-${active}`}
                aria-busy={results.status === 'loading'}
                className="space-y-4"
              >
                {results.status === 'loading' && (
                  <>
                    <span className="sr-only">{t('states.loading')}</span>
                    <LoadingSkeleton count={3} />
                  </>
                )}
                {results.status === 'error' && (
                  <ErrorState onRetry={results.retry} text={rateLimited ? t('results.rateLimited') : undefined} />
                )}
                {data && <ResultsPanel key={`${query}-${active}`} data={data} active={active} />}
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
