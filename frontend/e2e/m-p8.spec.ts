import { expect, test } from './fixtures'
import { APP } from './app'

test('map page asks overview and outline without waiting for the team list', async ({ page }) => {
  const log: { at: number; what: string }[] = []
  const t0 = Date.now()
  const note = (what: string) => log.push({ at: Date.now() - t0, what })
  const label = (u: string) => new URL(u).pathname.replace('/api/', '').replace(`teams/${APP.team}/`, '') + new URL(u).search
  page.on('request', (r) => new URL(r.url()).pathname.startsWith('/api/') && note(`> ${label(r.url())}`))
  page.on('response', (r) => new URL(r.url()).pathname.startsWith('/api/') && note(`< ${label(r.url())}`))
  await page.goto(`/teams/${APP.team}/spots`)
  await page.locator('h1').first().waitFor()
  await page.waitForLoadState('networkidle')
  console.log(log.map((l) => `${String(l.at).padStart(5)} ${l.what}`).join('\n'))
  const index = (what: string) => log.findIndex((l) => l.what.startsWith(what))
  expect(index('> overview'), 'overview asked').toBeGreaterThan(-1)
  expect(index('> overview')).toBeLessThan(index('< teams'))
  const asked = (what: string) => log.filter((l) => l.what.startsWith(`> ${what}`)).length
  expect(asked('overview')).toBe(1)
  expect(asked('maps/')).toBeLessThanOrEqual(1)
})
