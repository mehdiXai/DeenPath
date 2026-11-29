/** Gemini is unavailable on this instance (invalid key, rejected by the real API): the platform must keep working. */
import { expect, test } from '@playwright/test'

import { searchFromHome, setLanguage } from './helpers'

for (const [lang, query, expectedTab] of [
  ['ar', 'أريد معرفة الأدعية قبل النوم', 'الأدعية'],
  ['en', 'I am traveling tomorrow. What supplications can I read?', 'Duas'],
] as const) {
  test(`keyword fallback serves real results (${lang})`, async ({ page }) => {
    await setLanguage(page, lang)
    await searchFromHome(page, query)
    await expect(page.getByText(lang === 'ar' ? 'بحث بالكلمات المفتاحية' : 'Keyword search', { exact: true })).toBeVisible()
    await expect(page.getByText(lang === 'ar' ? /التفسير المتقدم غير متاح مؤقتًا/ : /Advanced interpretation is temporarily unavailable/)).toBeVisible()
    await expect(page.getByRole('tab', { selected: true })).toContainText(expectedTab)
    await expect(page.locator('[role=tabpanel] article').first()).toContainText(/Sleep|Travel/)
  })
}

test('the API reports the fallback explicitly', async ({ request }) => {
  const res = await request.post('/api/search', { data: { query: 'patience' } })
  expect(res.ok()).toBeTruthy()
  const body = await res.json()
  expect(body.interpretation.source).toBe('fallback')
  expect(body.notices).toContain('ai_unavailable')
  expect(body.quran.length).toBeGreaterThan(0)
})
