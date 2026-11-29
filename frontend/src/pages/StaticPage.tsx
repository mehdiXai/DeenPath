import { useTranslation } from 'react-i18next'

import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Renders bilingual text pages (About, Privacy, Terms) from the i18n files. */
export default function StaticPage({ page }: { page: 'about' | 'privacy' | 'terms' }) {
  const { t, i18n } = useTranslation()
  const title = t(`pages.${page}.title`)
  useDocumentTitle(title)
  const sections = t(`pages.${page}.sections`, { returnObjects: true }) as { h: string; p: string }[]
  const updatedKey = `pages.${page}.updated`

  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-primary sm:text-4xl">{title}</h1>
        {i18n.exists(updatedKey) && <p className="text-sm text-muted">{t(updatedKey)}</p>}
      </header>
      {sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-xl font-semibold text-ink">{s.h}</h2>
          <p className="leading-relaxed text-ink/80">{s.p}</p>
        </section>
      ))}
    </article>
  )
}
