import { ArrowRight, BookOpenCheck, MessageSquareText, Wand2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import CategoryCard from '../components/CategoryCard'
import ResourceCard from '../components/resource/ResourceCard'
import SearchBar from '../components/SearchBar'
import SuggestedSearches from '../components/SuggestedSearches'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import SectionHeading from '../components/ui/SectionHeading'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { listCategories } from '../services/categories'
import { getDaily, getFeatured } from '../services/resources'
import type { Resource } from '../types/resource'

const STEP_ICONS = [MessageSquareText, Wand2, BookOpenCheck]

function Hero() {
  const { t } = useTranslation()
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(46,118,88,0.12),transparent_70%),radial-gradient(40%_40%_at_85%_20%,rgba(200,169,106,0.14),transparent_70%)]"
      />
      <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20">
        <p className="rounded-full border border-gold/40 bg-surface/70 px-3 py-1 text-xs font-medium tracking-wide text-gold-ink">
          {t('app.tagline')}
        </p>
        <div className="space-y-4">
          <h1 className="text-balance text-3xl font-bold leading-tight text-primary sm:text-5xl sm:leading-tight">{t('home.headline')}</h1>
          <p className="mx-auto max-w-2xl text-pretty text-lg text-muted">{t('home.description')}</p>
        </div>
        <div className="w-full max-w-2xl">
          <SearchBar />
        </div>
        <SuggestedSearches />
      </div>
    </section>
  )
}

function HowItWorks() {
  const { t } = useTranslation()
  const steps = t('home.how', { returnObjects: true }) as { title: string; text: string }[]
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <SectionHeading title={t('home.howTitle')} />
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, i) => {
          const Icon = STEP_ICONS[i]
          return (
            <li key={step.title} className="flex gap-4 rounded-2xl border border-primary/10 bg-surface p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-semibold text-ink">
                  <span className="text-gold-ink">{i + 1}. </span>
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{step.text}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function PopularCategories() {
  const { t } = useTranslation()
  const categories = useAsync(listCategories, [])
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <SectionHeading
        title={t('home.categoriesTitle')}
        subtitle={t('home.categoriesSubtitle')}
        action={
          <Link to="/categories" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            {t('home.viewAllCategories')} <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />
          </Link>
        }
      />
      {categories.status === 'error' ? (
        <ErrorState onRetry={categories.retry} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {categories.status === 'loading' ? (
            <LoadingSkeleton variant="category" count={8} />
          ) : (
            categories.data.slice(0, 8).map((c) => <CategoryCard key={c.slug} category={c} compact />)
          )}
        </div>
      )}
    </section>
  )
}

/** Grid of resources with loading / error states. An empty list means every item failed upstream. */
function ResourceGrid({ status, items, retry }: { status: 'loading' | 'success' | 'error'; items: Resource[]; retry: () => void }) {
  if (status === 'error' || (status === 'success' && items.length === 0)) return <ErrorState onRetry={retry} />
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      {status === 'loading' ? <LoadingSkeleton count={3} /> : items.map((r) => <ResourceCard key={`${r.type}-${r.id}`} resource={r} />)}
    </div>
  )
}

function DailyDiscovery() {
  const { t, i18n } = useTranslation()
  const daily = useAsync(getDaily, [])
  const items = daily.status === 'success' ? ([daily.data.quran, daily.data.dua, daily.data.hadith].filter(Boolean) as Resource[]) : []
  const date =
    daily.status === 'success'
      ? new Intl.DateTimeFormat(i18n.resolvedLanguage === 'ar' ? 'ar' : 'en', { dateStyle: 'long', timeZone: 'UTC' }).format(
          new Date(`${daily.data.date}T00:00:00Z`),
        )
      : null
  return (
    <section className="bg-surface/60 py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          title={t('home.dailyTitle')}
          subtitle={t('home.dailySubtitle')}
          action={date && <p className="text-sm text-muted">{t('home.dailyDate', { date })}</p>}
        />
        <ResourceGrid status={daily.status} items={items} retry={daily.retry} />
      </div>
    </section>
  )
}

export default function HomePage() {
  const { t } = useTranslation()
  useDocumentTitle()
  const featured = useAsync(getFeatured, [])

  return (
    <>
      <Hero />
      <HowItWorks />
      <PopularCategories />
      <DailyDiscovery />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <SectionHeading title={t('home.featuredTitle')} subtitle={t('home.featuredSubtitle')} />
        <ResourceGrid status={featured.status} items={featured.data ?? []} retry={featured.retry} />
      </section>
    </>
  )
}
