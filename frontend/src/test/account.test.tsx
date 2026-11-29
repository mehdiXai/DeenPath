import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TOKEN_KEY } from '../contexts/AuthContext'
import i18n from '../i18n'
import * as account from '../services/account'
import type { User } from '../types/user'
import { safeFrom } from '../utils/navigation'
import { renderAt } from './helpers'
import { allResources } from './resourceMocks'

vi.mock('../services/categories', () => ({ listCategories: vi.fn().mockResolvedValue([]) }))
vi.mock('../services/account', () => ({
  login: vi.fn(), register: vi.fn(), logout: vi.fn().mockResolvedValue({}), getMe: vi.fn(), updateMe: vi.fn(),
  changePassword: vi.fn(), deleteAccount: vi.fn(), listFavorites: vi.fn(), favoriteKeys: vi.fn().mockResolvedValue([]),
  addFavorite: vi.fn(), removeFavorite: vi.fn().mockResolvedValue({}), listHistory: vi.fn(), deleteHistoryEntry: vi.fn().mockResolvedValue({}),
  clearHistory: vi.fn().mockResolvedValue({}), listCollections: vi.fn().mockResolvedValue([]), createCollection: vi.fn(),
  getCollection: vi.fn(), deleteCollection: vi.fn(), addCollectionItem: vi.fn(), removeCollectionItem: vi.fn(),
}))

const USER: User = { id: 1, username: 'amina', email: 'amina@example.com', preferred_language: 'en', history_enabled: true, created_at: '2026-11-29T10:00:00Z' }
const apiError = (status: number, code: string) =>
  new AxiosError(code, 'ERR', undefined, undefined, {
    status, statusText: code, data: { error: { code, message: 'server text' } }, headers: {}, config: { headers: new AxiosHeaders() },
  })

const signedIn = (user: Partial<User> = {}) => {
  localStorage.setItem(TOKEN_KEY, 'stored-token')
  vi.mocked(account.getMe).mockResolvedValue({ ...USER, ...user })
}

describe('authentication', () => {
  beforeEach(async () => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.mocked(account.favoriteKeys).mockResolvedValue([])
    await i18n.changeLanguage('en')
  })

  it('protected pages redirect visitors to log in, then back after login', async () => {
    vi.mocked(account.login).mockResolvedValue({ access_token: 'tok', token_type: 'bearer', expires_at: '', user: USER })
    vi.mocked(account.listHistory).mockResolvedValue({ items: [], total: 0 })
    renderAt('/history')
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Email'), 'amina@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'Correct-horse1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('heading', { name: 'Search history' })).toBeInTheDocument()
    expect(localStorage.getItem(TOKEN_KEY)).toBe('tok')
    expect(screen.getAllByText('amina').length).toBeGreaterThan(0) // user menu
  })

  it('shows a translated message for wrong credentials (never the raw server text)', async () => {
    vi.mocked(account.login).mockRejectedValue(apiError(401, 'invalid_credentials'))
    renderAt('/login')
    await userEvent.type(await screen.findByLabelText('Email'), 'amina@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
    expect(screen.queryByText('server text')).not.toBeInTheDocument()
  })

  it('registers with the current UI language and reports a taken email', async () => {
    await i18n.changeLanguage('ar')
    vi.mocked(account.register).mockRejectedValueOnce(apiError(409, 'email_taken'))
      .mockResolvedValueOnce({ access_token: 'tok', token_type: 'bearer', expires_at: '', user: { ...USER, preferred_language: 'ar' } })
    renderAt('/register')
    await userEvent.type(await screen.findByLabelText('اسم المستخدم'), 'amina')
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), 'amina@example.com')
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'Correct-horse1')
    await userEvent.type(screen.getByLabelText('تأكيد كلمة المرور'), 'Correct-horse1')
    await userEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('يوجد حساب مسجل بهذا البريد الإلكتروني.')
    await userEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }))
    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBe('tok'))
    expect(account.register).toHaveBeenLastCalledWith({ username: 'amina', email: 'amina@example.com', password: 'Correct-horse1', preferred_language: 'ar' })
  })

  it('restores a stored session (keeping the language already chosen in this browser)', async () => {
    signedIn({ preferred_language: 'ar' })
    renderAt('/')
    expect(await screen.findAllByText('amina')).not.toHaveLength(0)
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
  })

  it('drops an invalid stored token', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired')
    vi.mocked(account.getMe).mockRejectedValue(apiError(401, 'unauthorized'))
    renderAt('/')
    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull())
    expect(screen.getAllByRole('link', { name: 'Log in' }).length).toBeGreaterThan(0)
  })

  it('logs out through the API and clears the token', async () => {
    signedIn()
    renderAt('/')
    await userEvent.click((await screen.findAllByRole('button', { name: /amina/ }))[0])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }))
    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull())
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find the right Islamic resources')
    expect(account.logout).toHaveBeenCalledWith('stored-token')
  })

  it('rejects open redirects after login', () => {
    expect(safeFrom('/favorites')).toBe('/favorites')
    expect(safeFrom('//evil.example')).toBe('/')
    expect(safeFrom('https://evil.example')).toBe('/')
    expect(safeFrom(undefined)).toBe('/')
  })
})

describe('personal features', () => {
  beforeEach(async () => {
    localStorage.clear()
    vi.clearAllMocks()
    await i18n.changeLanguage('en')
    signedIn()
  })

  it('saves and removes a favorite from a resource card', async () => {
    vi.mocked(account.favoriteKeys).mockResolvedValue([])
    vi.mocked(account.addFavorite).mockResolvedValue({ id: 7 } as never)
    renderAt('/resources/quran/2%3A255')
    const button = await screen.findByRole('button', { name: 'Save to favorites' })
    await waitFor(() => expect(account.favoriteKeys).toHaveBeenCalled())
    await userEvent.click(button)
    expect(account.addFavorite).toHaveBeenCalledWith({ resource_type: 'quran', external_resource_id: '2:255' })
    expect(await screen.findByText('Saved to favorites')).toBeInTheDocument()
    const saved = screen.getAllByRole('button', { name: 'Remove from favorites' })[0]
    expect(saved).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(saved)
    expect(account.removeFavorite).toHaveBeenCalledWith(7)
  })

  it('cards show resources that are already saved', async () => {
    vi.mocked(account.favoriteKeys).mockResolvedValue([{ id: 3, resource_type: 'quran', external_resource_id: '2:255' }])
    renderAt('/resources/quran/2%3A255')
    expect(await screen.findByRole('button', { name: 'Remove from favorites' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('favorites page groups saved items and keeps references when content is unavailable', async () => {
    const quran = allResources().find((r) => r.type === 'quran')!
    vi.mocked(account.favoriteKeys).mockResolvedValue([])
    vi.mocked(account.listFavorites).mockResolvedValue([
      { id: 1, resource_type: 'quran', external_resource_id: quran.id, resource_reference: quran.reference!, source_metadata: {}, created_at: '', resource: quran },
      { id: 2, resource_type: 'quran', external_resource_id: '9:9', resource_reference: 'At-Tawbah 9:9', source_metadata: {}, created_at: '', resource: null },
    ])
    renderAt('/favorites')
    expect(await screen.findByRole('tab', { name: /Quran/ })).toHaveTextContent('2')
    expect(screen.getByText('At-Tawbah 9:9')).toBeInTheDocument()
    expect(screen.getByText(/temporarily unavailable/)).toBeInTheDocument()
  })

  it('history: repeat, delete one, and clear all with confirmation', async () => {
    vi.mocked(account.listHistory).mockResolvedValue({
      total: 2,
      items: [
        { id: 1, original_query: 'أريد معرفة الأدعية قبل النوم', language: 'ar', detected_topic: 'sleep', created_at: '2026-11-29T10:00:00Z' },
        { id: 2, original_query: 'patience', language: 'en', detected_topic: 'patience', created_at: '2026-11-29T09:00:00Z' },
      ],
    })
    renderAt('/history')
    const repeat = (await screen.findAllByRole('link', { name: 'Search again' }))[1]
    expect(repeat).toHaveAttribute('href', '/search?q=patience')
    await userEvent.click(screen.getByRole('button', { name: 'Delete “patience” from history' }))
    expect(account.deleteHistoryEntry).toHaveBeenCalledWith(2)
    await waitFor(() => expect(screen.queryByText('patience')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Clear history' }))
    const confirm = screen.getByRole('group', { name: 'Delete your whole search history?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Yes' }))
    expect(account.clearHistory).toHaveBeenCalled()
    expect(await screen.findByText('No searches yet')).toBeInTheDocument()
  })

  it('collections: create, and show a duplicate-name error', async () => {
    vi.mocked(account.createCollection)
      .mockResolvedValueOnce({ id: 5, name: 'Before sleep', created_at: '', item_count: 0 })
      .mockRejectedValueOnce(apiError(409, 'collection_exists'))
    renderAt('/collections')
    await screen.findByText('No collections yet')
    await userEvent.type(screen.getByLabelText('New collection name'), 'Before sleep')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('link', { name: /Before sleep/ })).toHaveAttribute('href', '/collections/5')
    await userEvent.type(screen.getByLabelText('New collection name'), 'before sleep')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You already have a collection with this name.')
  })

  it('profile: turning off history updates the account', async () => {
    vi.mocked(account.updateMe).mockResolvedValue({ ...USER, history_enabled: false })
    renderAt('/profile')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Save my search history/ }))
    expect(account.updateMe).toHaveBeenCalledWith({ history_enabled: false })
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Save my search history/ })).not.toBeChecked())
  })
})
