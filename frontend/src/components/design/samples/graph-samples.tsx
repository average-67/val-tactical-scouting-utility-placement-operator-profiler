import { Bento, Tile } from '@/components/shared/layout/bento'
import { FormCode } from '@/components/shared/charts/form-code'
import { Columns } from '@/components/shared/charts/columns'
import { GapChart } from '@/components/shared/charts/gap-chart'
import { SubHead } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { Against } from '@/components/shared/layout/row'
import { Stack } from '@/components/shared/charts/stack'
import { TimeDots } from '@/components/shared/charts/time-dots'
import { APP } from '@/lib/game/app'
import { scaleTo } from '@/lib/stats/scale'
import { shareCard, sumCard, valueCard } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'
import { signedText, unitCount } from '@/lib/text/units'
import { MONEY, picture, ROWS } from '@/components/design/sample'
import { NOT_DRAWN } from '@/components/design/game-lists'
import { Spec, useSampleState } from '@/components/design/spec'

const GAPS = [200, 900, -400, -1200, 300, 1500]

const amountText = (v: number) => `${v.toLocaleString('en-US')} ${MONEY}`

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

function useSteps() {
  const few = useSampleState() === 'few'
  return GAPS.map((gap, i) => ({
    key: String(i),
    label: i + 1,
    gap,
    few: few || i === 5,
    text: signedText(gap),
    amount: `${((4000 + gap) / 1000).toFixed(1)}k`,
    tip: valueCard(`Step ${i + 1}`, 4000 + gap, {
      league: 4000,
      text: amountText,
      count: few || i === 5 ? unitCount(5) : unitCount(40),
      few: few || i === 5,
      unit: APP.unit,
    }),
  }))
}

function Gap() {
  const steps = useSteps()
  const chart = { steps, least: 1000, axis: 'Step' }
  return (
    <Spec
      title="The gap by step"
      part="GapChart"
      use="The league is the line, the team hangs below it or stands above."
      needs
    >
      <GapChart {...chart} />
    </Spec>
  )
}

const GAMES = Array.from({ length: 40 }, (_, i) => (i * 7) % 5 < 3)

function Code() {
  const few = useSampleState() === 'few'
  return (
    <Spec
      title="The last games as a code"
      part="FormCode"
      use="A small mark in a head: one bar for each game, oldest first, high and lit when it was won."
      needs
    >
      <FormCode won={few ? GAMES.slice(0, 5) : GAMES} />
    </Spec>
  )
}

function PlainGap() {
  const steps = useSteps()
  const chart = { steps, least: 1000, axis: 'Step' }
  return (
    <Spec
      title="Without a league"
      part="GapChart plain"
      use="No legend, and the colour of the data."
      needs
    >
      <GapChart {...chart} steps={steps.map((s) => ({ ...s, amount: undefined }))} plain />
    </Spec>
  )
}

function DenseGap() {
  const steps = useSteps()
  const chart = { steps, least: 1000, axis: 'Step' }
  return (
    <Spec
      title="In a narrow place"
      part="GapChart dense"
      use="Only the widest gap is written."
      needs
    >
      <GapChart {...chart} steps={steps.map((s) => ({ ...s, amount: undefined }))} dense />
    </Spec>
  )
}

const DAY = [
  { name: 'First', fill: 'bg-(--kind-smoke)', counts: [3, 5, 2, 4, 6] },
  { name: 'Second', fill: 'bg-(--kind-flash)', counts: [2, 4, 3, 1, 3] },
  { name: 'Third', fill: 'bg-(--kind-recon)', counts: [1, 3, 1, 2, 2] },
]

function Amounts() {
  const few = useSampleState() === 'few'
  const steps = ROWS.map((r, i) => {
    const parts = DAY.map((d) => ({
      key: d.name,
      value: d.counts[i]!,
      fill: d.fill,
    }))
    const total = parts.reduce((n, p) => n + p.value, 0)
    return { r, parts, total }
  })
  return (
    <Spec
      title="How much does each one do?"
      part="Columns"
      use="Stacked amounts, the total and the face under each column."
      few={APP.unit}
      needs
    >
      {few && <Legend items={[]} />}
      <Legend items={DAY.map((d) => ({ name: d.name, look: d.fill }))} />
      <Columns
        label="Amount by player"
        scale={scaleTo(Math.max(...steps.map((s) => s.total)))}
        steps={steps.map(({ r, parts, total }) => ({
          key: r.name,
          parts,
          few,
          tip: sumCard(
            r.name,
            parts.map((p) => ({
              name: p.key,
              value: String(p.value),
              look: p.fill,
            })),
            { value: String(total) },
            { few, unit: APP.unit },
          ),
          foot: (
            <>
              <span
                className={cn(
                  'mt-1 grid h-7 min-w-9 place-items-center rounded-xs bg-foreground/8 px-1 font-semibold',
                  few && 'text-muted-foreground',
                )}
              >
                {total}
              </span>
              {picture(r.name, 32, 'rounded-full')}
              <span className="max-w-full text-center text-label font-semibold wrap-anywhere sm:truncate">
                {r.name}
              </span>
            </>
          ),
        }))}
      />
    </Spec>
  )
}

const MOMENTS = [
  {
    key: 'one',
    label: 'First moment',
    group: 'Early',
    at: 340,
    league: 372,
    few: false,
  },
  {
    key: 'two',
    label: 'Second moment',
    group: 'Early',
    at: 505,
    league: 460,
    few: false,
  },
  {
    key: 'three',
    label: 'Third moment',
    group: 'Late',
    at: 1105,
    league: 1210,
    few: false,
  },
  {
    key: 'few',
    label: `Few ${APP.unit}`,
    group: 'Late',
    at: 1300,
    league: 1260,
    few: true,
  },
]

function Clock() {
  const few = useSampleState() === 'few'
  return (
    <Spec
      title="When does it happen?"
      part="TimeDots"
      use="The team's dot, the league's grey one, and a line between them."
      needs
    >
      <TimeDots
        label="Moments on a clock"
        format={clock}
        titled
        marks={[
          { key: 'team', name: 'This team', look: 'bg-bar' },
          { key: 'league', name: 'League', look: 'bg-muted-foreground' },
        ]}
        rows={MOMENTS.map(({ at, league, ...r }) => ({
          ...r,
          few: few || r.few,
          value: <Against text={clock(at)} league={clock(league)} few={few || r.few} />,
          dots: [
            { key: 'league', seconds: league },
            { key: 'team', seconds: at },
          ],
          tip: valueCard(r.label, at, {
            league,
            text: clock,
            count: few || r.few ? unitCount(5) : unitCount(40),
            few: few || r.few,
            unit: APP.unit,
          }),
        }))}
      />
    </Spec>
  )
}

const WHOLE = [
  { key: 'a', name: 'Part one', count: 18, fill: 'bg-chart-1', text: '45%' },
  { key: 'b', name: 'Part two', count: 14, fill: 'bg-chart-2', text: '35%' },
  { key: 'c', name: 'The rest', count: 8, fill: 'bg-chart-5', text: '20%' },
]

function Rows() {
  const few = useSampleState() === 'few'
  const parts = few ? WHOLE.map((p, i) => ({ ...p, count: [2, 2, 1][i]! })) : WHOLE
  const total = few ? 5 : 40
  return (
    <Spec
      title="What makes up the whole?"
      part="Stack"
      use="Parts in one thin bar, with the numbers over it or without."
      needs
    >
      <Legend items={parts.map((p) => ({ name: p.name, look: p.fill }))} />
      <Stack
        parts={parts.map((p) => ({
          ...p,
          tip: shareCard(p.name, { count: p.count, total }, { unit: APP.unit }),
        }))}
        total={total}
        few={few}
      />
      <div className="mt-6">
        <SubHead>Without numbers</SubHead>
        <Stack
          parts={DAY.map((d) => ({
            key: d.name,
            count: d.counts[0]!,
            fill: d.fill,
          }))}
          total={DAY.reduce((n, d) => n + d.counts[0]!, 0)}
          few={few}
        />
      </div>
    </Spec>
  )
}

export const GraphSamples = () => (
  <Bento page="design-graphs">
    <Tile id="gap" span={4}>
      <Gap />
    </Tile>
    <Tile id="code" span={4}>
      <Code />
    </Tile>
    <Tile id="plain" span={4}>
      <PlainGap />
    </Tile>
    <Tile id="dense" span={4}>
      <DenseGap />
    </Tile>
    {!NOT_DRAWN.includes('Columns') && (
      <Tile id="columns" span={NOT_DRAWN.includes('TimeDots') ? 12 : 6}>
        <Amounts />
      </Tile>
    )}
    {!NOT_DRAWN.includes('TimeDots') && (
      <Tile id="clock" span={NOT_DRAWN.includes('Columns') ? 12 : 6}>
        <Clock />
      </Tile>
    )}
    <Tile id="stack" span={12}>
      <Rows />
    </Tile>
  </Bento>
)
