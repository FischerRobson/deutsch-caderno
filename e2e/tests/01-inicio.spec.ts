import { expect, sidebarLesson, test } from './base'

test.describe('primeira visita', () => {
  test.use({ tourSeen: false })

  test('abre o Como estudar para quem ainda não estudou', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/como-estudar$/)
    await expect(page.getByText('Willkommen!')).toBeVisible()
  })
})

test('a home lista as lições e só a primeira está aberta', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Deutsch' })).toBeVisible()
  await expect(sidebarLesson(page, 1)).not.toHaveClass(/locked/)
  await expect(sidebarLesson(page, 2)).toHaveClass(/locked/)
  await expect(sidebarLesson(page, 12)).toHaveClass(/locked/)
})

test('uma lição bloqueada explica como abrir', async ({ page }) => {
  await page.goto('/lessons/2')
  await expect(page.getByText(/Esta lição abre quando você concluir a anterior/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Continuar a lição 1/ })).toBeVisible()
})
