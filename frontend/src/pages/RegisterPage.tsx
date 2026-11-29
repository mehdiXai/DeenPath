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
import { EMAIL_RE, isStrongPassword, PASSWORD_MIN, USERNAME_RE } from '../utils/validation'

type Form = { username: string; email: string; password: string; confirm: string }

export default function RegisterPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('nav.register'))
  const { user, register: signUp } = useAuth()
  const navigate = useNavigate()
  const from = safeFrom((useLocation().state as { from?: string } | null)?.from)
  const [serverError, setServerError] = useState<string | null>(null)
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<Form>()

  if (user) return <Navigate to={from} replace />

  const onSubmit = async ({ username, email, password }: Form) => {
    setServerError(null)
    try {
      await signUp({ username, email, password })
      navigate(from, { replace: true })
    } catch (err) {
      setServerError(errorMessage(t, err))
    }
  }

  return (
    <AuthCard title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormField id="username" autoComplete="username" dir="ltr" label={t('auth.username')} error={errors.username?.message}
          {...register('username', { required: t('auth.errors.required'), pattern: { value: USERNAME_RE, message: t('auth.errors.username') } })} />
        <FormField id="email" type="email" autoComplete="email" dir="ltr" label={t('auth.email')} error={errors.email?.message}
          {...register('email', { required: t('auth.errors.required'), pattern: { value: EMAIL_RE, message: t('auth.errors.email') } })} />
        <FormField id="password" type="password" autoComplete="new-password" dir="ltr" label={t('auth.password')} error={errors.password?.message}
          {...register('password', {
            required: t('auth.errors.required'),
            minLength: { value: PASSWORD_MIN, message: t('auth.errors.passwordLength') },
            maxLength: { value: 128, message: t('auth.errors.passwordLength') },
            validate: (v) => isStrongPassword(v) || t('auth.errors.passwordStrength'),
          })} />
        <FormField id="confirm" type="password" autoComplete="new-password" dir="ltr" label={t('auth.confirmPassword')} error={errors.confirm?.message}
          {...register('confirm', { required: t('auth.errors.required'), validate: (v) => v === getValues('password') || t('auth.errors.passwordMatch') })} />
        <p className="text-xs text-muted">{t('auth.privacyNote')} <Link to="/privacy" className="text-primary underline">{t('footer.privacy')}</Link></p>
        {serverError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{serverError}</p>}
        <button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary py-3 font-medium text-white hover:bg-primary-light disabled:opacity-60">
          {isSubmitting ? t('states.loading') : t('auth.registerSubmit')}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        {t('auth.haveAccount')}{' '}
        <Link to="/login" className="font-medium text-primary hover:underline">{t('nav.login')}</Link>
      </p>
    </AuthCard>
  )
}
