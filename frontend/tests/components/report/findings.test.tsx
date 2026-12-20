/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Paper } from '@/components/report/report'
import { FindingsSection } from '@/components/report/sheet-sections'
import { GRID_LINE } from '@/lib/report/csv'

afterEach(cleanup)

const findings = [
  {
    map: 'ascent',
    label: 'Most used utility kind: smoke',
    count: 12,
    total: 20,
  },
  { map: 'bind', label: 'Setup: Omen Dark Cover at B', count: 3, total: 9 },
]

it('gives each map its own page with its lines as x of n', () => {
  render(<FindingsSection findings={findings} />)
  expect(screen.getByLabelText('Ascent findings').className).toContain('rp-page')
  expect(screen.getByLabelText('Bind findings').className).toContain('rp-page')
  expect(screen.getByText(/12 of 20/)).toBeTruthy()
  expect(screen.getByText(/3 of 9/)).toBeTruthy()
})

it('prints the GRID line in the page box and the footer', () => {
  const meta = {
    team: 'A',
    opponent: 'B',
    window: 'Split',
    date: '2026-12-20',
  }
  const { container } = render(
    <Paper meta={meta} credit="c" app="Roundbook" line={GRID_LINE}>
      x
    </Paper>,
  )
  expect(container.querySelector('style')?.textContent).toContain(GRID_LINE)
  expect(container.querySelector('.rp-foot')?.textContent).toContain(GRID_LINE)
})

it('print styles start each map on a new A4 page and keep a line whole', () => {
  const css = readFileSync('src/components/report/report-editor.css', 'utf8')
  const print = css.slice(css.indexOf('@media print'))
  expect(print).toMatch(/\.rp-page \{[^}]*break-before: page/)
  expect(print).toMatch(/\.rp-finding[^{]*\{[^}]*break-inside: avoid/)
  expect(print).toMatch(/\.ed-panel/)
})
