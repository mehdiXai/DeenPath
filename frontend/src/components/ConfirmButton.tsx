import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Two-step button for destructive actions (no browser confirm() popups). */
export default function ConfirmButton({
  children,
  onConfirm,
  confirmLabel,
  className = '',
}: {
  children: ReactNode
  onConfirm: () => void | Promise<void>
  confirmLabel: string
  className?: string
}) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={className}>
        {children}
      </button>
    )
  }
  return (
    <span role="group" aria-label={confirmLabel} className="inline-flex items-center gap-2 text-sm">
      <span className="text-ink/80">{confirmLabel}</span>
      <button type="button" onClick={async () => { await onConfirm(); setAsking(false) }}
        className="rounded-full bg-red-700 px-3 py-1 font-medium text-white hover:bg-red-800">{t('common.yes')}</button>
      <button type="button" onClick={() => setAsking(false)} className="rounded-full border border-primary/20 px-3 py-1 text-ink/80">
        {t('common.cancel')}
      </button>
    </span>
  )
}
