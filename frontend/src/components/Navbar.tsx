import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../contexts/AuthContext'
import { ACCOUNT_LINKS } from '../utils/navigation'
import LanguageSwitcher from './LanguageSwitcher'
import Logo from './Logo'
import UserMenu from './UserMenu'

const LINKS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/categories', key: 'nav.categories', end: false },
  { to: '/about', key: 'nav.about', end: false },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-primary/8 text-primary' : 'text-ink/70 hover:text-primary'}`

export default function Navbar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // The menu is "open for a given path": navigating anywhere closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === location.pathname

  return (
    <header className="sticky top-0 z-30 border-b border-primary/10 bg-background/90 backdrop-blur">
      <nav aria-label={t('nav.main')} className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end={l.end} className={linkClass}>
                {t(l.key)}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitcher />
          {user ? (
            <UserMenu />
          ) : (
            <>
              <Link to="/login" className="rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
                {t('nav.register')}
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setOpenAt(open ? null : location.pathname)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
            className="grid size-10 place-items-center rounded-full text-primary hover:bg-primary/5"
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-primary/10 bg-background px-4 pb-4 md:hidden">
          <ul className="flex flex-col gap-1 py-3">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end} className={({ isActive }) => `block ${linkClass({ isActive })}`}>
                  {t(l.key)}
                </NavLink>
              </li>
            ))}
          </ul>
          {user ? (
            <ul className="flex flex-col gap-1 border-t border-primary/10 pt-3">
              {ACCOUNT_LINKS.map(({ to, key, icon: Icon }) => (
                <li key={to}>
                  <NavLink to={to} className={({ isActive }) => `flex items-center gap-2 ${linkClass({ isActive })}`}>
                    <Icon className="size-4" aria-hidden /> {t(key)}
                  </NavLink>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => void logout(() => navigate('/'))} className="w-full rounded-full px-3 py-2 text-start text-sm font-medium text-ink/70">
                  {t('nav.logout')}
                </button>
              </li>
            </ul>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link to="/login" className="rounded-full border border-primary/20 px-4 py-2 text-center text-sm font-medium text-primary">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="rounded-full bg-primary px-4 py-2 text-center text-sm font-medium text-white">
                {t('nav.register')}
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
