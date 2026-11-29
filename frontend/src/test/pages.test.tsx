import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import { getCategory, listCategories } from '../services/categories'
import { renderAt, sampleCategory } from './helpers'

vi.mock('../services/categories', () => ({ listCategories: vi.fn(), getCategory: vi.fn() }))

const notFound = () =>
  new AxiosError('nf', '404', undefined, undefined, {
    status: 404, statusText: 'Not Found', data: {}, headers: {}, config: { headers: new AxiosHeaders() },
  })

describe('pages and navigation', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    vi.mocked(listCategories).mockResolvedValue([sampleCategory])
    vi.mocked(getCategory).mockResolvedValue(sampleCategory)
  })

  it('navigates from the navbar to the categories page', async () => {
    renderAt('/')
    await userEvent.click(screen.getAllByRole('link', { name: 'Categories' })[0])
    expect(await screen.findByRole('heading', { level: 1, name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByText(/not an official religious classification/)).toBeInTheDocument()
  })

  it('category detail shows bilingual data from the API', async () => {
    renderAt('/categories/travel')
    expect(await screen.findByRole('heading', { level: 1, name: 'Travel' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'journey' })).toHaveAttribute('href', '/search?q=journey')
  })

  it('unknown category shows a not-found state', async () => {
    vi.mocked(getCategory).mockRejectedValue(notFound())
    renderAt('/categories/nope')
    expect(await screen.findByText('Category not found')).toBeInTheDocument()
  })

  it('category API error shows a retryable error state', async () => {
    vi.mocked(listCategories).mockRejectedValue(new Error('offline'))
    renderAt('/categories')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('resource detail page loads a resource by type and id', async () => {
    renderAt('/resources/quran/2%3A255')
    expect(await screen.findByText('Ayah')).toBeInTheDocument()
    expect(screen.getAllByText(/Al-Baqarah 2:255/).length).toBeGreaterThan(0)
  })

  it('unknown routes show the 404 page', async () => {
    renderAt('/does/not/exist')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it.each(['/about', '/privacy', '/terms', '/contact'])('footer page %s renders', async (path) => {
    renderAt(path)
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('register form validates password rules and matching', async () => {
    renderAt('/register')
    await userEvent.type(await screen.findByLabelText('Password'), 'abcdefgh')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'different1')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Include at least one letter and one number.')).toBeInTheDocument()
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(screen.getAllByText('This field is required.')).toHaveLength(2)
  })
})
