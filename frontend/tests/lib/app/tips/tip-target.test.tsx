import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { LeagueNumber } from '@/components/shared/pictures/league'
import { Share } from '@/components/shared/charts/share'
import { BarList, PairBars, ShareBar } from '@/components/shared/charts/bars'
import { pickTip, tipAt, underPointer } from '@/lib/app/tips/tip-target'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'

afterEach(cleanup)

const picked = (el: Element) => pickTip(el)?.dataset.tip ?? pickTip(el)?.dataset.count

const pointed = (cover: Element, ...under: Element[]) => {
  document.elementsFromPoint = () => [cover, ...under]
  const point = { target: cover, clientX: 0, clientY: 0 } as unknown as PointerEvent
  return picked(underPointer(point) as Element)
}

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

it('shows only the key on a button that prints its name', () => {
  render(<button {...tipOn<HTMLButtonElement>({ title: 'Undo', keys: 'Ctrl Z' })}>Undo</button>)
  expect(tipAt(screen.getByRole('button'))).toBe('Ctrl Z')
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

const share = { count: 40, total: 47 }
const league = { count: 1420, total: 2000 }

it('says only what the tile under the pointer does not say or draw', () => {
  const won = shareCard('After a won pistol', share, { unit: 'rounds' })
  render(
    <>
      <p {...tipOn(won)}>
        After a won pistol 85% <ShareBar share={share} />
      </p>
      <p {...tipOn(won)}>85%</p>
      <p {...tipOn({ ...won, foot: ['Bought before the round'] })}>After a won pistol, 85%</p>
      <p {...tipOn(shareCard('Force buy', share, { league, unit: 'rounds' }))}>
        Force buy 85% <LeagueNumber>71%</LeagueNumber>
      </p>
    </>,
  )
  const [tile, number, noted, beside] = screen.getAllByRole('paragraph').map((p) => tipAt(p))
  expect(tile).toBe('40/47 rounds')
  expect(number).toMatchObject({ title: 'After a won pistol', count: '40/47 rounds' })
  expect(noted).toMatchObject({ value: undefined, count: '40/47 rounds' })
  expect(beside).toBe('40/47 rounds, league 2,000 rounds')
})

it('takes the title of a card for printed, and drops the values of rows that print them all', () => {
  const rows = [
    shareRow('Picked', share, { unit: 'maps' }),
    shareRow('Won', league, { unit: 'maps' }),
  ]
  const beside = [shareRow('Won', share, { unit: 'maps', league })]
  render(
    <>
      <section>
        <h3>Force buy</h3>
        <p {...tipOn(shareCard('Force buy', share, { unit: 'rounds' }))}>85%</p>
      </section>
      <section>
        <h3>
          Gold lead <span hidden>Right is ahead</span>
        </h3>
        <ul>
          <li>
            <p {...tipOn({ title: 'Loki', sub: 'Gold lead', count: '9 games' })}>+58</p>
          </li>
        </ul>
      </section>
      <p {...tipOn({ title: 'Jett', rows })}>Jett 85% 71%</p>
      <p {...tipOn({ title: 'Jett', rows })}>Jett 85%</p>
      <p {...tipOn({ title: 'Jett', rows: beside })}>Jett 85% 71%</p>
      <p {...tipOn({ title: 'Jett', rows: beside })}>Jett 85%</p>
    </>,
  )
  const [titled, under, all, some, both, own] = screen
    .getAllByRole('paragraph')
    .map((p) => tipAt(p))
  expect(titled).toBe('40/47 rounds')
  expect(under).toMatchObject({ title: 'Loki', sub: undefined, count: '9 games' })
  expect(all).toMatchObject({ rows: [{ name: 'Picked', note: '40/47 maps' }, { name: 'Won' }] })
  expect(JSON.stringify(all)).not.toContain('%')
  expect(some).toMatchObject({ rows: [{ value: '85%' }, { value: '71%' }] })
  expect(JSON.stringify(both)).not.toContain('%')
  expect(own).toMatchObject({ rows: [{ value: '85%', league: { value: '71%' } }] })
})

it('gives the pointer the part it is on, through a link over the row, and the keyboard all parts', () => {
  const parts = [shareRow('Attack', share, { unit: 'rounds' })]
  render(
    <p {...tipOn({ title: 'Rifle', count: '51/60 rounds', parts })}>
      <b {...tipOn(shareCard('Attack', share, { unit: 'rounds' }))}>40</b>
      <a href="#a" className="go-whole">
        Rifle
      </a>
    </p>,
  )
  const bar = screen.getByText('40')
  const link = screen.getByRole('link')
  expect(pointed(link, bar, bar.parentElement!)).toBe('Attack\n85%, 40/47 rounds')
  expect(picked(link)).toBe('Rifle\n51/60 rounds')
  expect(tipAt(pickTip(link)!)).toBe('51/60 rounds')
  expect(tipAt(pickTip(link)!, true)).toMatchObject({
    rows: [{ name: 'Attack', value: '85%', note: '40/47 rounds' }],
  })
})

it('opens the tip of a link over a card when nothing under the pointer has one', () => {
  render(
    <section>
      <a
        href="#a"
        className="call-link"
        {...tipOn<HTMLAnchorElement>({ title: 'Jett', count: '63/102 rounds' })}
      >
        Jett
      </a>
      <p>62%</p>
      <img alt="Haven" {...tipOn<HTMLImageElement>({ title: 'Haven' })} />
    </section>,
  )
  const link = screen.getByRole('link')
  expect(pointed(link, screen.getByText('62%'))).toBe('Jett\n63/102 rounds')
  expect(pointed(link, screen.getByAltText('Haven'))).toBe('Haven')
})

it('answers for the part under the button of a row to press, else for the row', () => {
  const flag = (
    <img alt="Cambodia" {...tipOn<HTMLImageElement>({ title: 'Cambodia', quiet: true })} />
  )
  const items = [{ key: 'a', label: 'A Garden', share, note: flag }]
  render(<BarList items={items} onPick={() => {}} />)
  const button = screen.getByRole('button')
  const row = 'A Garden\n85%, 40/47 rounds'
  expect(pointed(button, screen.getByAltText('Cambodia'))).toBe('Cambodia')
  expect(pointed(button, screen.getByText('85%'))).toBe(row)
  expect(picked(button)).toBe(row)
})

it('leaves only the samples when both percents and the bar stand at the place', () => {
  const card = shareCard('Lotus, most played', share, { league, unit: 'series' })
  const even = shareCard('Lotus', share, { league: 85 })
  const twice = shareCard('Lotus', share, { league: 71 })
  const few = shareCard('Lotus', { count: 2, total: 4 }, { league, unit: 'series' })
  render(
    <>
      <p {...tipOn(card)}>
        Lotus <small>most played</small> 85% <LeagueNumber>71%</LeagueNumber>
        <ShareBar share={share} league={league} />
      </p>
      <p {...tipOn(even)}>
        Lotus 85% <ShareBar share={share} />
      </p>
      <p {...tipOn({ ...twice, count: undefined })}>
        Lotus 85% 71% <ShareBar share={share} />
      </p>
      <p {...tipOn({ title: 'Lotus', sub: 'Picked by NRG', count: '4/9 maps' })}>Lotus</p>
      <p {...tipOn({ title: 'Lotus', sub: 'Picked' })}>Picked Lotus</p>
      <p {...tipOn({ title: 'Lotus', count: '5 maps', few: true })}>Lotus, 5 maps</p>
      <p {...tipOn(few)}>Lotus 50% 71%</p>
    </>,
  )
  const [tile, same, nothing, named, printed, sampled, faded] = screen
    .getAllByRole('paragraph')
    .map((p) => tipAt(p))
  expect(tile).toBe('40/47 series, league 2,000 series')
  expect(same).toMatchObject({ value: '85%', league: { value: '85%' } })
  expect(nothing).toBeUndefined()
  expect(named).toMatchObject({ sub: 'Picked by NRG', count: '4/9 maps' })
  expect(printed).toBeUndefined()
  expect(sampled).toBeUndefined()
  expect(faded).toBe('2/4 series, fewer than 8, league 2,000 series')
})

it('keeps both numbers of a comparison, and gives the two sides of a pair to the keyboard', () => {
  const items = [{ key: 'a', label: 'Force buy', share }]
  render(
    <>
      <BarList refName="the role" items={items.map((it) => ({ ...it, ref: league }))} />
      <PairBars names={['Attack', 'Defence']} items={[{ ...items[0]!, a: share, b: league }]} />
    </>,
  )
  const [row, pair] = screen.getAllByRole('listitem')
  expect(tipAt(row!)).toMatchObject({
    value: '85%',
    chart: undefined,
    league: { who: 'Role', value: '71%' },
  })
  expect(tipAt(pair!)).toBeUndefined()
  expect(tipAt(pair!, true)).toMatchObject({
    rows: [
      { name: 'Attack', note: '40/47 rounds' },
      { name: 'Defence', note: '1,420/2,000 rounds' },
    ],
  })
})
