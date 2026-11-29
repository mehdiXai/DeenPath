import { CloudOff, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type { SavedItem } from '../types/user'
import ResourceCard from './resource/ResourceCard'
import { TypeBadge } from './resource/ResourceCardShell'

/** A saved favorite / collection item: live content when available, otherwise its saved reference. */
export default function SavedItemCard({ item, action }: { item: SavedItem; action?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      {item.resource ? (
        <ResourceCard resource={item.resource} />
      ) : (
        <article className="flex items-start gap-3 rounded-2xl border border-dashed border-primary/20 bg-surface p-5">
          <CloudOff className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <div className="space-y-1">
            <TypeBadge type={item.resource_type} />
            <p className="font-medium"><bdi>{item.resource_reference}</bdi></p>
            <p className="text-sm text-muted">{t('favorites.unavailable')}</p>
          </div>
        </article>
      )}
      {action && <div className="flex justify-end">{action}</div>}
    </div>
  )
}

export function RemoveButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
      <Trash2 className="size-4" aria-hidden /> {label ?? t('common.remove')}
    </button>
  )
}
