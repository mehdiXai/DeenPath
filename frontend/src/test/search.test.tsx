import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import { search } from '../services/search'
import { renderAt } from './helpers'
import { searchResponse } from './resourceMocks'

vi.mock('../services/categories', () => ({ listCategories: vi.fn().mockResolvedValue([]) }))

const mockOnce = (overrides: Parameters<typeof searchResponse>[1]) =>
  vi.mocked(search).mockImplementationOnce(async (q: string) => searchResponse(q, overrides))

describe('contextual search', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    vi.mocked(search).mockClear()
  })

  it('rejects too-short queries without calling the API', async () => {
    renderAt('/')
    await userEvent.type(screen.getByRole('searchbox'), 'a')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 2 characters')
    expect(search).not.toHaveBeenCalled()
  })

  it('submits, shows loading, then the interpretation and ranked results', async () => {
    vi.mocked(search).mockImplementationOnce((q: string) => new Promise((r) => setTimeout(() => r(searchResponse(q)), 100)))
    renderAt('/')
    await userEvent.type(screen.getByRole('searchbox'), 'patience in hardship')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByRole('tabpanel')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findAllByRole('article')).not.toHaveLength(0)
    expect(search).toHaveBeenCalledWith('patience in hardship')
    expect(screen.getByText('Understood as:', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('AI interpretation')).toBeInTheDocument()
    expect(screen.getByText('Sorted by relevance')).toBeInTheDocument()
  })

  it('labels why each result was suggested', async () => {
    renderAt('/search?q=patience')
    const first = (await screen.findAllByRole('article'))[0]
    expect(within(first).getByText('Matching topic')).toBeInTheDocument()
  })

  it('opens the tab the interpretation prefers and switches tabs', async () => {
    mockOnce({ interpretation: { ...searchResponse('x').interpretation, resource_types: ['dua', 'quran', 'hadith'] } })
    renderAt('/search?q=sleep')
    await screen.findAllByRole('article')
    expect(screen.getByRole('tab', { name: /Duas/ })).toHaveAttribute('aria-selected', 'true')
    expect(within(screen.getByRole('tabpanel')).getByText('Matching category')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Hadith/ }))
    expect(within(screen.getByRole('tabpanel')).getAllByRole('article')[0]).toHaveTextContent("Nawawi's 40 Hadith")
  })

  it('loads more results on demand', async () => {
    renderAt('/search?q=patience&tab=quran')
    expect(await screen.findAllByRole('article')).toHaveLength(5)
    await userEvent.click(screen.getByRole('button', { name: 'Show more results (1 more)' }))
    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(screen.queryByRole('button', { name: /Show more results/ })).not.toBeInTheDocument()
  })

  it('tells the user when the keyword fallback was used', async () => {
    mockOnce({ notices: ['ai_unavailable'], interpretation: { ...searchResponse('x').interpretation, source: 'fallback' } })
    renderAt('/search?q=patience')
    expect(await screen.findByText(/Advanced interpretation is temporarily unavailable/)).toBeInTheDocument()
    expect(screen.getByText('Keyword search')).toBeInTheDocument()
  })

  it('shows the scholar notice for ruling questions', async () => {
    mockOnce({ notices: ['requires_scholar'] })
    renderAt('/search?q=is%20music%20haram')
    expect(await screen.findByText('DeenPath does not issue religious rulings')).toBeInTheDocument()
    expect(screen.getByText(/not an answer or a ruling/)).toBeInTheDocument()
  })

  it('asks for clarification instead of showing empty tabs', async () => {
    mockOnce({ notices: ['needs_clarification'], quran: [], dua: [], hadith: [] })
    renderAt('/search?q=hmm')
    expect(await screen.findByText('Could you describe it a little differently?')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })

  it('shows an honest empty state for a type with no results', async () => {
    mockOnce({ quran: [], dua: [], hadith: [] })
    renderAt('/search?q=something%20rare')
    expect(await screen.findByText('No matching resources found')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('reports a type that could not be loaded', async () => {
    mockOnce({ hadith: [], unavailable: ['hadith'] })
    renderAt('/search?q=patience&tab=hadith')
    expect(await screen.findByText('These results could not be loaded right now.')).toBeInTheDocument()
  })

  it('shows an error state with retry, and a specific message when rate limited', async () => {
    const limited = new AxiosError('429', 'ERR', undefined, undefined, {
      status: 429, statusText: 'Too Many Requests', data: {}, headers: {}, config: { headers: new AxiosHeaders() },
    })
    vi.mocked(search).mockRejectedValueOnce(limited)
    renderAt('/search?q=patience')
    expect(await screen.findByText(/searching very quickly/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findAllByRole('article')).not.toHaveLength(0)
    expect(search).toHaveBeenCalledTimes(2)
  })
})
