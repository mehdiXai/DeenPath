import { ExternalLink, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useDocumentTitle } from '../hooks/useDocumentTitle'

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL

export default function ContactPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('pages.contact.title'))
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-primary sm:text-4xl">{t('pages.contact.title')}</h1>
        <p className="text-lg text-muted">{t('pages.contact.intro')}</p>
      </header>
      <section className="rounded-2xl border border-primary/10 bg-surface p-6">
        {CONTACT_EMAIL ? (
          <p className="flex flex-wrap items-center gap-2">
            {t('pages.contact.emailLabel')}
            <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              <Mail className="size-4" aria-hidden /> {CONTACT_EMAIL}
            </a>
          </p>
        ) : (
          <p className="text-muted">{t('pages.contact.noEmail')}</p>
        )}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-ink">{t('pages.contact.contentTitle')}</h2>
        <p className="leading-relaxed text-ink/80">{t('pages.contact.contentText')}</p>
        <a href="https://ummahapi.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
          {t('pages.contact.sourceLink')} <ExternalLink className="size-4" aria-hidden />
        </a>
      </section>
    </article>
  )
}
