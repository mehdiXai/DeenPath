import { ChevronDown, LogOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../contexts/AuthContext'
import { ACCOUNT_LINKS } from '../utils/navigation'

export default function UserMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === location.pathname
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpenAt(null)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) return null
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpenAt(open ? null : location.pathname)}
        className="inline-flex items-center gap-2 rounded-full border border-primary/20 py-1 pe-3 ps-1 text-sm font-medium text-primary hover:bg-primary/5">
        <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-semibold uppercase text-white">{user.username[0]}</span>
        <span dir="ltr">{user.username}</span>
        <ChevronDown className="size-4" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-11 z-40 w-52 rounded-xl border border-primary/15 bg-surface p-1.5 shadow-lg">
          {ACCOUNT_LINKS.map(({ to, key, icon: Icon }) => (
            <Link key={to} to={to} role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-primary/5 hover:text-primary">
              <Icon className="size-4" aria-hidden /> {t(key)}
            </Link>
          ))}
          <button type="button" role="menuitem"
            onClick={() => logout(() => navigate('/'))}
            className="flex w-full items-center gap-2 rounded-lg border-t border-primary/10 px-3 py-2 text-sm text-ink/80 hover:bg-primary/5">
            <LogOut className="size-4 rtl:-scale-x-100" aria-hidden /> {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  )
}
