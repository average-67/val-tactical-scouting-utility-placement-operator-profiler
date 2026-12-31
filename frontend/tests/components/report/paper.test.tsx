/// <reference types="node" />
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { type Api, EditorCtx } from '@/components/report/editor/dnd'
import { followMask } from '@/components/page-head/head-mask'
import { Cover, Paper } from '@/components/report/report'
import { Tile } from '@/components/report/sheet/sheet-tiles'
import { COVER, toggleHidden } from '@/lib/report/draft-ops'
import { emptyDraft } from '@/lib/report/report-store'
import { GRID_LINE } from '@/lib/text/notices'

vi.mock('@/components/page-head/head-mask', () => ({ followMask: vi.fn() }))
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
  expect([...bars].map((b) => b.className)).toEqual(['opacity-few', ''])
  expect(container.textContent).toContain('1/1 round')
})

it('masks the cover picture that arrives after the first draw', () => {
  const cover = (hero?: string) => (
    <Cover team="A" facts={[]} hero={hero}>
      x
    </Cover>
  )
  const { rerender } = render(cover())
  expect(followMask).not.toHaveBeenCalled()
  rerender(cover('art'))
  expect(followMask).toHaveBeenCalledOnce()
})
