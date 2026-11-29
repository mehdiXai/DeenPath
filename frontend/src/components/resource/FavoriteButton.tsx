import { Bookmark } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../contexts/AuthContext'
import { useFavorites } from '../../contexts/FavoritesContext'
import { useToast } from '../../contexts/ToastContext'
import type { Resource } from '../../types/resource'
import { errorMessage } from '../../utils/errors'
import ActionButton from './ActionButton'

/** Saves / removes a favorite. Visitors are sent to log in and brought back afterwards. */
export default function FavoriteButton({ resource }: { resource: Pick<Resource, 'type' | 'id'> }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { favoriteId, toggle } = useFavorites()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const saved = favoriteId(resource.type, resource.id) !== undefined

  const onClick = async () => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search, reason: 'favorite' } })
      return
    }
    setBusy(true)
    try {
      toast((await toggle(resource.type, resource.id)) ? t('favorites.added') : t('favorites.removed'))
    } catch (err) {
      toast(errorMessage(t, err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ActionButton
      icon={Bookmark}
      label={saved ? t('favorites.remove') : t('resource.favorite')}
      active={saved}
      aria-pressed={user ? saved : undefined}
      disabled={busy}
      onClick={onClick}
    />
  )
}
