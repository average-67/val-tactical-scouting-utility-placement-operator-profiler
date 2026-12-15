import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

async function expectPage(dialog: Locator, size: number) {
  await expect(dialog.getByRole('button').filter({ hasText: /\d+ (games|maps)/ })).toHaveCount(size)
  const [, from, to, of] = (await dialog.getByText(/^\d+–\d+ of \d+ teams$/).textContent())!
    .match(/^(\d+)–(\d+) of (\d+)/)!
    .map(Number)
  expect(to - from + 1).toBe(size)
  expect(to).toBeLessThanOrEqual(of)
}

test('the team dialog shows 4 cards under 480 px and 9 above, following resizes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 470, height: 900 })
  await open(page, `/teams/${APP.team}/report`)
  await page.getByRole('main').getByRole('button', { name: 'Which team are you?' }).click()
  const dialog = page.getByRole('dialog', { name: 'Which team are you?' })
  await expectPage(dialog, 4)
  await dialog.getByRole('button', { name: 'Next teams' }).click()
  await dialog.getByRole('button', { name: 'Next teams' }).click()
  await page.setViewportSize({ width: 490, height: 900 })
  await expectPage(dialog, 9)
  await page.setViewportSize({ width: 470, height: 900 })
  await expectPage(dialog, 4)
})
