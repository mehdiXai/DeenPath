import { FolderOpen, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { createCollection, listCollections } from '../services/account'
import type { Collection } from '../types/user'
import { errorMessage } from '../utils/errors'

export default function CollectionsPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('nav.collections'))
  const collections = useAsync(listCollections, [])
  const [created, setCreated] = useState<Collection[]>([])
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<{ name: string }>()
  const all = [...created, ...(collections.data ?? [])]

  const onCreate = async ({ name }: { name: string }) => {
    try {
      const c = await createCollection(name)
      setCreated((list) => [c, ...list])
      reset()
    } catch (err) {
      setError('name', { message: errorMessage(t, err) })
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-primary">{t('nav.collections')}</h1>
        <p className="text-muted">{t('collections.subtitle')}</p>
      </header>
      <form onSubmit={handleSubmit(onCreate)} noValidate className="space-y-1">
        <label htmlFor="collection-name" className="text-sm font-medium text-ink">{t('collections.newName')}</label>
        <div className="flex gap-2">
          <input id="collection-name" dir="auto" maxLength={100} aria-invalid={!!errors.name}
            className="min-w-0 flex-1 rounded-xl border border-primary/15 bg-surface px-3.5 py-2.5 focus:outline-none focus:ring-4 focus:ring-primary/10"
            {...register('name', { validate: (v) => v.trim().length > 0 || t('auth.errors.required') })} />
          <button type="submit" disabled={isSubmitting} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-white hover:bg-primary-light">
            <Plus className="size-4" aria-hidden /> {t('collections.create')}
          </button>
        </div>
        {errors.name && <p role="alert" className="text-sm text-red-700">{errors.name.message}</p>}
      </form>
      {collections.status === 'error' && <ErrorState onRetry={collections.retry} />}
      {collections.status === 'loading' && <div className="grid gap-4 sm:grid-cols-2"><LoadingSkeleton variant="category" count={2} /></div>}
      {collections.status === 'success' && all.length === 0 && (
        <EmptyState icon={FolderOpen} title={t('collections.emptyTitle')} text={t('collections.emptyText')} />
      )}
      {all.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {all.map((c) => (
            <li key={c.id}>
              <Link to={`/collections/${c.id}`} className="flex items-center gap-4 rounded-2xl border border-primary/10 bg-surface p-5 transition hover:border-primary/30 hover:shadow-md">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/8 text-primary"><FolderOpen className="size-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink"><bdi>{c.name}</bdi></span>
                  <span className="text-sm text-muted">{t('collections.items', { count: c.item_count })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
