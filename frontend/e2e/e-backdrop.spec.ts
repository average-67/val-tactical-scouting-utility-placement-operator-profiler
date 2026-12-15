import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test.use({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } })

test('the backdrop caps its resolution and draws no frames once the page is idle', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __clears: number }
    w.__clears = 0
    const clear = CanvasRenderingContext2D.prototype.clearRect
    CanvasRenderingContext2D.prototype.clearRect = function (
      ...a: [number, number, number, number]
    ) {
      if ((this.canvas as HTMLCanvasElement).dataset.scene) w.__clears++
      return clear.apply(this, a)
    }
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, `/teams/${APP.team}`)
  const canvas = page.locator('canvas[data-scene]')
  const size = await canvas.evaluate((c: HTMLCanvasElement) => c.width * c.height)
  await page.waitForTimeout(3500)
  const before = await page.evaluate(() => (window as unknown as { __clears: number }).__clears)
  await page.waitForTimeout(4000)
  const after = await page.evaluate(() => (window as unknown as { __clears: number }).__clears)
  console.log(`backdrop canvas ${size} px, idle frames in 4 s ${after - before}`)
  expect(size).toBeLessThanOrEqual(2.6e6)
  expect(after - before).toBe(0)
})
