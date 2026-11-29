import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import CategoryCard from '../components/CategoryCard'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { listCategories } from '../services/categories'

export function CategoryDisclaimer() {
  const { t } = useTranslation()
  return (
    <p className="flex items-start gap-2 text-sm text-muted">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {t('categories.disclaimer')}
    </p>
  )
}

export default function CategoriesPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('categories.title'))
  const categories = useAsync(listCategories, [])

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold text-primary sm:text-4xl">{t('categories.title')}</h1>
        <p className="text-lg text-muted">{t('categories.subtitle')}</p>
        <CategoryDisclaimer />
      </header>
      {categories.status === 'error' ? (
        <ErrorState onRetry={categories.retry} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.status === 'loading' ? (
            <LoadingSkeleton variant="category" count={8} />
          ) : (
            categories.data.map((c) => <CategoryCard key={c.slug} category={c} />)
          )}
        </div>
      )}
    </div>
  )
}
