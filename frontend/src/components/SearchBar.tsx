import { ArrowRight, Search } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import { QUERY_MAX, QUERY_MIN, searchPath } from '../utils/search'

/** Natural-language search box. Validates length and navigates to the results page. */
export default function SearchBar({ initialQuery = '', size = 'lg' }: { initialQuery?: string; size?: 'lg' | 'md' }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ q: string }>({ defaultValues: { q: initialQuery } })

  useEffect(() => {
    reset({ q: initialQuery })
  }, [initialQuery, reset])

  const onSubmit = ({ q }: { q: string }) => navigate(searchPath(q))
  const big = size === 'lg'

  return (
    <form onSubmit={handleSubmit(onSubmit)} role="search" noValidate className="w-full">
      <label htmlFor="deenpath-search" className="sr-only">
        {t('search.label')}
      </label>
      <div
        className={`flex items-center gap-2 rounded-2xl border bg-surface shadow-sm transition focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10 ${
          errors.q ? 'border-red-300' : 'border-primary/15'
        } ${big ? 'p-2 sm:p-2.5' : 'p-1.5'}`}
      >
        <Search className={`ms-3 shrink-0 text-muted ${big ? 'size-5' : 'size-4'}`} aria-hidden />
        <input
          id="deenpath-search"
          type="search"
          autoComplete="off"
          dir="auto"
          placeholder={t('search.placeholder')}
          aria-invalid={!!errors.q}
          aria-describedby={errors.q ? 'deenpath-search-error' : undefined}
          className={`min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted/70 focus:outline-none ${
            big ? 'py-2.5 text-base sm:text-lg' : 'py-1.5 text-base'
          }`}
          {...register('q', {
            validate: (v) => {
              const len = v.trim().length
              if (len < QUERY_MIN) return t('search.tooShort')
              if (len > QUERY_MAX) return t('search.tooLong')
              return true
            },
          })}
        />
        <button
          type="submit"
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary font-medium text-white transition hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            big ? 'px-4 py-3 sm:px-6' : 'px-3 py-2 text-sm'
          }`}
        >
          <span className="sr-only sm:not-sr-only">{t('search.submit')}</span>
          <ArrowRight className="size-5 rtl:-scale-x-100 sm:hidden" aria-hidden />
        </button>
      </div>
      {errors.q && (
        <p id="deenpath-search-error" role="alert" className="mt-2 text-start text-sm text-red-700">
          {errors.q.message}
        </p>
      )}
    </form>
  )
}
