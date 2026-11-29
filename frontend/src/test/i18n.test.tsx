import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n, { LANGUAGE_STORAGE_KEY } from '../i18n'
import ar from '../i18n/ar.json'
import en from '../i18n/en.json'
import { renderAt } from './helpers'

vi.mock('../services/categories', async () => {
  const { sampleCategory } = await import('./sampleData')
  return { listCategories: vi.fn().mockResolvedValue([sampleCategory]) }
})

/** Flatten keys, folding i18next plural suffixes so ar (6 forms) and en (2 forms) compare equal. */
const keys = (obj: object, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) => {
    const key = `${prefix}${k.replace(/_(zero|one|two|few|many|other)$/, '')}`
    return v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${key}.`) : [key]
  })

describe('translations', () => {
  it('Arabic and English define exactly the same keys', () => {
    expect([...new Set(keys(ar))].sort()).toEqual([...new Set(keys(en))].sort())
  })

  it('arrays have the same length in both languages', () => {
    expect(ar.search.examples).toHaveLength(en.search.examples.length)
    expect(ar.home.how).toHaveLength(en.home.how.length)
    expect(ar.pages.privacy.sections).toHaveLength(en.pages.privacy.sections.length)
  })
})

describe('language switching', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('renders English LTR by default', async () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find the right Islamic resources')
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect(await screen.findByRole('link', { name: /^Travel/ })).toHaveAttribute('href', '/categories/travel')
  })

  it('switches to Arabic RTL, translates the page, and persists the choice', async () => {
    renderAt('/')
    await userEvent.click(screen.getAllByRole('button', { name: 'Language' })[0])
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('اكتشف المصادر الإسلامية المناسبة لحياتك اليومية')
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(document.documentElement).toHaveAttribute('lang', 'ar')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ar')
    expect(await screen.findByText('السفر')).toBeInTheDocument() // category name from the DB, Arabic field
  })

  it('keeps the current page and search query when switching language', async () => {
    renderAt('/search?q=patience')
    await screen.findAllByRole('article')
    await userEvent.click(screen.getAllByRole('button', { name: 'Language' })[0])
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('patience')
    expect(screen.getByRole('searchbox')).toHaveValue('patience')
    expect(screen.getByRole('tab', { name: /القرآن/ })).toBeInTheDocument()
  })
})
