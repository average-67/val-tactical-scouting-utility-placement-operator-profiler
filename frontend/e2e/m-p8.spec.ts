import { expect, test } from './fixtures'
import { APP } from './app'

for (const path of ['spots', 'utility']) {
  test(`${path} asks overview and outline without waiting for the team list`, async ({ page }) => {
    const log: string[] = []
    const label = (u: string) =>
      new URL(u).pathname.replace('/api/', '').replace(`teams/${APP.team}/`, '')
    const isApi = (u: string) => new URL(u).pathname.startsWith('/api/')
    page.on('request', (r) => isApi(r.url()) && log.push(`> ${label(r.url())}`))
    page.on('response', (r) => isApi(r.url()) && log.push(`< ${label(r.url())}`))
    await page.goto(`/teams/${APP.team}/${path}`)
    await page.locator('h1').first().waitFor()
    await page.waitForLoadState('networkidle')
    const first = (what: RegExp) => log.findIndex((l) => what.test(l))
    const asked = (what: RegExp) => log.filter((l) => what.test(l)).length
    const outline = /^> maps\/[^/]+\/outline/
    const answer = path === 'spots' ? /^< spots/ : /^< maps\/utility/
    expect(first(/^> overview/), 'overview asked').toBeGreaterThan(-1)
    expect(first(/^> overview/)).toBeLessThan(first(/^< teams/))
    expect(asked(outline)).toBe(1)
    expect(first(outline)).toBeLessThan(first(answer))
  })
}
