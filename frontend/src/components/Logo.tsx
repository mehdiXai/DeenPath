import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export default function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex items-center gap-2.5 font-semibold text-primary">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="text-lg tracking-tight">{t('app.name')}</span>
    </Link>
  )
}
