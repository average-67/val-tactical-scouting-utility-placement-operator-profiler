/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Paper } from '@/components/report/report'
import { GRID_LINE } from '@/lib/text/notices'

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

it('print styles keep a section whole and leave the editor out', () => {
  const css = readFileSync('src/components/report/report-editor.css', 'utf8')
  const print = css.slice(css.indexOf('@media print'))
  expect(print).toMatch(/\.ed-sec[^{]*\{[^}]*break-inside: avoid/)
  expect(print).toMatch(/\.ed-panel\b[^{}]*\{[^}]*display: none/)
})
