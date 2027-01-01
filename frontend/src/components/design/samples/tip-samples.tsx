import { TipBody } from '@/components/shared/tips/tip-body'
import { buttonVariants } from '@/components/ui/button'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { picture, UNIT, WHO } from '@/components/design/sample'
import { useSample } from '@/components/design/spec'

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

const LABELS: [string, TipData][] = [
  ['Label', 'Smaller'],
  ['Label with a key', { title: 'Undo', keys: 'Ctrl Z' }],
  [
    'Name of a picture',
    {
      title: WHO.name,
      sub: WHO.role,
      quiet: true,
    },
  ],
]

const LONG = 'Pacific Ascension Academy Esports of the Northern Lights'

function useCards() {
  const of = useSample()
  return {
    picked: shareCard(WHO.name, of([12, 31]), {
      unit: UNIT,
      sub: `${WHO.role}, picked`,
      picture: picture(WHO.name, 36),
    }),
    long: shareCard(LONG, of([1204, 2230]), { unit: UNIT, sub: 'Won this season' }),
    behind: shareCard('Won from behind', of([22, 50]), {
      unit: UNIT,
      league: { count: 160, total: 420 },
    }),
  }
}

export function Edges() {
  const { picked, behind } = useCards()
  return (
    <div className="grid gap-3">
      <div className="-mx-4 flex justify-between sm:mx-0">
        {['Left edge', 'Right edge'].map((name) => (
          <span key={name} tabIndex={0} {...tipOn(behind)} className={TRIGGER}>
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
        <a href="#tooltips" {...tipOn(picked)} className="go">
          A link: tap follows it, hold shows the tip
        </a>
        <button
          type="button"
          {...tipOn(behind)}
          className={buttonVariants({ variant: 'outline', size: 'touch' })}
        >
          A button
        </button>
      </div>
    </div>
  )
}

export const GRID = 'grid items-start gap-5 @2xl:grid-cols-2 @5xl:grid-cols-3'

export function TipSamples() {
  const { picked, long } = useCards()
  return (
    <div className={GRID}>
      {LABELS.map(([name, tip]) => (
        <TipFrame key={name} name={name} tip={tip} />
      ))}
      <TipFrame name="Card with a picture and a number" tip={picked} />
      <TipFrame name="Long team name" tip={long} />
    </div>
  )
}
