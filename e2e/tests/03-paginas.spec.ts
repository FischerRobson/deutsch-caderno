import { expect, test } from './base'

const PAGES = [
  ['/treino', 'Treino'],
  ['/flashcards', 'Flashcards'],
  ['/erros', 'Meus erros'],
  ['/pontos-fracos', 'Pontos fracos'],
  ['/numbers', 'Zahlen-Trainer'],
  ['/progress', 'Fortschritt'],
  ['/glossario', 'Glossar'],
  ['/uebersetzer', 'Übersetzer'],
] as const

for (const [path, title] of PAGES) {
  test(`${title} abre sem erro`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    expect(errors).toEqual([])
  })
}
