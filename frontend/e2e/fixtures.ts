import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

const answers = new Map<string, { status: number; headers: Record<string, string>; body: Buffer }>()

export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route(
      (u) => u.pathname.startsWith('/api/'),
      async (route) => {
        const url = route.request().url()
        if (route.request().method() !== 'GET') return route.continue()
        let hit = answers.get(url)
        if (!hit) {
          let res = await route.fetch()
          for (let i = 0; i < 6 && res.status() === 429; i += 1) {
            await new Promise((r) => setTimeout(r, 5000))
            res = await route.fetch()
          }
          hit = { status: res.status(), headers: res.headers(), body: await res.body() }
          if (hit.status < 400) answers.set(url, hit)
        }
        return route.fulfill(hit)
      },
    )
    await provide(page)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  },
})
