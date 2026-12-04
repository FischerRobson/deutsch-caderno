import { test as base, expect } from '@playwright/test'

/** Without login the account is "local"; marking its tour as seen keeps the home page from jumping to Como estudar. */
export const test = base.extend<{ tourSeen: boolean }>({
  tourSeen: [true, { option: true }],
  page: async ({ page, tourSeen }, use) => {
    if (tourSeen) {
      await page.addInitScript(() => localStorage.setItem('deutsch.tour.local', '2026-12-03T00:00:00Z'))
    }
    await use(page)
  },
})

export { expect }

export const sidebarLesson = (page: import('@playwright/test').Page, number: number) =>
  page.locator('.sidebar .lesson-list > li').nth(number - 1).locator('.lesson-link')
