import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from '../contexts/AuthContext'

/** Personal pages: wait for the session check, then send visitors to log in (and back afterwards). */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const { t } = useTranslation()
  const location = useLocation()
  if (loading) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-20 text-muted">
        <Loader2 className="size-5 animate-spin" aria-hidden /> {t('states.loading')}
      </p>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <>{children}</>
}
