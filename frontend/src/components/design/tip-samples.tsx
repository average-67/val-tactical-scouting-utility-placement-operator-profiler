import { TipBody } from '@/components/shared/tip-body'
import { buttonVariants } from '@/components/ui/button'
import { tipOn } from '@/lib/app/tips'
import { ChartKind, type TipCard, type TipData } from '@/lib/stats/tip'
import { picture, SIDES, UNIT, WHO } from './sample'

const THEMES = [
  { name: 'Game colours', theme: undefined },
  { name: 'Neutral', theme: 'neutral' },
] as const

const TRIGGER =
  'w-fit rounded-sm text-label text-muted-foreground underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:py-2'

type TipFrameProps = { name: string; tip: TipData }

export const TipFrame = ({ name, tip }: TipFrameProps) => (
  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
    <h3 className="text-label font-medium">{name}</h3>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {THEMES.map(({ name: colours, theme }) => (
        <div
          key={colours}
          data-tip-theme={theme}
          className="tip-scope grid grid-cols-[minmax(0,1fr)] content-start justify-items-start gap-2 rounded-md border border-border p-3 [&_.tip-surface]:max-w-[min(20rem,100%)]"
        >
          <TipBody tip={tip} />
          <div>
            <div>
              <span tabIndex={0} {...tipOn(tip)} className={TRIGGER}>
                {colours}, live
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
)

const FLAG = <img src="/flags/dk.svg" alt="" className="h-3 w-4 rounded-[2px] object-cover" />

const LABELS: [string, TipData][] = [
  ['Label', 'Smaller'],
  ['Label with a key', { title: 'Undo', keys: 'Ctrl Z' }],
  ['Label with a colour mark', { title: SIDES[0], look: 'bg-chart-1' }],
  ['Label with a flag', { title: 'Denmark', picture: FLAG }],
  [
    'Name of a picture',
    {
      title: WHO.name,
      sub: WHO.role,
      picture: picture(WHO.name, 20),
      quiet: true,
    },
  ],
]

const PICKED: TipCard = {
  title: WHO.name,
  sub: `${WHO.role}, picked`,
  picture: picture(WHO.name, 36),
  value: '39%',
  count: `12/31 ${UNIT}`,
}

const CARDS: [string, TipData][] = [
  ['Card with a picture and a number', PICKED],
  [
    'Long team name',
    {
      title: 'Pacific Ascension Academy Esports of the Northern Lights',
      sub: 'Won this season',
      value: '54%',
      count: `1,204/2,230 ${UNIT}`,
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

const EDGE_TIP: TipCard = {
  title: 'Won from behind',
  value: '44%',
  count: `22/50 ${UNIT}`,
  league: { value: '38%', count: `420 ${UNIT}` },
  chart: { kind: ChartKind.bars, bars: [{ part: 44, line: 38 }] },
}

export const Edges = () => (
  <div className="grid gap-3">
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
      <a href="#tooltips" {...tipOn(PICKED)} className="go">
        A link: tap follows it, hold shows the tip
      </a>
      <button
        type="button"
        {...tipOn(EDGE_TIP)}
        className={buttonVariants({ variant: 'outline', size: 'touch' })}
      >
        A button
      </button>
    </div>
  </div>
)

export const GRID = 'grid items-start gap-5 @2xl:grid-cols-2 @5xl:grid-cols-3'

export const TipSamples = () => (
  <div className={GRID}>
    {[...LABELS, ...CARDS].map(([name, tip]) => (
      <TipFrame key={name} name={name} tip={tip} />
    ))}
  </div>
)
