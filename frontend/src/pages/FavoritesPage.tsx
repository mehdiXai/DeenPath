import { Bookmark } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import ResultsTabs from '../components/ResultsTabs'
import SavedItemCard, { RemoveButton } from '../components/SavedItemCard'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useFavorites } from '../contexts/FavoritesContext'
import { useToast } from '../contexts/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { listFavorites } from '../services/account'
import type { ResourceType } from '../types/resource'
import type { SavedItem } from '../types/user'
import { errorMessage } from '../utils/errors'

export default function FavoritesPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('nav.favorites'))
  const toast = useToast()
  const { toggle } = useFavorites()
  const favorites = useAsync(() => listFavorites(), [])
  const [removed, setRemoved] = useState<Set<number>>(new Set())
  const [chosenTab, setTab] = useState<ResourceType | null>(null)

  const items = (favorites.data ?? []).filter((f) => !removed.has(f.id))
  const counts = { quran: 0, dua: 0, hadith: 0 }
  items.forEach((f) => counts[f.resource_type]++)
  // Open the first section that has saved items, unless the user picked one.
  const tab: ResourceType = chosenTab ?? (['quran', 'dua', 'hadith'] as const).find((type) => counts[type] > 0) ?? 'quran'
  const shown = items.filter((f) => f.resource_type === tab)

  const remove = async (f: SavedItem) => {
    try {
      await toggle(f.resource_type, f.external_resource_id)
      setRemoved((s) => new Set(s).add(f.id))
      toast(t('favorites.removed'))
    } catch (err) {
      toast(errorMessage(t, err))
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-primary">{t('nav.favorites')}</h1>
        <p className="text-muted">{t('favorites.subtitle')}</p>
      </header>
      {favorites.status === 'error' && <ErrorState onRetry={favorites.retry} />}
      {favorites.status === 'loading' && <LoadingSkeleton count={2} />}
      {favorites.status === 'success' && items.length === 0 && (
        <EmptyState icon={Bookmark} title={t('favorites.emptyTitle')} text={t('favorites.emptyText')}
          action={<Link to="/" className="text-sm font-medium text-primary hover:underline">{t('nav.home')}</Link>} />
      )}
      {favorites.status === 'success' && items.length > 0 && (
        <>
          <ResultsTabs idPrefix="favorites" active={tab} onSelect={setTab} counts={counts} />
          <div id="favorites-panel" role="tabpanel" aria-labelledby={`favorites-tab-${tab}`} className="space-y-5">
            {shown.length === 0 ? (
              <EmptyState icon={Bookmark} title={t('favorites.emptyTab')} />
            ) : (
              shown.map((f) => <SavedItemCard key={f.id} item={f} action={<RemoveButton onClick={() => remove(f)} />} />)
            )}
          </div>
        </>
      )}
    </div>
  )
}
