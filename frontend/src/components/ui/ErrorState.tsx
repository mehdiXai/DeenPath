import { CloudOff, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function ErrorState({ onRetry, text }: { onRetry?: () => void; text?: string }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-amber-100 text-amber-700">
        <CloudOff className="size-6" aria-hidden />
      </span>
      <h3 className="text-lg font-semibold text-ink">{t('states.errorTitle')}</h3>
      <p className="max-w-md text-muted">{text ?? t('states.errorText')}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light"
        >
          <RotateCw className="size-4" aria-hidden /> {t('states.retry')}
        </button>
      )}
    </div>
  )
}
