import { Info } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'

import AuthCard from '../components/AuthCard'
import FormField from '../components/FormField'
import { useAuth } from '../contexts/AuthContext'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { errorMessage } from '../utils/errors'
import { safeFrom } from '../utils/navigation'
import { EMAIL_RE } from '../utils/validation'

type Form = { email: string; password: string }

export default function LoginPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('nav.login'))
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { reason?: string; from?: string } | null
  const [serverError, setServerError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>()

  if (user) return <Navigate to={safeFrom(state?.from)} replace />

  const onSubmit = async (data: Form) => {
    setServerError(null)
    try {
      await login(data.email, data.password)
      navigate(safeFrom(state?.from), { replace: true })
    } catch (err) {
      setServerError(errorMessage(t, err))
    }
  }

  return (
    <AuthCard title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      {state?.reason === 'favorite' && (
        <p className="mb-5 flex items-start gap-2 rounded-xl bg-gold/10 px-3 py-2 text-sm text-ink">
          <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden /> {t('auth.favoriteReason')}
        </p>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormField id="email" type="email" autoComplete="email" dir="ltr" label={t('auth.email')} error={errors.email?.message}
          {...register('email', { required: t('auth.errors.required'), pattern: { value: EMAIL_RE, message: t('auth.errors.email') } })} />
        <FormField id="password" type="password" autoComplete="current-password" dir="ltr" label={t('auth.password')} error={errors.password?.message}
          {...register('password', { required: t('auth.errors.required') })} />
        {serverError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{serverError}</p>}
        <button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary py-3 font-medium text-white hover:bg-primary-light disabled:opacity-60">
          {isSubmitting ? t('states.loading') : t('auth.loginSubmit')}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        {t('auth.noAccount')}{' '}
        <Link to="/register" state={state} className="font-medium text-primary hover:underline">{t('nav.register')}</Link>
      </p>
    </AuthCard>
  )
}
