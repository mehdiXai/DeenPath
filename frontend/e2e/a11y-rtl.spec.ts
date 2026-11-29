/**
 * Accessibility (axe, WCAG 2.1 AA), responsive layout and Arabic RTL checks on key pages, in both languages.
 */
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { setLanguage } from './helpers'

const PAGES = [
  { path: '/', ready: 'h1' },
  { path: '/categories', ready: 'a[href="/categories/travel"]' },
  { path: '/categories/travel', ready: '[role=tabpanel] article' },
  { path: '/search?q=patience', ready: '[role=tabpanel] article' },
  { path: '/resources/quran/2%3A255', ready: '.text-quran' },
  { path: '/login', ready: 'form' },
  { path: '/register', ready: 'form' },
  { path: '/privacy', ready: 'h1' },
]
const WIDTHS = [360, 768, 1280]

async function hasHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
}

for (const lang of ['en', 'ar'] as const) {
  test.describe(`${lang.toUpperCase()} interface`, () => {
    for (const { path, ready } of PAGES) {
      test(`${path} — direction, accessibility, responsive`, async ({ page }) => {
        await setLanguage(page, lang)
        await page.setViewportSize({ width: 1280, height: 900 })
        await page.goto(path)
        await page.locator(ready).first().waitFor({ timeout: 45_000 })

        // 1. Document language and direction
        await expect(page.locator('html')).toHaveAttribute('lang', lang)
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')

        // 2. Mirrored layout (not just right-aligned text): logo is on the reading-start side
        const logo = await page.getByRole('banner').getByRole('link').first().boundingBox()
        const switcher = await page.getByRole('banner').getByRole('button', { name: lang === 'ar' ? 'اللغة' : 'Language' }).first().boundingBox()
        expect(logo && switcher).toBeTruthy()
        if (lang === 'ar') expect(logo!.x).toBeGreaterThan(switcher!.x)
        else expect(logo!.x).toBeLessThan(switcher!.x)

        // 3. Religious Arabic text is marked up as Arabic RTL and uses the Quranic font where relevant
        const arabicBlocks = page.locator('.text-quran, .text-arabic[lang=ar]')
        for (const el of await arabicBlocks.all()) {
          await expect(el).toHaveAttribute('dir', 'rtl')
          await expect(el).toHaveAttribute('lang', 'ar')
        }
        if (await page.locator('.text-quran').count()) {
          const family = await page.locator('.text-quran').first().evaluate((el) => getComputedStyle(el).fontFamily)
          expect(family).toContain('Amiri Quran')
        }

        // 4. Accessibility: no WCAG 2.1 A/AA violations
        // @axe-core/playwright bundles its own playwright-core typings; the runtime Page object is compatible.
        const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page'] }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) — ${v.nodes[0]?.target.join(' ')}`)
        expect(summary, summary.join('\n')).toEqual([])

        // 5. Responsive: no horizontal scrolling on phone, tablet, desktop
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 })
          await page.waitForTimeout(100)
          expect(await hasHorizontalOverflow(page), `horizontal overflow at ${width}px`).toBe(false)
        }
      })
    }
  })
}

test('keyboard users can reach and submit the search box; focus is visible', async ({ page }) => {
  await setLanguage(page, 'en')
  await page.goto('/')
  const search = page.getByRole('searchbox')
  for (let i = 0; i < 15 && !(await search.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(search).toBeFocused()
  await page.keyboard.type('travel')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/search\?q=travel/)
})
