import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test.use({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } })

test('the backdrop caps its resolution and frame rate, and draws no frames with the waves off', async ({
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
  const clears = () => page.evaluate(() => (window as unknown as { __clears: number }).__clears)
  await page.waitForTimeout(3500)
  const idleStart = await clears()
  await page.waitForTimeout(2000)
  const idle = (await clears()) - idleStart
  await page.getByRole('button', { name: 'Turn off waves' }).click()
  const offStart = await clears()
  await page.waitForTimeout(2000)
  const off = (await clears()) - offStart
  console.log(`backdrop canvas ${size} px, frames in 2 s: idle ${idle}, waves off ${off}`)
  expect(size).toBeLessThanOrEqual(2.6e6)
  expect(idle).toBeGreaterThan(0)
  expect(idle).toBeLessThanOrEqual(66)
  expect(off).toBe(0)
})
