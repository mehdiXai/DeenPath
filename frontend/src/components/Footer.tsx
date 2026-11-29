import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import Logo from './Logo'

const YEAR = new Date().getFullYear()
const LINKS = [
  { to: '/about', key: 'footer.about' },
  { to: '/contact', key: 'footer.contact' },
  { to: '/privacy', key: 'footer.privacy' },
  { to: '/terms', key: 'footer.terms' },
]

export default function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-primary/10 bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="max-w-sm space-y-2">
            <Logo />
            <p className="text-sm text-muted">{t('footer.disclaimer')}</p>
          </div>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-ink/70 hover:text-primary">
                    {t(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-1 border-t border-primary/10 pt-6 text-xs text-muted">
          <p>{t('footer.attribution')}</p>
          <p>
            © {YEAR} {t('app.name')}
          </p>
        </div>
      </div>
    </footer>
  )
}
