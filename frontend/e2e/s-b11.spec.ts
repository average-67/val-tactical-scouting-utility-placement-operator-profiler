import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test('the team picker search shows a focus ring', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await open(page, `/teams/${APP.team}/report`)
  await page.getByRole('main').getByRole('button', { name: 'Which team are you?' }).click()
  const dialog = page.getByRole('dialog', { name: 'Which team are you?' })
  const input = dialog.getByRole('textbox', { name: 'Search teams' })
  await expect(input).toBeFocused()
  const ring = await input.evaluate((el) => {
    const s = getComputedStyle(el.closest('label')!)
    return {
      style: s.outlineStyle,
      width: parseFloat(s.outlineWidth),
      offset: parseFloat(s.outlineOffset),
    }
  })
  if (process.env.S_SHOT)
    await page.screenshot({
      path: `../docs/img/2026-12-14-claude-S-b11-focus-${process.env.S_SHOT}.png`,
    })
  expect(ring.style).not.toBe('none')
  expect(ring.width).toBeGreaterThanOrEqual(2)
  expect(ring.offset).toBeGreaterThanOrEqual(2)
})
