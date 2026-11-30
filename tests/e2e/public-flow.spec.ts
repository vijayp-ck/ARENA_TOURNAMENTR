import { expect, test, type Page } from '@playwright/test'

const password = 'ArenaDemo!2026'

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

test('public pages hide private email and phone fields', async ({ page }) => {
  const main = page.locator('main')

  await page.goto('/players')
  await expect(page.getByRole('heading', { name: 'Players', level: 1 })).toBeVisible()
  await expect(main.getByRole('columnheader', { name: 'Email' })).toHaveCount(0)
  await expect(main.getByRole('columnheader', { name: 'Phone' })).toHaveCount(0)

  await main.getByRole('link', { name: 'Nova Kestrel' }).click()
  await expect(page.getByRole('heading', { name: 'Nova Kestrel', level: 1 })).toBeVisible()
  await expect(main).not.toContainText('nova@example.com')
  await expect(main.getByText('Email', { exact: true })).toHaveCount(0)
  await expect(main.getByText('Phone', { exact: true })).toHaveCount(0)

  await page.goto('/teams/team-neon')
  await expect(page.getByRole('heading', { name: 'Roster', level: 2 })).toBeVisible()
  await expect(main.getByRole('columnheader', { name: 'Email' })).toHaveCount(0)
  await expect(main.getByRole('columnheader', { name: 'Phone' })).toHaveCount(0)
  await expect(main).not.toContainText('@example.com')
})

test('unauthenticated admin routes redirect to login', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/login$/)
  await expect(
    page.getByRole('heading', { name: 'Sign in to ARENA LEAGUE', level: 1 }),
  ).toBeVisible()

  await page.goto('/admin/audit')
  await expect(page).toHaveURL(/\/login$/)
})

test('player login cannot access admin audit', async ({ page }) => {
  await signIn(page, 'player@example.com')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText('Operations Console', { exact: true })).toBeVisible()

  await page.goto('/admin/audit')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toHaveCount(0)
  await expect(page.getByText('Search audit trail')).toHaveCount(0)
})

test('admin login can reach the operations console', async ({ page }) => {
  await signIn(page, 'admin@example.com')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText('Operations Console', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Command center', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Audit Log' })).toBeVisible()
})
