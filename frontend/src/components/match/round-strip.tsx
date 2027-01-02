import type { ReactNode } from 'react'
import { type HistoryRound, type RoundBuys, RoundEnd, RoundWinner, Side } from '@/api/generated'
import { Glyph } from '@/components/shared/pictures/glyph'
import { SideDot } from '@/components/shared/pictures/icons'
import { SubHead } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { TeamName } from '@/components/shared/layout/names'
import { TeamBadge } from '@/components/teams/team-badge'
import { boughtRow } from './buys'
import { usePick } from '@/hooks/address/use-pick'
import { useTeamList } from '@/hooks/data/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { wholePercent } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { seriesCard } from '@/lib/stats/tip-cards'
import { type TipCard, type TipPoint, type TipRow, tipText } from '@/lib/stats/tip'
import { capitalise, SIDE_LABEL, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const HALF = 12
const LINE = 6
const PARTS = [
  { name: 'First half', from: 1, to: HALF },
  { name: 'Second half', from: HALF + 1, to: 2 * HALF },
  { name: 'Overtime', from: 2 * HALF + 1, to: Infinity },
]

const ENDS: Record<RoundEnd, { glyph: GlyphName; word: string }> = {
  [RoundEnd.elimination]: { glyph: 'skull', word: 'Elimination' },
  [RoundEnd.spike]: { glyph: 'spike', word: 'Spike exploded' },
  [RoundEnd.defuse]: { glyph: 'scissors', word: 'Spike defused' },
  [RoundEnd.time]: { glyph: 'clock', word: 'Time ran out' },
}

const isWon = (r: HistoryRound) => r.winner === RoundWinner.team

const scoreOf = (rounds: HistoryRound[]) => {
  const won = rounds.filter(isWon).length
  return `${won}:${rounds.length - won}`
}

const resultOf = (r: HistoryRound) => {
  const side = sideWord(r.side ?? undefined)
  return `${isWon(r) ? 'won' : 'lost'}${side && ` on ${side}`}`
}

const factsOf = (r: HistoryRound, rounds: HistoryRound[], [us, them]: string[]) => {
  const [who, chance] = r.turning
    ? [isWon(r) ? us : them, r.winner_chance_before]
    : [us, r.chance_before]
  return [
    r.ended && ENDS[r.ended].word,
    `Score after it: ${scoreOf(rounds.filter((x) => x.number <= r.number))}`,
    chance !== null && `Chance for ${who} before it: ${wholePercent(chance)}`,
    r.turning && 'One of the least expected wins',
  ].filter((fact) => typeof fact === 'string')
}

type RoundAbout = {
  rounds: HistoryRound[]
  points: TipPoint[]
  names: string[]
  buys?: RoundBuys
}

const rowsOfRound = (
  r: HistoryRound,
  { rounds, names: [us, them], buys }: RoundAbout,
): TipRow[] => {
  const theirs = r.turning && !isWon(r) ? r.winner_chance_before : null
  return [
    { name: us!, value: capitalise(resultOf(r)) },
    ...(r.ended ? [{ name: 'Ended', value: ENDS[r.ended].word }] : []),
    { name: 'Score after it', value: scoreOf(rounds.filter((x) => x.number <= r.number)) },
    ...(theirs === null
      ? []
      : [{ name: `Chance for ${them} before it`, value: wholePercent(theirs) }]),
    ...(buys ? [boughtRow(us!, buys.team), boughtRow(them!, buys.opponent)].flat() : []),
  ]
}

function roundCard(r: HistoryRound, about: RoundAbout): TipCard {
  const { rounds, points, names } = about
  const title = `Round ${r.number}`
  const rows = rowsOfRound(r, about)
  const foot = r.turning ? ['One of the least expected wins'] : []
  if (r.chance_before === null) return { title, rows, foot }
  const line = seriesCard(title, points, rounds.indexOf(r), {
    sub: `Chance for ${names[0]} before it`,
    text: wholePercent,
    top: 100,
    unit: 'rounds',
  })
  return { ...line, rows, foot }
}

const SIDE_LOOK = { [Side.attacker]: 'bg-side-1', [Side.defender]: 'bg-side-2' }

type MoneyProps = { r: HistoryRound; buys: RoundBuys; most: number }

function Money({ r, buys, most }: MoneyProps) {
  const other = r.side === Side.attacker ? Side.defender : Side.attacker
  const looks = r.side ? [SIDE_LOOK[r.side], SIDE_LOOK[other]] : ['bg-foreground', 'bg-track']
  return (
    <span aria-hidden className="grid h-6 grid-cols-2 items-end gap-px px-0.5">
      {[buys.team, buys.opponent].map(({ loadout }, i) => (
        <span
          key={looks[i]}
          className={cn('rounded-t-xs opacity-70', looks[i])}
          style={{ height: `${(100 * (loadout ?? 0)) / most}%` }}
        />
      ))}
    </span>
  )
}

type RoundCellProps = {
  r: HistoryRound
  about: TipCard
  open: boolean
  onOpen: () => void
  children?: ReactNode
}

function RoundCell({ r, about, open, onOpen, children }: RoundCellProps) {
  const won = isWon(r)
  const tone =
    r.side === null
      ? 'bg-foreground'
      : (r.side === Side.attacker) === won
        ? 'bg-side-1'
        : 'bg-side-2'
  const lane = (took: boolean) => (
    <span
      className={cn(
        'grid h-7 place-items-center rounded-xs',
        took ? tone : 'bg-track/30',
        took && r.turning && 'ring-[0.125rem] ring-foreground',
      )}
    >
      {took && r.ended && <Glyph name={ENDS[r.ended].glyph} className="size-4.5 text-background" />}
    </span>
  )
  return (
    <li>
      <button
        type="button"
        aria-pressed={open}
        aria-label={tipText(about).replaceAll('\n', ', ')}
        {...tipOn(about)}
        onClick={onOpen}
        className="grid w-full cursor-pointer gap-0.5 rounded-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-accent-tint aria-pressed:ring-[0.125rem] aria-pressed:ring-brand"
      >
        {lane(won)}
        {lane(!won)}
        {children}
        <span aria-hidden className="text-center text-caption text-faint tabular-nums">
          {r.number}
        </span>
      </button>
    </li>
  )
}

type StripLegendProps = { rounds: HistoryRound[]; money: boolean }

function StripLegend({ rounds, money }: StripLegendProps) {
  const ends = Object.values(RoundEnd).filter((end) => rounds.some((r) => r.ended === end))
  const turned = rounds.some((r) => r.turning)
  if (!ends.length && !turned && !money) return null
  return (
    <Legend items={[]}>
      <ul className="contents">
        {ends.map((end) => (
          <li key={end} className="flex items-center gap-1.5">
            <Glyph name={ENDS[end].glyph} className="size-[0.84375rem]" />
            {ENDS[end].word}
          </li>
        ))}
        {turned && (
          <li className="flex items-center gap-2 pl-0.5">
            <span aria-hidden className="size-mark rounded-xs ring-[0.125rem] ring-foreground" />
            Least expected wins
          </li>
        )}
        {money && (
          <li className="flex items-center gap-1.5">
            <Glyph name="credits" className="size-[0.84375rem]" />
            Value of what each team bought
          </li>
        )}
      </ul>
    </Legend>
  )
}

type LanesProps = { slugs: string[]; className?: string }

function Lanes({ slugs, className }: LanesProps) {
  const { name, options } = useTeamList()
  return (
    <span className={cn('grid auto-rows-[1.75rem] content-start gap-0.5 pb-5', className)}>
      {slugs.map((slug) => (
        <span key={slug} {...tipOn(name(slug))} className="grid place-items-center">
          <TeamBadge
            slug={slug}
            tag={options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)}
            className="size-5"
          />
          <span className="sr-only">{name(slug)}</span>
        </span>
      ))}
    </span>
  )
}

type RoundStripProps = {
  rounds: HistoryRound[]
  team: string
  opponent: string
  buys?: RoundBuys[]
  children?: (round: number, next?: () => void) => ReactNode
}

export function RoundStrip({ rounds, team, opponent, buys = [], children }: RoundStripProps) {
  const { name } = useTeamList()
  const { pick, toggle } = usePick('round')
  if (rounds.length === 0) return null
  const slugs = [team, opponent]
  const names = slugs.map(name)
  const bought = new Map(buys.map((b) => [b.number, b]))
  const most = Math.max(1, ...buys.flatMap((b) => [b.team.loadout ?? 0, b.opponent.loadout ?? 0]))
  const points = rounds.map((r) => ({
    name: `Round ${r.number}`,
    value: r.chance_before,
    text: r.chance_before === null ? '' : wholePercent(r.chance_before),
  }))
  const about = (r: HistoryRound) =>
    roundCard(r, { rounds, points, names, buys: bought.get(r.number) })
  const open = pick
    ? rounds.find((r) => String(r.number) === pick)
    : children
      ? rounds[0]
      : undefined
  const after = open && rounds[rounds.indexOf(open) + 1]
  const parts = PARTS.map(({ from, to, ...part }) => ({
    ...part,
    rounds: rounds.filter((r) => r.number >= from && r.number <= to),
  })).filter((part) => part.rounds.length > 0)
  return (
    <div className="@container [--around:26.25rem]">
      <StripLegend rounds={rounds} money={most > 1} />
      <div className="flex flex-col gap-x-5 gap-y-4 @2xl:flex-row">
        {parts.map((part, i) => {
          const side = i < 2 ? part.rounds[0].side : null
          return (
            <section
              key={part.name}
              style={{ '--n': part.rounds.length } as React.CSSProperties}
              className="min-w-0 @2xl:min-w-24 @2xl:max-w-[calc(var(--n)*3rem+1.75rem)] @2xl:grow-(--n) @2xl:basis-0"
            >
              <SubHead>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {side && <SideDot side={side} />}
                  {side ? SIDE_LABEL[side] : part.name}
                  <span className="font-semibold text-foreground">{scoreOf(part.rounds)}</span>
                </span>
              </SubHead>
              <div className="flex gap-2">
                <div className={cn('grid shrink-0 content-start gap-2', i > 0 && '@2xl:hidden')}>
                  <Lanes slugs={slugs} />
                  {part.rounds.length > LINE && <Lanes slugs={slugs} className="@md:hidden" />}
                </div>
                <ol className="grid grow grid-cols-6 gap-x-0.5 gap-y-2 @md:grid-cols-12 @2xl:grid-cols-[repeat(var(--n),minmax(0,1fr))]">
                  {part.rounds.map((r) => {
                    const now = bought.get(r.number)
                    return (
                      <RoundCell
                        key={r.number}
                        r={r}
                        about={about(r)}
                        open={r === open}
                        onOpen={() => toggle(String(r.number))}
                      >
                        {now && <Money r={r} buys={now} most={most} />}
                      </RoundCell>
                    )
                  })}
                </ol>
              </div>
            </section>
          )
        })}
      </div>
      {open && (
        <p className="mt-2 text-label" role="status">
          Round {open.number}: <TeamName slug={team} /> {resultOf(open)}.{' '}
          {factsOf(open, rounds, names).join('. ')}.
        </p>
      )}
      {open && children?.(open.number, after && (() => toggle(String(after.number))))}
      {pick && !open && (
        <p className="mt-2 text-muted-foreground">Round {pick} is not in the data for this map.</p>
      )}
    </div>
  )
}
