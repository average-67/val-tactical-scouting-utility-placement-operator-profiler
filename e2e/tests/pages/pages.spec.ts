import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { APP } from '../../support/app'
import { expect, open, test } from '../../support/test'

const sizes = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]

function percentsWithoutSample(page: Page) {
  return page.evaluate((allowed) => {
    const sample = /\d+(\/| of )\d+|%, [\d,]+ (games|maps)/
    const out: string[] = []
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim()
      const el = node.parentElement!
      if (!/\d\s?%/.test(text) || !el.checkVisibility() || el.closest('[aria-hidden=true]'))
        continue
      const tip = el.closest('[aria-describedby]')?.getAttribute('aria-describedby') ?? ''
      let found = sample.test(document.getElementById(tip)?.textContent ?? '')
      let box: Element | null = el
      for (
        let up = 0;
        up < 6 && box && box.tagName !== 'SECTION' && !found;
        up += 1, box = box.parentElement
      )
        found = [
          box.textContent,
          ...['title', 'data-tip', 'aria-label'].map((name) => box!.getAttribute(name)),
        ].some((value) => sample.test(value ?? ''))
      if (!found && !allowed.includes(text))
        out.push(`${text.slice(0, 80)}  in ${el.outerHTML.slice(0, 120)}`)
    }
    return out
  }, APP.percentAllowlist)
}

async function seriousViolations(page: Page) {
  await page.addStyleTag({ content: '* { content-visibility: visible !important }' })
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const overlapping = (node: { html: string }) => node.html.includes('absolute grid -trans')
  return result.violations
    .map((v) =>
      v.id === 'target-size' ? { ...v, nodes: v.nodes.filter((n) => !overlapping(n)) } : v,
    )
    .filter((v) => v.nodes.length > 0 && (v.impact === 'serious' || v.impact === 'critical'))
    .map((v) => `${v.id}: ${v.nodes.length} nodes, e.g. ${v.nodes[0]?.target.join(' ')}`)
}

const FILTER_BAR = 72

const tallerThanWindow = (page: Page) =>
  page.evaluate(
    (bar) =>
      [...document.querySelectorAll<HTMLElement>('[data-tile]')]
        .filter((tile) => tile.offsetHeight > innerHeight - bar)
        .map((tile) => `${tile.dataset.tile}: ${tile.offsetHeight}`),
    FILTER_BAR,
  )

for (const size of sizes)
  test.describe(`at ${size.width} px`, () => {
    test.use({ viewport: size })

    for (const { path, heading, shows = [] } of APP.pages)
      test(`${path} is complete, fits and is accessible`, async ({ page }) => {
        await open(page, path)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        if (size === sizes[0])
          for (const text of shows)
            await expect(
              page.getByRole('main').getByText(text).filter({ visible: true }).first(),
            ).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          size.width,
        )
        expect(await percentsWithoutSample(page)).toEqual([])
        expect(await seriousViolations(page)).toEqual([])
        if (size === sizes[0]) expect(await tallerThanWindow(page)).toEqual([])
      })
  })
