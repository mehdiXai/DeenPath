import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { useLang } from '../hooks/useLang'
import type { Category } from '../types/category'
import CategoryIcon from './ui/CategoryIcon'

export default function CategoryCard({ category, compact = false }: { category: Category; compact?: boolean }) {
  const { t } = useTranslation()
  const { pick } = useLang()
  return (
    <Link
      to={`/categories/${category.slug}`}
      className="group flex h-full flex-col gap-3 rounded-2xl border border-primary/10 bg-surface p-5 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-primary/8 text-primary transition group-hover:bg-primary group-hover:text-white">
        <CategoryIcon name={category.icon} />
      </span>
      <span className="text-lg font-semibold text-ink">{pick(category.name_en, category.name_ar)}</span>
      {!compact && <span className="text-sm leading-relaxed text-muted">{pick(category.description_en, category.description_ar)}</span>}
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary-light">
        {t('categories.explore')}
        <ArrowRight className="size-4 transition group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
      </span>
    </Link>
  )
}
