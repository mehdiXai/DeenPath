import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'

import DuaCard from '../components/resource/DuaCard'
import HadithCard from '../components/resource/HadithCard'
import QuranCard from '../components/resource/QuranCard'
import { AuthProvider } from '../contexts/AuthContext'
import { FavoritesProvider } from '../contexts/FavoritesContext'
import { ToastProvider } from '../contexts/ToastContext'
import preview from './fixtures/preview.json'
import i18n from '../i18n'
import type { DuaResource, HadithResource, QuranResource } from '../types/resource'

const quran = preview.featured[0] as unknown as QuranResource
const dua = preview.daily.dua as unknown as DuaResource
const hadith = preview.daily.hadith as unknown as HadithResource

const wrap = (ui: React.ReactElement) =>
  render(
    <ToastProvider>
      <AuthProvider>
        <FavoritesProvider>
          <MemoryRouter>
            <Routes>
              <Route path="/" element={ui} />
              <Route path="/login" element={<p>login page</p>} />
            </Routes>
          </MemoryRouter>
        </FavoritesProvider>
      </AuthProvider>
    </ToastProvider>,
  )

describe('resource cards', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('Quran card shows the unchanged Arabic, translation, source and reference', () => {
    wrap(<QuranCard resource={quran} />)
    const arabic = screen.getByText(quran.arabic)
    expect(arabic).toHaveAttribute('dir', 'rtl')
    expect(arabic).toHaveAttribute('lang', 'ar')
    expect(screen.getByText(quran.translation!)).toBeInTheDocument()
    expect(screen.getByText('Translation: Saheeh International')).toBeInTheDocument()
    expect(screen.getByText(/Al-Baqarah 2:255/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play recitation' })).toBeInTheDocument()
  })

  it('never fabricates a missing translation', () => {
    wrap(<QuranCard resource={{ ...quran, translation: null, translation_source: null, audio_url: null }} />)
    expect(screen.getByText(/translation is not available from the source/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play recitation' })).not.toBeInTheDocument()
  })

  it('Dua card shows source and reference verbatim and the repeat count', () => {
    wrap(<DuaCard resource={dua} />)
    expect(screen.getByText(dua.source_text!)).toBeInTheDocument()
    expect(screen.getByText(dua.reference!)).toBeInTheDocument()
    expect(screen.getByText('Recite 3 times')).toBeInTheDocument()
  })

  it('Hadith card hides the grade when the source gives none', () => {
    wrap(<HadithCard resource={{ ...hadith, grade: null }} />)
    expect(screen.queryByTitle('Grade (as provided by the source)')).not.toBeInTheDocument()
    wrap(<HadithCard resource={{ ...hadith, grade: 'Sahih' }} />)
    expect(screen.getByTitle('Grade (as provided by the source)')).toHaveTextContent('Sahih')
  })

  it('favorite button sends visitors to log in', async () => {
    wrap(<DuaCard resource={dua} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save to favorites' }))
    expect(screen.getByText('login page')).toBeInTheDocument()
  })

  it('Arabic UI shows the Arabic surah name', async () => {
    await i18n.changeLanguage('ar')
    wrap(<QuranCard resource={quran} />)
    expect(screen.getByText(/سورة البقرة/)).toBeInTheDocument()
  })
})
