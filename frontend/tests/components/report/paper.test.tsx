/// <reference types="node" />
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { type Api, EditorCtx } from '@/components/report/editor/dnd'
import { Cover, Paper } from '@/components/report/report'
import { Tile } from '@/components/report/sheet/sheet-tiles'
import { COVER, toggleHidden } from '@/lib/report/draft-ops'
import { emptyDraft } from '@/lib/report/report-store'
import { GRID_LINE } from '@/lib/text/notices'

vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({}) }))

afterEach(cleanup)

it('prints the GRID line in the page box and the footer', () => {
  const meta = {
    team: 'A',
    opponent: 'B',
    window: 'Split',
    date: '2026-12-20',
  }
  const { container } = render(
    <Paper meta={meta} credit="c" app="Vantage" line={GRID_LINE}>
      x
    </Paper>,
  )
  expect(container.querySelector('style')?.textContent).toContain(GRID_LINE)
  expect(container.querySelector('.rp-foot')?.textContent).toContain(GRID_LINE)
})

it('carries the sign and name of the app until the coach takes it off', () => {
  const meta = { team: 'A', opponent: undefined, window: 'Split', date: '2026-12-20' }
  const sheet = (draft = emptyDraft()) => (
    <EditorCtx value={{ draft } as unknown as Api}>
      <Paper meta={meta} credit="c" app="Our app">
        x
      </Paper>
    </EditorCtx>
  )
  const { container, rerender } = render(sheet())
  expect(container.querySelector('.rp-sign')?.textContent).toContain('Our app')
  rerender(sheet(toggleHidden(emptyDraft(), COVER.sign.id)))
  expect(container.querySelector('.rp-sign')).toBeNull()
})

it('fades a bar built on fewer than 8 and names the unit in the singular', () => {
  const { container } = render(
    <ul>
      <Tile k="a" name="few" rate={{ count: 1, total: 1 }} />
      <Tile k="b" name="many" rate={{ count: 8, total: 8 }} />
    </ul>,
  )
  const bars = container.querySelectorAll('.rp-bar i')
  expect([...bars].map((b) => b.className)).toEqual(['dots opacity-few', 'dots'])
  expect(container.textContent).toContain('1/1 round')
})

it('draws the last games of both teams as a code of wins and losses', () => {
  const won = Array.from({ length: 50 }, (_, i) => i % 2 === 0)
  const { getByRole } = render(
    <Cover team="A" facts={[]} form={[{ name: 'A', won }]}>
      x
    </Cover>,
  )
  const code = getByRole('img', { name: /^Last 40 \w+, oldest first: 20 won$/ })
  expect(code.querySelectorAll('.bg-bar')).toHaveLength(20)
})
