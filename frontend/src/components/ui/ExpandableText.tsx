import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Clamps long texts (e.g. full hadith narrations with their chains) with a show more/less toggle. */
export default function ExpandableText({
  children,
  lines = 4,
  threshold = 320,
  length,
}: {
  children: ReactNode
  lines?: 3 | 4 | 6
  threshold?: number
  length: number
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const clamp = { 3: 'line-clamp-3', 4: 'line-clamp-4', 6: 'line-clamp-6' }[lines]
  if (length <= threshold) return <>{children}</>
  return (
    <div>
      <div className={open ? '' : clamp}>{children}</div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="mt-1 text-sm font-medium text-primary-light hover:underline"
      >
        {open ? t('resource.showLess') : t('resource.showMore')}
      </button>
    </div>
  )
}
