import { History, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import ConfirmButton from '../components/ConfirmButton'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { clearHistory, deleteHistoryEntry, listHistory } from '../services/account'
import type { HistoryEntry } from '../types/user'
import { errorMessage } from '../utils/errors'
import { searchPath } from '../utils/search'

const PAGE = 20

export default function HistoryPage() {
  const { t, i18n } = useTranslation()
  useDocumentTitle(t('nav.history'))
  const { user } = useAuth()
  const toast = useToast()
  const first = useAsync(() => listHistory(PAGE, 0), [])
  const [extra, setExtra] = useState<HistoryEntry[]>([])
  const [deleted, setDeleted] = useState<Set<number>>(new Set())
  const [cleared, setCleared] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  const all = cleared ? [] : [...(first.data?.items ?? []), ...extra].filter((h) => !deleted.has(h.id))
  const total = cleared ? 0 : (first.data?.total ?? 0) - deleted.size
  const fmt = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' })

  const remove = async (id: number) => {
    try {
      await deleteHistoryEntry(id)
      setDeleted((s) => new Set(s).add(id))
    } catch (err) {
      toast(errorMessage(t, err))
    }
  }
  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const page = await listHistory(PAGE, (first.data?.items.length ?? 0) + extra.length)
      setExtra((e) => [...e, ...page.items])
    } catch (err) {
      toast(errorMessage(t, err))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-primary">{t('nav.history')}</h1>
          <p className="text-muted">{user?.history_enabled ? t('history.subtitle') : t('history.disabled')}</p>
        </div>
        {all.length > 0 && (
          <ConfirmButton confirmLabel={t('history.clearConfirm')}
            onConfirm={async () => { try { await clearHistory(); setCleared(true) } catch (err) { toast(errorMessage(t, err)) } }}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
            <Trash2 className="size-4" aria-hidden /> {t('history.clear')}
          </ConfirmButton>
        )}
      </header>
      {first.status === 'error' && <ErrorState onRetry={first.retry} />}
      {first.status === 'loading' && <div className="h-40 animate-pulse rounded-2xl bg-primary/8" aria-busy />}
      {first.status === 'success' && all.length === 0 && (
        <EmptyState icon={History} title={t('history.emptyTitle')} text={t('history.emptyText')} />
      )}
      {all.length > 0 && (
        <ul className="divide-y divide-primary/10 rounded-2xl border border-primary/10 bg-surface">
          {all.map((h) => (
            <li key={h.id} className="flex items-center gap-3 px-4 py-3">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <Link to={searchPath(h.original_query)} dir="auto" lang={h.language}
                  className="block truncate text-start font-medium text-ink hover:text-primary">{h.original_query}</Link>
                <p className="text-xs text-muted">
                  {fmt.format(new Date(h.created_at))}
                  {h.detected_topic && <> · <bdi>{h.detected_topic}</bdi></>}
                </p>
              </div>
              <Link to={searchPath(h.original_query)} className="hidden rounded-full px-3 py-1.5 text-sm text-primary hover:bg-primary/5 sm:inline">
                {t('history.repeat')}
              </Link>
              <button type="button" onClick={() => remove(h.id)} aria-label={t('history.deleteOne', { query: h.original_query })}
                className="grid size-8 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-700">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {all.length < total && (
        <button type="button" onClick={loadMore} disabled={loadingMore}
          className="w-full rounded-xl border border-primary/15 bg-surface py-3 text-sm font-medium text-primary hover:border-primary/40 disabled:opacity-60">
          {loadingMore ? t('states.loading') : t('history.loadMore')}
        </button>
      )}
    </div>
  )
}
