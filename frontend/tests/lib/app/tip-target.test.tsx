import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { LeagueNumber } from '@/components/shared/league'
import { Share } from '@/components/shared/share'
import { pickTip } from '@/lib/app/tip-target'
import { tipOn } from '@/lib/app/tips'

afterEach(cleanup)

const picked = (el: Element) => pickTip(el)?.dataset.tip ?? pickTip(el)?.dataset.count

it('gives a count and the league trophy way to a row that already says them', () => {
  render(
    <>
      <p data-tip="Full buy, 12/52 rounds, the league 48%">
        <Share share={{ count: 12, total: 52 }} unit="rounds" percent />
        <LeagueNumber>48%</LeagueNumber>
      </p>
      <p data-tip="Another row">
        <Share share={{ count: 3, total: 9 }} unit="maps" percent />
      </p>
      <LeagueNumber>27%</LeagueNumber>
    </>,
  )
  const [inRow, alone] = screen.getAllByText('league', { exact: false, selector: '.sr-only' })
  expect(picked(screen.getByText('23%', { exact: false }))).toContain('Full buy')
  expect(picked(inRow!.parentElement!)).toContain('Full buy')
  expect(picked(screen.getByText('33%', { exact: false }))).toBe('3/9 maps')
  expect(picked(alone!.parentElement!)).toBe('League')
})

it('drops the name of a picture only when it can be read beside it', () => {
  const name = tipOn<HTMLSpanElement>({ title: 'Jett', quiet: true })
  render(
    <>
      <section>
        <p>
          <span {...name}>a</span>
        </p>
        Jett
      </section>
      <section>
        <p>
          <span {...name}>b</span>
        </p>
        <span className="sr-only">Jett</span> Jettison
      </section>
      <section data-tip="Agents on Haven">
        <p>
          <span {...name}>c</span> Jett
        </p>
      </section>
    </>,
  )
  expect(picked(screen.getByText('a'))).toBeUndefined()
  expect(picked(screen.getByText('b'))).toBe('Jett')
  expect(picked(screen.getByText('c'))).toBe('Agents on Haven')
})

it('names the picture inside a link that lies over it, unless the link covers the row', () => {
  const name = tipOn<HTMLSpanElement>({ title: 'Vandal', quiet: true })
  render(
    <>
      <section data-tip="Full buy">
        <a href="#a" className="go-picture" aria-label="picture">
          <span {...name} />
        </a>
      </section>
      <section data-tip="Full buy">
        <a href="#b" className="go-picture go-whole" aria-label="whole row">
          <span {...name} />
        </a>
      </section>
    </>,
  )
  expect(picked(screen.getByRole('link', { name: 'picture' }))).toBe('Vandal')
  expect(picked(screen.getByRole('link', { name: 'whole row' }))).toBe('Full buy')
})

it('leaves the pointer to a popover trigger inside the row', () => {
  render(
    <div data-tip="the row">
      <button type="button" aria-haspopup="dialog" data-state="closed">
        open
      </button>
      <button type="button" data-state="on">
        toggle
      </button>
    </div>,
  )
  expect(picked(screen.getByText('open'))).toBeUndefined()
  expect(picked(screen.getByText('toggle'))).toBe('the row')
})
