import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import FormField from '../components/FormField'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { changePassword } from '../services/account'
import { errorMessage } from '../utils/errors'
import { isStrongPassword, PASSWORD_MIN } from '../utils/validation'

const card = 'space-y-4 rounded-2xl border border-primary/10 bg-surface p-5 sm:p-6'

export default function ProfilePage() {
  const { t, i18n } = useTranslation()
  useDocumentTitle(t('nav.profile'))
  const { user, updateProfile, logout, deleteAccount } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const pw = useForm<{ current: string; next: string }>()
  const del = useForm<{ password: string }>()
  const [deleteError, setDeleteError] = useState<string | null>(null)
  if (!user) return null

  const setLanguage = async (lang: 'ar' | 'en') => {
    await i18n.changeLanguage(lang)
    await updateProfile({ preferred_language: lang }).catch((err) => toast(errorMessage(t, err)))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-primary">{t('nav.profile')}</h1>

      <section className={card} aria-labelledby="account-h">
        <h2 id="account-h" className="font-semibold text-ink">{t('profile.account')}</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          <dt className="text-muted">{t('auth.username')}</dt><dd className="sm:col-span-2" dir="ltr">{user.username}</dd>
          <dt className="text-muted">{t('auth.email')}</dt><dd className="sm:col-span-2" dir="ltr">{user.email}</dd>
          <dt className="text-muted">{t('profile.memberSince')}</dt>
          <dd className="sm:col-span-2">{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' }).format(new Date(user.created_at))}</dd>
        </dl>
      </section>

      <section className={card} aria-labelledby="prefs-h">
        <h2 id="prefs-h" className="font-semibold text-ink">{t('profile.preferences')}</h2>
        <fieldset className="space-y-2">
          <legend className="text-sm text-muted">{t('profile.language')}</legend>
          <div className="flex gap-2">
            {(['ar', 'en'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={user.preferred_language === l} onClick={() => setLanguage(l)} lang={l}
                className={`rounded-full border px-4 py-1.5 text-sm ${user.preferred_language === l ? 'border-primary bg-primary text-white' : 'border-primary/20 text-ink/80'}`}>
                {l === 'ar' ? 'العربية' : 'English'}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={user.history_enabled} className="mt-1 size-4 accent-primary"
            onChange={(e) => updateProfile({ history_enabled: e.target.checked }).catch((err) => toast(errorMessage(t, err)))} />
          <span>
            <span className="font-medium text-ink">{t('profile.historyEnabled')}</span>
            <span className="block text-muted">{t('profile.historyHelp')}</span>
          </span>
        </label>
      </section>

      <section className={card} aria-labelledby="pw-h">
        <h2 id="pw-h" className="font-semibold text-ink">{t('profile.changePassword')}</h2>
        <form noValidate className="space-y-4" onSubmit={pw.handleSubmit(async ({ current, next }) => {
          try {
            await changePassword({ current_password: current, new_password: next })
            pw.reset()
            toast(t('profile.passwordChanged'))
          } catch (err) {
            pw.setError('current', { message: errorMessage(t, err) })
          }
        })}>
          <FormField id="current-password" type="password" autoComplete="current-password" dir="ltr" label={t('profile.currentPassword')}
            error={pw.formState.errors.current?.message} {...pw.register('current', { required: t('auth.errors.required') })} />
          <FormField id="new-password" type="password" autoComplete="new-password" dir="ltr" label={t('profile.newPassword')}
            error={pw.formState.errors.next?.message}
            {...pw.register('next', {
              required: t('auth.errors.required'),
              minLength: { value: PASSWORD_MIN, message: t('auth.errors.passwordLength') },
              validate: (v) => isStrongPassword(v) || t('auth.errors.passwordStrength'),
            })} />
          <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-light">{t('profile.changePassword')}</button>
        </form>
      </section>

      <section className={card}>
        <button type="button" onClick={() => logout(() => navigate('/'))}
          className="rounded-xl border border-primary/20 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/5">{t('nav.logout')}</button>
      </section>

      <section className="space-y-4 rounded-2xl border border-red-200 bg-red-50/50 p-5 sm:p-6" aria-labelledby="delete-h">
        <h2 id="delete-h" className="font-semibold text-red-800">{t('profile.deleteTitle')}</h2>
        <p className="text-sm text-ink/80">{t('profile.deleteText')}</p>
        <form noValidate className="space-y-3" onSubmit={del.handleSubmit(async ({ password }) => {
          setDeleteError(null)
          try {
            await deleteAccount(password, () => navigate('/', { replace: true }))
          } catch (err) {
            setDeleteError(errorMessage(t, err))
          }
        })}>
          <FormField id="delete-password" type="password" autoComplete="current-password" dir="ltr" label={t('auth.password')}
            error={del.formState.errors.password?.message ?? deleteError ?? undefined}
            {...del.register('password', { required: t('auth.errors.required') })} />
          <button type="submit" className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-800">{t('profile.deleteButton')}</button>
        </form>
      </section>
    </div>
  )
}
