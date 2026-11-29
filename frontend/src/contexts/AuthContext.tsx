import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import * as account from '../services/account'
import { setAuthToken, setUnauthorizedHandler } from '../services/api'
import type { User } from '../types/user'
import { storage } from '../utils/storage'

export const TOKEN_KEY = 'deenpath.token'

interface AuthState {
  user: User | null
  /** true until the stored token (if any) has been checked */
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (data: { username: string; email: string; password: string }) => Promise<User>
  /** `beforeClear` runs just before the session is cleared (e.g. navigate away from a private page,
   *  so the protected route does not bounce the user to the login page). */
  logout: (beforeClear?: () => void) => Promise<void>
  updateProfile: (data: Partial<Pick<User, 'preferred_language' | 'history_enabled'>>) => Promise<void>
  deleteAccount: (password: string, beforeClear?: () => void) => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

/**
 * The JWT is kept in localStorage and sent as a Bearer header (documented trade-off: simple and
 * CSRF-free; XSS is mitigated by React escaping, no raw HTML rendering and a CSP in production).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => Boolean(storage.get(TOKEN_KEY)))

  const clear = useCallback(() => {
    storage.set(TOKEN_KEY, null)
    setAuthToken(null)
    setUser(null)
  }, [])

  /**
   * React Router runs navigate() inside a transition; clearing the user in the same transition makes
   * both updates render together, so a private page never renders "signed out" and bounces to /login.
   */
  const endSession = useCallback(
    (beforeClear?: () => void) =>
      startTransition(() => {
        beforeClear?.()
        clear()
      }),
    [clear],
  )

  const accept = useCallback(
    (token: string, u: User) => {
      storage.set(TOKEN_KEY, token)
      setAuthToken(token)
      setUser(u)
      if (u.preferred_language !== i18n.resolvedLanguage) void i18n.changeLanguage(u.preferred_language)
      return u
    },
    [i18n],
  )

  // Restore a previous session.
  useEffect(() => {
    setUnauthorizedHandler(clear)
    const token = storage.get(TOKEN_KEY)
    if (!token) return
    setAuthToken(token)
    account
      .getMe()
      .then(setUser)
      .catch(clear)
      .finally(() => setLoading(false))
    return () => setUnauthorizedHandler(null)
  }, [clear])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const res = await account.login({ email, password })
        return accept(res.access_token, res.user)
      },
      register: async (data) => {
        const lang = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
        const res = await account.register({ ...data, preferred_language: lang })
        return accept(res.access_token, res.user)
      },
      logout: async (beforeClear) => {
        // Sign out locally first, so closing the tab right after clicking "Log out" can never
        // leave a usable session behind; then revoke that token on the server.
        const token = storage.get(TOKEN_KEY)
        endSession(beforeClear)
        if (token) await account.logout(token).catch(() => undefined)
      },
      updateProfile: async (data) => setUser(await account.updateMe(data)),
      deleteAccount: async (password, beforeClear) => {
        await account.deleteAccount(password)
        endSession(beforeClear)
      },
    }),
    [user, loading, accept, endSession, i18n],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
