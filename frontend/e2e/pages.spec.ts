import { expect, test } from './fixtures'
import { APP } from './app'
import {
  THEMES,
  VIEWPORTS,
  open,
  percentsWithoutSample,
  seriousAxe,
  setTheme,
  watch,
} from './helpers'

const url = (path: string, extra = '') => `${path}?vs=${APP.opponent}${extra}`

for (const route of APP.routes) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      test(`${route} loads clean at ${vp.name} in ${theme}`, async ({ page }) => {
        const errors = watch(page)
        await setTheme(page, theme)
        await page.setViewportSize(vp)
        await open(page, url(route))
        await expect(page.locator('h1').first()).toBeVisible()
        await expect(page.locator('h1').first()).not.toBeEmpty()
        expect(errors).toEqual([])
        if (vp.width === 390) {
          const wide = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          )
          expect(wide, 'page scrolls sideways').toBeLessThanOrEqual(0)
        }
      })
    }
  }

  test(`${route} puts a sample beside every percentage`, async ({ page }) => {
    await open(page, url(route))
    expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
  })

  test(`${route} has no serious accessibility issue (1440, light)`, async ({ page }) => {
    await setTheme(page, 'light')
    await page.setViewportSize(VIEWPORTS[0])
    await open(page, url(route))
    expect(await seriousAxe(page)).toEqual([])
  })
}
