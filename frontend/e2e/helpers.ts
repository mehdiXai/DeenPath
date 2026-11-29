import { expect, type Page } from '@playwright/test'

export async function setLanguage(page: Page, lang: 'ar' | 'en') {
  await page.addInitScript((l) => {
    if (!sessionStorage.getItem('e2e-lang-set')) {
      localStorage.setItem('deenpath.lang', l)
      sessionStorage.setItem('e2e-lang-set', '1')
    }
  }, lang)
}

export function uniqueUser() {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
  return { username: `e2e.${id}`, email: `e2e.${id}@example.com`, password: 'E2e-pass-123' }
}

/** Searches from the homepage search box and waits for ranked results. */
export async function searchFromHome(page: Page, query: string) {
  await page.goto('/')
  await page.getByRole('searchbox').fill(query)
  await page.getByRole('searchbox').press('Enter')
  await expect(page.locator('[role=tabpanel] article').first()).toBeVisible({ timeout: 45_000 })
}

/** Which interpreter answered ("ai" or "fallback"), read from the UI badge. */
export async function interpretationSource(page: Page): Promise<'ai' | 'fallback'> {
  const badge = page.getByText(/^(AI interpretation|تفسير بالذكاء الاصطناعي|Keyword search|بحث بالكلمات المفتاحية)$/)
  const text = await badge.innerText()
  return /AI|الذكاء/.test(text) ? 'ai' : 'fallback'
}

export function collectConsoleErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    // 401/404 responses are expected in some flows (e.g. checking a deleted session)
    if (m.type() === 'error' && !/status of 40[1-4]/.test(m.text())) errors.push(m.text())
  })
  return errors
}
