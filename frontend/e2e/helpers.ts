import { appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { type Page, expect } from '@playwright/test'

export const CALLS = join(
  tmpdir(),
  `e2e-api-calls-${(process.env.E2E_BASE_URL ?? '').match(/:(\d+)/)?.[1] ?? 'default'}.txt`,
)

export const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
]
export const THEMES = ['dark', 'light'] as const

export function watch(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`exception: ${e.message}`))
  page.on('response', (r) => {
    const u = new URL(r.url())
    if (u.pathname.startsWith('/api/') && r.status() >= 400)
      errors.push(`api ${r.status()}: ${r.request().method()} ${u.pathname}`)
  })
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.pathname.startsWith('/api/')) appendFileSync(CALLS, `${r.method()} ${u.pathname}\n`)
  })
  return errors
}

export async function openFilters(page: Page) {
  const panel = page.getByRole('dialog', { name: 'All filters' })
  if (!(await panel.isVisible())) await page.getByRole('button', { name: /^Filters \d/ }).click()
  await panel.waitFor()
  return panel
}

export async function setTheme(page: Page, theme: string) {
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
}

export async function open(page: Page, path: string) {
  await page.goto(path)
  await page.locator('h1').first().waitFor()
  await page.waitForLoadState('networkidle')
  await expect(page.getByLabel('Loading')).toHaveCount(0)
  for (const href of await page
    .locator('a[href*="/api/"]')
    .evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).pathname)))
    appendFileSync(CALLS, `GET ${href}\n`)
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

export async function seriousAxe(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const overlapping = (n: { html: string }) => n.html.includes('absolute grid -trans')
  return r.violations
    .map((v) =>
      v.id === 'target-size' ? { ...v, nodes: v.nodes.filter((n) => !overlapping(n)) } : v,
    )
    .filter((v) => v.nodes.length > 0 && (v.impact === 'serious' || v.impact === 'critical'))
    .map(
      (v) => `${v.id} (${v.impact}): ${v.nodes.length} nodes, e.g. ${v.nodes[0]?.target.join(' ')}`,
    )
}
