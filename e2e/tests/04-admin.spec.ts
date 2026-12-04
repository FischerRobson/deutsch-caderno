import { expect, sidebarLesson, test } from './base'

test('o admin vê Configurações no menu', async ({ page }) => {
  await page.goto('/')
  await page.locator('.sidebar').getByRole('link', { name: /Configurações/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Configurações' })).toBeVisible()
  const me = page.locator('.admin-user').filter({ hasText: 'Você' })
  await expect(me).toBeVisible()
  await expect(me.getByText('Admin', { exact: true })).toBeVisible()
  await expect(me.getByText(/Ordem normal/)).toBeVisible()
})

test('liberar uma lição abre ela na hora e voltar à ordem normal fecha de novo', async ({ page }) => {
  await page.goto('/config')
  const me = page.locator('.admin-user').filter({ hasText: 'Você' })
  await expect(sidebarLesson(page, 3)).toHaveClass(/locked/)

  await me.getByRole('button', { name: 'Liberar módulos' }).click()
  await me.getByLabel(/^3 · /).check()
  await me.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText(/Módulos atualizados/)).toBeVisible()
  await expect(me.getByText('Liberada a lição 3, além da ordem normal')).toBeVisible()
  await expect(sidebarLesson(page, 3)).not.toHaveClass(/locked/)
  await expect(sidebarLesson(page, 2)).toHaveClass(/locked/)

  await page.goto('/lessons/3')
  await expect(page.getByText(/Esta lição abre quando/)).toHaveCount(0)

  await page.goto('/config')
  await me.getByRole('button', { name: 'Liberar módulos' }).click()
  await me.getByRole('button', { name: 'Voltar à ordem normal' }).click()
  await expect(me.getByText(/Ordem normal/)).toBeVisible()
  await expect(sidebarLesson(page, 3)).toHaveClass(/locked/)
})

test('liberar todos abre todas as lições', async ({ page }) => {
  await page.goto('/config')
  const me = page.locator('.admin-user').filter({ hasText: 'Você' })
  await me.getByRole('button', { name: 'Liberar módulos' }).click()
  await me.getByLabel(/Todos os módulos/).check()
  await me.getByRole('button', { name: 'Salvar' }).click()
  await expect(me.getByText('Todos os módulos liberados')).toBeVisible()
  await expect(page.locator('.sidebar .lesson-link.locked')).toHaveCount(0)

  await me.getByRole('button', { name: 'Liberar módulos' }).click()
  await me.getByRole('button', { name: 'Voltar à ordem normal' }).click()
  await expect(sidebarLesson(page, 2)).toHaveClass(/locked/)
})

test('uso e custos mostram o erro da AWS sem quebrar a página', async ({ page }) => {
  await page.goto('/config?aba=uso')
  await expect(page.getByText(/Métricas indisponíveis/)).toBeVisible()
  await page.getByRole('button', { name: 'Custos' }).click()
  await expect(page.getByText(/A AWS não respondeu/)).toBeVisible()
})
