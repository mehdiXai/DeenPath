import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TOKEN_KEY } from '../contexts/AuthContext'
import i18n from '../i18n'
import * as account from '../services/account'
import { renderAt } from './helpers'
import { allResources } from './resourceMocks'

vi.mock('../services/categories', () => ({ listCategories: vi.fn().mockResolvedValue([]) }))
vi.mock('../services/account', () => ({
  login: vi.fn(), register: vi.fn(), logout: vi.fn().mockResolvedValue({}), getMe: vi.fn(), updateMe: vi.fn(),
  changePassword: vi.fn(), deleteAccount: vi.fn(), listFavorites: vi.fn(), favoriteKeys: vi.fn().mockResolvedValue([]),
  addFavorite: vi.fn(), removeFavorite: vi.fn(), listHistory: vi.fn(), deleteHistoryEntry: vi.fn(), clearHistory: vi.fn(),
  listCollections: vi.fn().mockResolvedValue([]), createCollection: vi.fn(), getCollection: vi.fn(),
  deleteCollection: vi.fn().mockResolvedValue({}), addCollectionItem: vi.fn(), removeCollectionItem: vi.fn().mockResolvedValue({}),
}))

const USER = { id: 1, username: 'amina', email: 'amina@example.com', preferred_language: 'en' as const, history_enabled: true, created_at: '2026-11-29T10:00:00Z' }
const err = (status: number, code: string) =>
  new AxiosError(code, 'ERR', undefined, undefined, { status, statusText: code, data: { error: { code } }, headers: {}, config: { headers: new AxiosHeaders() } })

describe('profile, collections and session handling', () => {
  beforeEach(async () => {
    localStorage.clear()
    vi.clearAllMocks()
    await i18n.changeLanguage('en')
    localStorage.setItem(TOKEN_KEY, 'tok')
    vi.mocked(account.getMe).mockResolvedValue(USER)
    vi.mocked(account.favoriteKeys).mockResolvedValue([])
    vi.mocked(account.listCollections).mockResolvedValue([])
  })

  it('changes the password and reports a wrong current password', async () => {
    vi.mocked(account.changePassword).mockRejectedValueOnce(err(400, 'invalid_password')).mockResolvedValueOnce({} as never)
    renderAt('/profile')
    await userEvent.type(await screen.findByLabelText('Current password'), 'wrong')
    await userEvent.type(screen.getByLabelText('New password'), 'New-pass-123')
    await userEvent.click(screen.getAllByRole('button', { name: 'Change password' })[0])
    expect(await screen.findByText('The password is incorrect.')).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Current password'))
    await userEvent.clear(screen.getByLabelText('New password'))
    await userEvent.type(screen.getByLabelText('Current password'), 'Correct-horse1')
    await userEvent.type(screen.getByLabelText('New password'), 'New-pass-123')
    await userEvent.click(screen.getAllByRole('button', { name: 'Change password' })[0])
    expect(await screen.findByText('Password changed')).toBeInTheDocument()
    expect(account.changePassword).toHaveBeenLastCalledWith({ current_password: 'Correct-horse1', new_password: 'New-pass-123' })
  })

  it('switching language in the profile saves the preference', async () => {
    vi.mocked(account.updateMe).mockResolvedValue({ ...USER, preferred_language: 'ar' })
    renderAt('/profile')
    await userEvent.click(await screen.findByRole('button', { name: 'العربية', pressed: false }))
    expect(account.updateMe).toHaveBeenCalledWith({ preferred_language: 'ar' })
    await waitFor(() => expect(document.documentElement).toHaveAttribute('dir', 'rtl'))
  })

  it('deletes the account only with the right password', async () => {
    vi.mocked(account.deleteAccount).mockRejectedValueOnce(err(400, 'invalid_password')).mockResolvedValueOnce({} as never)
    renderAt('/profile')
    const pw = await screen.findByLabelText('Password')
    await userEvent.type(pw, 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    expect(await screen.findByText('The password is incorrect.')).toBeInTheDocument()
    await userEvent.clear(pw)
    await userEvent.type(pw, 'Correct-horse1')
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull())
    expect(await screen.findByRole('heading', { level: 1, name: /Find the right Islamic resources/ })).toBeInTheDocument()
  })

  it('collection detail lists items, removes one, and deletes the collection after confirmation', async () => {
    const [a, b] = allResources()
    vi.mocked(account.getCollection).mockResolvedValue({
      id: 5, name: 'Before sleep', created_at: '',
      items: [a, b].map((r, i) => ({ id: i + 1, resource_type: r.type, external_resource_id: r.id, resource_reference: r.reference ?? '', source_metadata: {}, created_at: '', resource: r })),
    })
    renderAt('/collections/5')
    expect(await screen.findByRole('heading', { level: 1, name: 'Before sleep' })).toBeInTheDocument()
    expect(screen.getByText('2 items')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove from collection' })[0])
    expect(account.removeCollectionItem).toHaveBeenCalledWith(5, 1)
    expect(await screen.findByText('1 item')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete collection' }))
    await userEvent.click(within(screen.getByRole('group', { name: /Delete this collection/ })).getByRole('button', { name: 'Yes' }))
    expect(account.deleteCollection).toHaveBeenCalledWith(5)
    expect(await screen.findByRole('heading', { level: 1, name: 'Collections' })).toBeInTheDocument()
  })

  it('unknown or invalid collection ids show not found', async () => {
    vi.mocked(account.getCollection).mockRejectedValue(err(404, 'not_found'))
    renderAt('/collections/999')
    expect(await screen.findByText('Collection not found')).toBeInTheDocument()
  })
})
