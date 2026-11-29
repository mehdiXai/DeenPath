import { ArrowLeft, FolderOpen, FolderX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'

import ConfirmButton from '../components/ConfirmButton'
import SavedItemCard, { RemoveButton } from '../components/SavedItemCard'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useToast } from '../contexts/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { deleteCollection, getCollection, removeCollectionItem } from '../services/account'
import { errorMessage, isNotFound } from '../utils/errors'

export default function CollectionDetailPage() {
  const { id = '' } = useParams()
  const collectionId = Number(id)
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const detail = useAsync(() => (Number.isInteger(collectionId) && collectionId > 0 ? getCollection(collectionId) : Promise.reject(new Error('bad id'))), [collectionId])
  const [removed, setRemoved] = useState<Set<number>>(new Set())
  useDocumentTitle(detail.data?.name ?? t('nav.collections'))

  const back = (
    <Link to="/collections" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {t('nav.collections')}
    </Link>
  )
  const items = (detail.data?.items ?? []).filter((i) => !removed.has(i.id))

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      {back}
      {detail.status === 'loading' && <LoadingSkeleton count={2} />}
      {detail.status === 'error' &&
        (isNotFound(detail.error) || !(collectionId > 0) ? (
          <EmptyState icon={FolderX} title={t('collections.notFound')} />
        ) : (
          <ErrorState onRetry={detail.retry} />
        ))}
      {detail.data && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-primary"><bdi>{detail.data.name}</bdi></h1>
              <p className="text-muted">{t('collections.items', { count: items.length })}</p>
            </div>
            <ConfirmButton confirmLabel={t('collections.deleteConfirm')}
              onConfirm={async () => {
                try { await deleteCollection(collectionId); navigate('/collections', { replace: true }) } catch (err) { toast(errorMessage(t, err)) }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
              <Trash2 className="size-4" aria-hidden /> {t('collections.delete')}
            </ConfirmButton>
          </header>
          {items.length === 0 ? (
            <EmptyState icon={FolderOpen} title={t('collections.emptyItems')} text={t('collections.emptyItemsText')} />
          ) : (
            <div className="space-y-5">
              {items.map((item) => (
                <SavedItemCard key={item.id} item={item} action={
                  <RemoveButton label={t('collections.removeItem')} onClick={async () => {
                    try { await removeCollectionItem(collectionId, item.id); setRemoved((s) => new Set(s).add(item.id)) } catch (err) { toast(errorMessage(t, err)) }
                  }} />
                } />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
