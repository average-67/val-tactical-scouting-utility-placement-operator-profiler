import { fraction, isSmall, percentText, type Share, unitOf } from '@/lib/stats/shapes'
import type { TipCard, TipRow } from '@/lib/stats/tip'
import { picture, ROWS, UNIT, WHO } from './sample'
import { useSample } from './spec'
import { TipFrame } from './tip-samples'

const NONE = ['None in this window']

const headline = (share: Share, unit: string) =>
  share.total
    ? {
        value: percentText(share),
        count: `${fraction(share)} ${unitOf(share.total, unit)}`,
        few: isSmall(share),
        unit,
      }
    : { foot: NONE }

const row = (name: string, share: Share): TipRow => ({
  name,
  value: percentText(share),
  note: fraction(share),
  few: isSmall(share),
})

const FLAG = <img src="/flags/dk.svg" alt="" className="h-3 w-4 rounded-[2px] object-cover" />

const strip = (name: string, rows: readonly { name: string }[]) => ({
  name: `${name} ${rows.length}`,
  icons: rows.map((r) => ({ name: r.name, icon: picture(r.name, 24) })),
})

function cardsOf(sample: ReturnType<typeof useSample>): [string, TipCard][] {
  const rates = [sample([14, 31]), sample([3, 6]), sample([22, 40])]
  const counted = rates.some((s) => s.total > 0)
  const player = {
    title: WHO.player,
    sub: WHO.role,
    picture: picture(WHO.name, 36),
    unit: UNIT,
  }
  return [
    ['Thing with an identity', { title: WHO.name, sub: WHO.role, picture: picture(WHO.name, 36) }],
    [
      'Player with three values',
      counted
        ? {
            ...player,
            rows: ['First kills', 'Fights won', 'Trades'].map((n, i) => row(n, rates[i]!)),
          }
        : { ...player, foot: NONE },
    ],
    [
      'Gear with its share',
      {
        title: WHO.gear.name,
        sub: WHO.gear.counted,
        picture: WHO.gear.picture,
        ...headline(sample([17, 52]), WHO.gear.unit),
      },
    ],
    [
      'Map with its share',
      {
        title: WHO.place.name,
        sub: 'Won',
        picture: WHO.place.picture,
        ...headline(sample([9, 16]), UNIT),
      },
    ],
    ['Flag', { title: 'Denmark', picture: FLAG, quiet: true }],
    [
      'Open and gone',
      {
        title: 'Still in the draft',
        ...(counted
          ? {
              strips: [strip('Open', ROWS.slice(0, 3)), strip('Gone', ROWS.slice(3))],
            }
          : { foot: NONE }),
      },
    ],
  ]
}

export function TipInfos() {
  const sample = useSample()
  return (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
      {cardsOf(sample).map(([name, tip]) => (
        <TipFrame key={name} name={name} tip={tip} />
      ))}
    </div>
  )
}
