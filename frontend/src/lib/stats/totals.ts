import type { OverviewOut, Rate, Unit } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'
import { makeRate, percent, solid } from '@/lib/stats/rate'

export const strongestMap = (maps: OverviewOut['maps']) =>
  maps
    .filter((m) => solid(m.rounds) && percent(m.rounds) >= 55)
    .sort((a, b) => percent(b.rounds) - percent(a.rounds))[0]

const sumRate = (parts: Rate[], unit: Unit): Rate => {
  const [x, n] = parts.filter((p) => !p.hidden).reduce(([a, b], p) => [a + p.x, b + p.n], [0, 0])
  return makeRate(x, n, unit)
}

type Row = { map: string; maps: Rate; rounds: Rate }

const join = (names: string[]) =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

function total(rows: Row[], key: 'maps' | 'rounds', scopeMaps: number) {
  const gone = rows.filter((m) => m[key].hidden)
  const kept = rows.filter((m) => !m[key].hidden)
  const sum = sumRate(
    rows.map((m) => m[key]),
    key,
  )
  const rate = rows.length > 0 && kept.length === 0 ? { ...sum, hidden: true } : sum
  const left = kept.every((m) => !m.maps.hidden)
    ? scopeMaps - kept.reduce((n, m) => n + m.maps.n, 0)
    : 0
  const note =
    gone.length > 0
      ? `Left out: ${join(gone.map((m) => mapTitle(m.map)))}${left > 0 ? ` (${left}/${scopeMaps} maps)` : ''}. Too few games to publish.`
      : undefined
  return { rate, note, suffix: gone.length > 0 ? ' (published only)' : '' }
}

export const publishedTotals = (rows: Row[], scopeMaps: number) => ({
  maps: total(rows, 'maps', scopeMaps),
  rounds: total(rows, 'rounds', scopeMaps),
})

export const roundsFact = (rate: Rate) =>
  rate.hidden ? `too few ${rate.unit} to publish` : `${rate.n} rounds`
