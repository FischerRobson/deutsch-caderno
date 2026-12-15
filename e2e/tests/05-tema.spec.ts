import { expect, test } from './base'

test('tema segue o sistema e guarda a escolha', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/progress')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')

  await page.getByRole('button', { name: 'Claro' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')

  await page.getByRole('button', { name: 'Sistema' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html).toHaveAttribute('data-theme', 'light')
})
