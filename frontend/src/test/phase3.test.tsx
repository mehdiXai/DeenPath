import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import * as resources from '../services/resources'
import { renderAt } from './helpers'

vi.mock('../services/categories', async () => {
  const { sampleCategory } = await import('./sampleData')
  return { listCategories: vi.fn().mockResolvedValue([sampleCategory]), getCategory: vi.fn().mockResolvedValue(sampleCategory) }
})

describe('live resource UI', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('homepage shows daily discovery with its date and featured resources', async () => {
    renderAt('/')
    expect(await screen.findByText(/Selected for November 29, 2026/)).toBeInTheDocument()
    expect(await screen.findByText('Evening Protection')).toBeInTheDocument()
    expect(screen.getByText('Travel Dua')).toBeInTheDocument()
    expect(screen.queryByText(/Preview mode/)).not.toBeInTheDocument()
  })

  it('homepage daily section shows an error, not an empty box, when every item failed', async () => {
    vi.mocked(resources.getDaily).mockResolvedValueOnce({ date: '2026-11-29', quran: null, dua: null, hadith: null })
    renderAt('/')
    expect(await screen.findByText(/Selected for/)).toBeInTheDocument()
    expect(screen.getAllByText('Something went wrong').length).toBeGreaterThan(0)
  })

  it('Quran detail shows navigation and the English tafsir by default, with its author', async () => {
    renderAt('/resources/quran/2%3A255')
    expect(await screen.findByRole('link', { name: /Previous ayah/ })).toHaveAttribute('href', '/resources/quran/2%3A254')
    expect(screen.getByRole('link', { name: /Next ayah/ })).toHaveAttribute('href', '/resources/quran/2%3A256')
    expect(await screen.findByText('[test tafsir text: ibn_kathir]')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('Author: Hafiz Ibn Kathir')).toBeInTheDocument()
    expect(screen.getByText(/educational reference exactly as provided/)).toBeInTheDocument()
  })

  it('switching tafsir loads the Arabic one with RTL direction', async () => {
    renderAt('/resources/quran/2%3A255')
    await userEvent.click(await screen.findByRole('radio', { name: /Tafsir Muyassar/ }))
    expect(await screen.findByText('[test tafsir text: muyassar]')).toHaveAttribute('dir', 'rtl')
  })

  it('Arabic readers get the Arabic tafsir by default', async () => {
    await i18n.changeLanguage('ar')
    renderAt('/resources/quran/2%3A255')
    expect(await screen.findByText('[test tafsir text: muyassar]')).toBeInTheDocument()
  })

  it('unknown resources show a not-found state', async () => {
    renderAt('/resources/hadith/bukhari-999999')
    expect(await screen.findByText('Resource not found')).toBeInTheDocument()
  })

  it('related resources are listed under an honest heading', async () => {
    vi.mocked(resources.getRelated).mockResolvedValueOnce({
      relation: 'adjacent_verses',
      items: [(await resources.getResource('quran', '2:153')).resource],
    })
    renderAt('/resources/quran/2%3A255')
    expect(await screen.findByRole('heading', { name: 'Surrounding verses' })).toBeInTheDocument()
  })

  it('category page lists real resources and reports an unavailable type', async () => {
    renderAt('/categories/travel')
    const panel = await screen.findByRole('tabpanel')
    // resource_types of the sample category start with "dua", which has no results here
    expect(await within(panel).findByText('No matching resources found')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Quran/ }))
    expect((await within(screen.getByRole('tabpanel')).findAllByRole('article')).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('tab', { name: /Hadith/ }))
    expect(screen.getByText('This resource type could not be loaded right now.')).toBeInTheDocument()
  })
})
