/**
 * The integration scenario required by the project brief, run twice (Arabic, then English):
 * submit a query → the AI interprets it → the backend queries UmmahAPI → results are normalized
 * and displayed → the user saves a result → it appears in favorites and history.
 */
import { expect, test } from '@playwright/test'

import { collectConsoleErrors, interpretationSource, searchFromHome, setLanguage, uniqueUser } from './helpers'

test.describe.configure({ mode: 'serial' })

test('Arabic journey: register, contextual search, save to favorites and a collection', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await setLanguage(page, 'ar')
  const user = uniqueUser()

  await page.goto('/register')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByLabel('اسم المستخدم').fill(user.username)
  await page.getByLabel('البريد الإلكتروني').fill(user.email)
  await page.getByLabel('كلمة المرور', { exact: true }).fill(user.password)
  await page.getByLabel('تأكيد كلمة المرور').fill(user.password)
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await expect(page.getByRole('button', { name: new RegExp(user.username) })).toBeVisible()

  await searchFromHome(page, 'سأذهب في رحلة غداً، ما الأدعية التي يمكنني قراءتها؟')
  test.info().annotations.push({ type: 'interpreter', description: await interpretationSource(page) })
  // Interpreted as a supplication request → the Duas tab opens with the travel dua from UmmahAPI
  await expect(page.getByRole('tab', { selected: true })).toContainText('الأدعية')
  const first = page.locator('[role=tabpanel] article').first()
  await expect(first).toContainText('Travel')
  await expect(first.locator('[lang=ar][dir=rtl]').first()).toBeVisible() // original Arabic text, RTL
  await expect(first).toContainText('سبب الاقتراح') // explainable ranking label

  await first.getByRole('button', { name: 'حفظ في المفضلة' }).click()
  await expect(first.getByRole('button', { name: 'إزالة من المفضلة' })).toHaveAttribute('aria-pressed', 'true')

  const second = page.locator('[role=tabpanel] article').nth(1)
  await second.getByRole('button', { name: 'إضافة إلى مجموعة' }).click()
  await page.getByLabel('اسم المجموعة الجديدة').fill('أدعية السفر')
  await page.getByRole('button', { name: 'إنشاء' }).click()
  await expect(page.getByText('تمت الإضافة إلى «أدعية السفر»')).toBeVisible()

  await page.goto('/favorites')
  await expect(page.locator('article').first()).toContainText('Travel')
  await page.goto('/history')
  await expect(page.getByRole('link', { name: /سأذهب في رحلة/ }).first()).toBeVisible()
  await page.goto('/collections')
  await page.getByRole('link', { name: /أدعية السفر/ }).click()
  await expect(page.locator('article')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('English journey: log in, search, save, and the result persists after reload', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await setLanguage(page, 'en')
  const user = uniqueUser()
  await page.goto('/register')
  await page.getByLabel('Username').fill(user.username)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByLabel('Confirm password').fill(user.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: new RegExp(user.username) })).toBeVisible()

  await searchFromHome(page, 'I want to learn more about patience in Islam.')
  test.info().annotations.push({ type: 'interpreter', description: await interpretationSource(page) })
  await expect(page.getByText(/Understood as/)).toBeVisible()
  const first = page.locator('[role=tabpanel] article').first()
  await expect(first).toContainText(/patien/i)
  await first.getByRole('button', { name: 'Save to favorites' }).click()
  await expect(first.getByRole('button', { name: 'Remove from favorites' })).toBeVisible()

  await page.reload()
  await expect(page.locator('[role=tabpanel] article').first().getByRole('button', { name: 'Remove from favorites' })).toBeVisible()

  // Open the detail page: navigation + tafsir from the source
  await page.locator('[role=tabpanel] article').first().getByRole('link', { name: 'View details' }).click()
  await expect(page.getByText(/Author:/)).toBeVisible()

  // Log out: personal pages become protected again
  await page.getByRole('button', { name: new RegExp(user.username) }).click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible()
  await page.goto('/favorites')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  expect(errors).toEqual([])
})

test('visitors can search without an account; saving asks them to log in', async ({ page }) => {
  await setLanguage(page, 'en')
  await searchFromHome(page, 'supplications before sleeping')
  await page.locator('[role=tabpanel] article').first().getByRole('button', { name: 'Save to favorites' }).click()
  await expect(page.getByText('Log in to save resources to your favorites.')).toBeVisible()
})

test('ruling questions get the scholar notice', async ({ page }) => {
  await setLanguage(page, 'en')
  await page.goto('/search?q=' + encodeURIComponent('Is listening to music haram?'))
  await expect(page.getByText('DeenPath does not issue religious rulings')).toBeVisible({ timeout: 45_000 })
})
