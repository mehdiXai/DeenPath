import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function PageLoader() {
  const { t } = useTranslation()
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-24 text-muted">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {t('states.loading')}
    </p>
  )
}
