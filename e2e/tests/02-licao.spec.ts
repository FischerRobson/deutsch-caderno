import { expect, test } from './base'

test('a lição 1 mostra as partes', async ({ page }) => {
  await page.goto('/lessons/1')
  await expect(page.getByRole('heading', { level: 1, name: 'Die Zahlen' })).toBeVisible()
  for (const part of ['Lesetext', 'Wortschatz', 'Grammatik', 'Übungen', 'Lösungen']) {
    await expect(page.locator('.part-tabs').getByText(part, { exact: true })).toBeVisible()
  }
})

test('um exercício corrige na hora: certo e errado', async ({ page }) => {
  await page.goto('/lessons/1/uebungen')
  const items = page.locator('.item')
  const first = items.nth(0)
  await first.getByLabel('Resposta 1').fill('vier')
  await first.getByRole('button', { name: 'Verificar' }).click()
  await expect(first).toHaveClass(/item-correct/)

  const second = items.nth(1)
  await second.getByLabel('Resposta 1').fill('zehn')
  await second.getByRole('button', { name: 'Verificar' }).click()
  await expect(second).toHaveClass(/item-wrong/)
})
