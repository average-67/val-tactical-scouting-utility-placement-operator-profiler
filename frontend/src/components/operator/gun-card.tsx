import type { GunRange, Share as ShareValue, Side } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Gun } from '@/components/shared/icons'
import { PlayerName } from '@/components/shared/names'
import { Share } from '@/components/shared/share'
import type { GunUse } from './fights-data'
import { GUNS } from '@/lib/game/guns'
import { countText, live, percentOf } from '@/lib/stats/shapes'
import { shareTip, tip } from '@/lib/stats/tip'
import { capitalise, sideWord } from '@/lib/text/format'

const END = 50 // metres
const SPANS = [
  ['close', 0, 15],
  ['mid', 15, 30],
  ['long', 30, END],
] as const

const left = (m: number) => `${(100 * m) / END}%`
const span = (a: number, b: number) => ({ left: left(a), width: `calc(${left(b - a)} - 2px)` })

type GunCardProps = {
  gun: string
  side?: Side
  ranges: GunRange[]
  by?: GunUse['by']
  map?: string
}

const SPAN_KEYS = ['close', 'mid', 'long'] as const

const sumRanges = (ranges: GunRange[]) =>
  Object.fromEntries(
    SPAN_KEYS.map((k) => [
      k,
      ranges.reduce((s, r) => ({ count: s.count + r[k].count, total: s.total + r[k].total }), {
        count: 0,
        total: 0,
      }),
    ]),
  ) as Record<(typeof SPAN_KEYS)[number], ShareValue>

export function GunCard({ gun, side, ranges, by, map }: GunCardProps) {
  const facts = GUNS[gun]
  if (!facts) return null
  const most = facts.bands[0][2]
  const sum = sumRanges(ranges)
  const kills = live(sum.close) ? sum : undefined
  return (
    <div className="mt-4 grid items-center gap-x-10 gap-y-5 border-y border-border py-5 @xl:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <Gun weapon={gun} width={by ? 180 : 210} />
          {by && (
            <span className="flex flex-col items-center gap-1 text-label">
              <AgentIcon name={capitalise(by.agent)} size={44} />
              <PlayerName name={by.player} map={map} />
              <span className="text-caption text-muted-foreground">most kills</span>
            </span>
          )}
        </div>
        <div>
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-label text-section font-semibold">{capitalise(gun)}</span>
            <span className="text-muted-foreground">
              {facts.price ? `${countText(facts.price)} credits` : 'free'}
            </span>
          </p>
          <p className="text-label text-muted-foreground">
            {facts.rounds} rounds, {facts.rate} shots a second, goes through {facts.walls} walls
            {facts.zoom && facts.zoom >= 2 ? `, ${facts.zoom}x scope` : ''}
          </p>
        </div>
      </div>
      <div className="min-w-0">
        {kills && (
          <>
            <p className="mb-2 text-label text-muted-foreground">
              How far their{side ? ` ${sideWord(side)}` : ''} kills are
            </p>
            <div className="relative h-14 max-sm:h-18">
              {SPANS.map(([k, a, b]) => (
                <div
                  key={k}
                  data-tip={shareTip(
                    `${capitalise(gun)} kills from ${a} to ${b} m`,
                    kills[k],
                    undefined,
                    'kills',
                  )}
                  tabIndex={0}
                  className="absolute bottom-0 flex h-full flex-col justify-end text-center focus-visible:outline-2 focus-visible:outline-ring"
                  style={span(a, b)}
                >
                  <Share
                    share={kills[k]}
                    unit="kills"
                    percent
                    compact
                    className="text-label @max-md:[&_.xn]:block"
                  />
                  <span
                    className={`mt-1 block rounded-t-[2px] ${side ? (side === 'attacker' ? 'bg-side-1' : 'bg-side-2') : 'bg-bar'}`}
                    style={{ height: `${Math.max(2, percentOf(kills[k]) * 0.34)}px` }}
                  />
                </div>
              ))}
            </div>
          </>
        )}
        <div className="relative h-9">
          {facts.bands.map(([from, head, body], i) => (
            <div
              key={from}
              tabIndex={0}
              className="@container absolute inset-y-0 grid place-items-center overflow-hidden rounded-sm bg-secondary text-caption whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring"
              style={span(from, facts.bands[i + 1]?.[0] ?? END)}
              data-tip={tip(`From ${from} m`, `Head ${head} damage`, `Body ${body} damage`)}
            >
              <span
                aria-hidden
                className="absolute inset-0 bg-foreground"
                style={{ opacity: (0.22 * body) / most }}
              />
              <span className="relative">
                <span className="@max-[8rem]:hidden">head </span>
                {head}, <span className="@max-[8rem]:hidden">body </span>
                {body}
              </span>
            </div>
          ))}
        </div>
        <div className="relative mt-1 h-4 text-caption text-faint" aria-hidden>
          {[0, 15, 30].map((m) => (
            <span key={m} className="absolute" style={{ left: left(m) }}>
              {m} m
            </span>
          ))}
          <span className="absolute right-0">50 m</span>
        </div>
        <p className="mt-1 text-caption text-faint">
          Damage of one {facts.cls === 'shotgun' ? 'pellet' : 'bullet'} to the head and the body at
          each distance
          {facts.walls === 'thick' && '. Can also kill through cover'}
        </p>
      </div>
    </div>
  )
}
