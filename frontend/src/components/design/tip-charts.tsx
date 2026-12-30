import { Columns } from '@/components/shared/columns'
import { Legend } from '@/components/shared/legend'
import {
  partsCard,
  pairCard,
  seriesCard,
  shareCard,
  sumCard,
  valueCard,
} from '@/lib/stats/tip-cards'
import { scaleTo } from '@/lib/stats/scale'
import { fraction, pct, percentText, type Share, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { SIDES, UNIT } from './sample'
import { useSample, useSampleState } from './spec'
import { TipFrame } from './tip-samples'

const LEAGUE = { count: 210, total: 420 }

const PARTS = [
  { name: 'Part one', count: 18, look: 'bg-chart-1' },
  { name: 'Part two', count: 14, look: 'bg-chart-2' },
  { name: 'Part three', count: 8, look: 'bg-chart-5' },
  { name: 'Part four', count: 5, look: 'bg-chart-3' },
  { name: 'Part five', count: 3, look: 'bg-chart-4' },
  { name: 'Part six', count: 1, look: 'bg-chart-1/50' },
]

function partsOf(share: ReturnType<typeof useSample>, most: number) {
  const counted = PARTS.slice(0, most)
  const total = counted.reduce((sum, p) => sum + p.count, 0)
  const parts = counted.map(({ name, count, look }) => {
    const own = share([count, total])
    return {
      name,
      look,
      size: own.count,
      value: percentText(own),
      note: fraction(own),
    }
  })
  return { parts, whole: share([total, total]) }
}

const wholeOptions = (whole: Share) => ({
  total: whole.total,
  value: whole.total ? String(whole.total) : undefined,
  count: whole.total ? UNIT : undefined,
  unit: UNIT,
  few: whole.total < 8,
})

const POINTS = [52, 48, 55, 61, null, 58, 44, 39, 47, 63, 66, 59].map((value, i) => ({
  name: `Week ${i + 1}`,
  value,
  text: value === null ? '' : `${value}%`,
}))
const LINE_LEAGUE = POINTS.map((_, i) => 50 + (i % 3))

const percentOfValue = (v: number) => `${v}%`

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const BY_DAY = [
  [38, 30],
  [38, 42],
  [52, 12],
  [14, 55],
  [60, 35],
  [48, 40],
] as const
const DAY_LOOKS = ['bg-chart-1', 'bg-chart-2'] as const

const dayCard = (day: string, [one, two]: readonly [number, number]) =>
  sumCard(
    day,
    [one, two].map((n, i) => ({
      name: SIDES[i]!,
      look: DAY_LOOKS[i],
      value: String(n),
      note: UNIT,
    })),
    { value: String(one + two), note: UNIT },
  )

const Advanced = () => (
  <div className="tile rounded-md border border-border bg-card p-4">
    <h3 className="text-section font-semibold">Tooltip, advanced</h3>
    <p className="mt-1 text-label text-muted-foreground">
      Point along the columns, or go through them with Tab: the card glides from one to the next.
    </p>
    <Legend items={SIDES.map((name, i) => ({ name, look: DAY_LOOKS[i]! }))} />
    <Columns
      label="Rounds a day"
      scale={scaleTo(100)}
      steps={BY_DAY.map((counts, i) => ({
        key: DAYS[i]!,
        parts: counts.map((value, n) => ({ key: SIDES[n]!, value, fill: DAY_LOOKS[n]! })),
        tip: dayCard(DAYS[i]!, counts),
        foot: <span className="text-label text-muted-foreground">{DAYS[i]}</span>,
      }))}
    />
  </div>
)

const orNone = (none: boolean, card: TipCard): TipCard =>
  none ? { title: card.title, foot: ['None in this window'] } : card

function cardsOf(share: ReturnType<typeof useSample>, state: string): [string, TipCard][] {
  const none = state === 'none'
  const few = state === 'few'
  const donut = partsOf(share, 3)
  const stack = partsOf(share, PARTS.length)
  const week = share([31, 50])
  const points = POINTS.map((p, i) => {
    if (none) return { ...p, value: null }
    return i === 9 ? { ...p, value: pct(week), text: percentText(week) } : p
  })
  const asked = stack.parts[1]!
  const cases = `${few ? 5 : 31} ${UNIT}`
  return [
    [
      'Share against the league',
      shareCard('Won after the first kill', share([31, 50]), {
        unit: UNIT,
        league: LEAGUE,
      }),
    ],
    [
      'Two sides, one share under 1%',
      pairCard(
        'Won on each side',
        [
          { name: SIDES[0], share: share([31, 50]) },
          { name: SIDES[1], share: share([4, 1200]) },
        ],
        { unit: UNIT },
      ),
    ],
    ['A ring', partsCard('How they end', donut.parts, wholeOptions(donut.whole))],
    [
      'A cut bar, one part asked about',
      partsCard('Where they start', stack.parts, {
        ...wholeOptions(stack.whole),
        sub: asked.name,
        at: 1,
        value: asked.value,
        count: `${asked.note} ${UNIT}`,
      }),
    ],
    [
      'A line with a gap and the league',
      seriesCard('Won by week', points, none ? 0 : 9, {
        league: LINE_LEAGUE,
        text: percentOfValue,
        count: none ? undefined : xOfN(week, UNIT),
        unit: UNIT,
        top: 100,
      }),
    ],
    [
      'One point',
      seriesCard('Won by week', points.slice(0, 1), 0, {
        text: percentOfValue,
        top: 100,
      }),
    ],
    [
      'Amounts',
      orNone(
        none,
        valueCard('Credits spent', 3900, {
          league: 3600,
          text: (v) => `${v.toLocaleString('en-US')} credits`,
          count: cases,
          few,
          unit: UNIT,
        }),
      ),
    ],
    [
      'Clock times, rows only',
      orNone(
        none,
        valueCard('First contact', 34, {
          league: 41,
          text: clock,
          count: cases,
          few,
          unit: UNIT,
        }),
      ),
    ],
  ]
}

export function TipCharts() {
  const share = useSample()
  const state = useSampleState()
  return (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
      <Advanced />
      <TipFrame name="Parts and their total" tip={dayCard(DAYS[1]!, BY_DAY[1])} />
      {cardsOf(share, state).map(([name, tip]) => (
        <TipFrame key={name} name={name} tip={tip} />
      ))}
    </div>
  )
}
