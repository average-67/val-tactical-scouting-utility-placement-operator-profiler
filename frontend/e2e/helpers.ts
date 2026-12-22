import { type Page, expect } from '@playwright/test'

export function watch(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`exception: ${e.message}`))
  page.on('response', (r) => {
    const u = new URL(r.url())
    if (u.pathname.startsWith('/api/') && r.status() >= 400)
      errors.push(`api ${r.status()}: ${r.request().method()} ${u.pathname}`)
  })
  return errors
}

export async function setTheme(page: Page, theme: string) {
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
}

export async function open(page: Page, path: string) {
  await page.goto(path)
  await page.locator('h1').first().waitFor()
  await page.waitForLoadState('networkidle')
  await expect(page.getByLabel('Loading')).toHaveCount(0)
}

export function percentsWithoutSample(page: Page, allow: string[]) {
  return page.evaluate((allowed) => {
    const out: string[] = []
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? ''
      if (!/\d+(\.\d+)?\s?%/.test(text)) continue
      const el = n.parentElement!
      if (!el.checkVisibility() || el.closest('[aria-hidden=true]')) continue
      let box: HTMLElement | null = el
      let ok = false
      for (let i = 0; i < 3 && box && !ok; i += 1, box = box.parentElement)
        ok =
          /\d+(\/| of )\d+/.test(box.textContent ?? '') ||
          /\d+(\/| of )\d+/.test(box.getAttribute('title') ?? '')
      if (!ok && !allowed.includes(text.trim()))
        out.push(
          `${text.trim().slice(0, 80)}  <${el.tagName.toLowerCase()} class="${el.className}">`,
        )
    }
    return out
  }, allow)
}
