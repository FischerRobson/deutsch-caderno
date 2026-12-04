import { expect, test } from './base'

test('no celular a navegação de baixo leva ao Treino e o menu abre as lições', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(nav).toBeVisible()
  await nav.getByRole('link', { name: 'Treino' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Treino' })).toBeVisible()

  await nav.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.sidebar').getByText('Die Zahlen')).toBeVisible()
})
