import { useTranslation } from 'react-i18next'

import type { ResourceType } from '../types/resource'
import { RESOURCE_TABS } from '../utils/resource'

/** Accessible tab list (arrow keys follow the reading direction) with per-type counts. */
export default function ResultsTabs({
  counts,
  active,
  onSelect,
  idPrefix = 'results',
}: {
  counts?: Partial<Record<ResourceType, number>>
  active: ResourceType
  onSelect: (type: ResourceType) => void
  idPrefix?: string
}) {
  const { t } = useTranslation()
  const focusTab = (i: number) => {
    const next = RESOURCE_TABS[(i + RESOURCE_TABS.length) % RESOURCE_TABS.length]
    onSelect(next)
    document.getElementById(`${idPrefix}-tab-${next}`)?.focus()
  }
  return (
    <div role="tablist" aria-label={t('results.title')} className="flex gap-1 overflow-x-auto rounded-2xl bg-primary/5 p-1">
      {RESOURCE_TABS.map((type, i) => {
        const selected = type === active
        return (
          <button
            key={type}
            id={`${idPrefix}-tab-${type}`}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(type)}
            onKeyDown={(e) => {
              const dir = document.documentElement.dir === 'rtl' ? -1 : 1
              if (e.key === 'ArrowRight') focusTab(i + dir)
              if (e.key === 'ArrowLeft') focusTab(i - dir)
            }}
            className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              selected ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-primary'
            }`}
          >
            {t(`results.tabs.${type}`)}
            {counts?.[type] !== undefined && (
              <span className={`rounded-full px-2 py-0.5 text-xs ${selected ? 'bg-primary text-white' : 'bg-surface/70 text-ink'}`}>
                {counts[type]}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
