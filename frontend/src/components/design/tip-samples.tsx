import { TipBody } from '@/components/shared/tip-body'
import { buttonVariants } from '@/components/ui/button'
import { tipOn } from '@/lib/app/tips'
import { fraction, percentText, pct, type Share, unitOf, xOfN } from '@/lib/stats/shapes'
import { ChartKind, pointsGap, type TipCard, type TipData } from '@/lib/stats/tip'
import { picture, UNIT } from './sample'
import { useSample } from './spec'

const THEMES = [
  { name: 'Game colours', theme: undefined },
  { name: 'Neutral', theme: 'neutral' },
] as const

const TRIGGER =
  'w-fit rounded-sm text-label text-muted-foreground underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:py-2'

type TipFrameProps = { name: string; tip: TipData }

/** A tip drawn open in place and as something to point at, in the game's colours and in neutral ones. */
export const TipFrame = ({ name, tip }: TipFrameProps) => (
  <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
    <h3 className="text-label font-medium">{name}</h3>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
      {THEMES.map(({ name: colours, theme }) => (
        <div
          key={colours}
          data-tip-theme={theme}
          className="tip-scope grid grid-cols-[minmax(0,1fr)] content-start justify-items-start gap-2 rounded-md border border-border p-3 [&_.tip-surface]:max-w-[min(20rem,100%)]"
        >
          <TipBody tip={tip} />
          <span tabIndex={0} {...tipOn(tip)} className={TRIGGER}>
            {colours}, live
          </span>
        </div>
      ))}
    </div>
  </div>
)

const FLAG = <img src="/flags/dk.svg" alt="" className="h-3 w-4 rounded-[2px] object-cover" />

const LABELS: [string, TipData][] = [
  ['Label', 'Smaller'],
  ['Label with a key', { title: 'Undo', keys: 'Ctrl Z' }],
  ['Label with a colour mark', { title: 'Attack', look: 'bg-chart-1' }],
  ['Label with a flag', { title: 'Denmark', picture: FLAG }],
  [
    'Name of a picture',
    { title: 'Jett', sub: 'Duelist', picture: picture('Jett', 20), quiet: true },
  ],
  ['Old text, until its page moves over', 'Full buy\n34% (120/350 rounds)'],
]

const LEAGUE = { count: 210, total: 420 }

function shareSample(share: Share): TipCard {
  const title = 'Rounds won after the first kill'
  if (!share.total) return { title, foot: ['None in this window'] }
  return {
    title,
    unit: UNIT,
    value: percentText(share),
    count: `${fraction(share)} ${unitOf(share.total, UNIT)}`,
    few: share.total < 8,
    chart: { kind: ChartKind.bars, bars: [{ part: pct(share), line: pct(LEAGUE) }] },
    rows: [{ league: true, name: 'League', value: percentText(LEAGUE), note: xOfN(LEAGUE, UNIT) }],
    gap: pointsGap(pct(share), pct(LEAGUE)),
  }
}

const AGENT: TipCard = {
  title: 'Jett',
  sub: 'Duelist, picked',
  picture: picture('Jett', 36),
  value: '39%',
  count: '12/31 maps',
}

function cardsOf(share: ReturnType<typeof useSample>): [string, TipData][] {
  const [own, other] = [share([31, 50]), share([2, 6])]
  return [
    ['Card with a picture and a number', AGENT],
    [
      'Card with rows',
      {
        title: 'Jett',
        sub: 'Duelist, on 31 maps',
        picture: picture('Jett', 36),
        rows: [
          { name: 'Kills a map', value: '18.2' },
          { name: 'Deaths a map', value: '13.1' },
          { name: 'Assists a map', value: '4.0' },
        ],
      },
    ],
    ['Bar with the league line', shareSample(share([31, 50]))],
    [
      'Two bars, one with few cases',
      {
        title: 'Pistol rounds won',
        unit: UNIT,
        chart: {
          kind: ChartKind.bars,
          bars: [own, other].map((s, i) => ({
            name: ['Attack', 'Defence'][i],
            look: ['bg-chart-1', 'bg-chart-2'][i],
            part: pct(s),
            value: percentText(s),
            note: fraction(s),
            few: s.total < 8,
          })),
        },
      },
    ],
    [
      'Icons and a foot line',
      {
        title: 'Haven',
        sub: 'Agents picked here',
        strips: [
          {
            name: 'Most picked',
            icons: ['Jett', 'Omen', 'Sova'].map((name) => ({ name, icon: picture(name, 24) })),
          },
        ],
        foot: ['Counted on maps with a full round list'],
      },
    ],
    [
      'Long team name',
      {
        title: 'Pacific Ascension Academy Esports of the Northern Lights',
        sub: 'Maps won this season',
        value: '54%',
        count: '1,204/2,230 maps',
        rows: [
          {
            look: 'bg-chart-2',
            name: 'Pacific Ascension Academy Esports of the Northern Lights',
            value: '54%',
            note: '1,204/2,230',
          },
        ],
      },
    ],
  ]
}

const EDGE_TIP: TipCard = {
  title: 'Retakes won',
  value: '44%',
  count: '22/50 rounds',
  chart: { kind: ChartKind.bars, bars: [{ part: 44, line: 38 }] },
  rows: [{ league: true, name: 'League', value: '38%', note: '420 rounds' }],
}

const Edges = () => (
  <div className="grid gap-3">
    <h3 className="text-label font-medium">
      At the edges, in a scrolling box, on a link and a button
    </h3>
    <div className="-mx-4 flex justify-between sm:mx-0">
      {['Left edge', 'Right edge'].map((name) => (
        <span key={name} tabIndex={0} {...tipOn(EDGE_TIP)} className={TRIGGER}>
          {name}
        </span>
      ))}
    </div>
    <ul
      aria-label="Scrolling box"
      className="h-24 overflow-y-auto rounded-md border border-border p-2"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <li key={i}>
          <span tabIndex={0} {...tipOn(`Round ${i + 1}`)} className={TRIGGER}>
            Row {i + 1}
          </span>
        </li>
      ))}
    </ul>
    <div className="flex flex-wrap items-center gap-3">
      <a href="#tooltips" {...tipOn(AGENT)} className="go">
        A link: tap follows it, hold shows the tip
      </a>
      <button type="button" {...tipOn(EDGE_TIP)} className={buttonVariants({ variant: 'outline' })}>
        A button
      </button>
    </div>
  </div>
)

export function TipSamples() {
  const share = useSample()
  return (
    <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-5">
      {[...LABELS, ...cardsOf(share)].map(([name, tip]) => (
        <TipFrame key={name} name={name} tip={tip} />
      ))}
      <Edges />
    </div>
  )
}
