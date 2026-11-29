import { Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import EmptyState from '../components/ui/EmptyState'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export default function NotFoundPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('pages.notFound.title'))
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <EmptyState
        icon={Compass}
        title={t('pages.notFound.title')}
        text={t('pages.notFound.text')}
        action={<Link to="/" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">{t('pages.notFound.home')}</Link>}
      />
    </div>
  )
}
