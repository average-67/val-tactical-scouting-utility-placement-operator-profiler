import { type HistoryRound, RoundEnd, RoundWinner, Side } from '@/api/generated'
import { Glyph } from '@/components/shared/glyph'
import { GoPicture } from '@/components/shared/go'
import { SideDot } from '@/components/shared/icons'
import { SubHead } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { TeamName } from '@/components/shared/names'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/use-links'
import { usePick } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { tip } from '@/lib/stats/tip'
import { SIDE_LABEL, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const HALF = 12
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
    `${scoreOf(rounds.filter((x) => x.number <= r.number))} after it`,
    chance !== null && `${Math.round(chance)}% chance for ${who} before it`,
    r.turning && 'One of the least expected wins',
  ].filter((fact) => typeof fact === 'string')
}

type RoundCellProps = { r: HistoryRound; about: string; open: boolean; onOpen: () => void }

function RoundCell({ r, about, open, onOpen }: RoundCellProps) {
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
        'grid h-6 place-items-center rounded-xs sm:h-7',
        took ? tone : 'bg-track/30',
        took && r.turning && 'ring-2 ring-foreground',
      )}
    >
      {took && r.ended && (
        <Glyph
          name={ENDS[r.ended].glyph}
          className="size-[13.5px] text-background sm:size-[18px]"
        />
      )}
    </span>
  )
  return (
    <li>
      <button
        type="button"
        aria-pressed={open}
        aria-label={about.replaceAll('\n', ', ')}
        data-tip={about}
        onClick={onOpen}
        className="grid w-full cursor-pointer gap-0.5 rounded-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-accent-tint aria-pressed:ring-2 aria-pressed:ring-brand"
      >
        {lane(won)}
        {lane(!won)}
        <span
          aria-hidden
          className="text-center text-caption text-faint tabular-nums max-sm:hidden"
        >
          {r.number}
        </span>
      </button>
    </li>
  )
}

type StripLegendProps = { rounds: HistoryRound[] }

function StripLegend({ rounds }: StripLegendProps) {
  const ends = Object.values(RoundEnd).filter((end) => rounds.some((r) => r.ended === end))
  const turned = rounds.some((r) => r.turning)
  if (!ends.length && !turned) return null
  return (
    <Legend items={[]}>
      <ul className="contents">
        {ends.map((end) => (
          <li key={end} className="flex items-center gap-1.5">
            <Glyph name={ENDS[end].glyph} className="size-[13.5px]" />
            {ENDS[end].word}
          </li>
        ))}
        {turned && (
          <li className="flex items-center gap-2 pl-0.5">
            <span aria-hidden className="size-mark rounded-xs ring-2 ring-foreground" />
            Least expected wins
          </li>
        )}
      </ul>
    </Legend>
  )
}

type RoundStripProps = { rounds: HistoryRound[]; team: string; opponent: string }

export function RoundStrip({ rounds, team, opponent }: RoundStripProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const { pick, toggle } = usePick('round')
  if (rounds.length === 0) return null
  const slugs = [team, opponent]
  const facts = (r: HistoryRound) => factsOf(r, rounds, slugs.map(name))
  const about = (r: HistoryRound) =>
    tip(`Round ${r.number}: ${name(team)} ${resultOf(r)}`, ...facts(r))
  const open = rounds.find((r) => String(r.number) === pick)
  const parts = PARTS.map(({ from, to, ...part }) => ({
    ...part,
    rounds: rounds.filter((r) => r.number >= from && r.number <= to),
  })).filter((part) => part.rounds.length > 0)
  return (
    <div className="@container">
      <StripLegend rounds={rounds} />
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
                <div className={cn('grid shrink-0 content-start gap-0.5', i > 0 && '@2xl:hidden')}>
                  {slugs.map((slug) => {
                    const known = options.find((o) => o.slug === slug)
                    return (
                      <span key={slug} className="grid h-6 place-items-center px-0.5 sm:h-7">
                        <GoPicture go={known && links.team(slug)} label={name(slug)}>
                          <TeamBadge
                            slug={slug}
                            tag={known?.tag ?? slug.slice(0, 3)}
                            className="size-5"
                          />
                        </GoPicture>
                      </span>
                    )
                  })}
                </div>
                <ol className="grid grow grid-cols-12 gap-0.5 @2xl:grid-cols-[repeat(var(--n),minmax(0,1fr))]">
                  {part.rounds.map((r) => (
                    <RoundCell
                      key={r.number}
                      r={r}
                      about={about(r)}
                      open={r === open}
                      onOpen={() => toggle(String(r.number))}
                    />
                  ))}
                </ol>
              </div>
            </section>
          )
        })}
      </div>
      {open && (
        <p className="mt-2 text-label" role="status">
          Round {open.number}: <TeamName slug={team} /> {resultOf(open)}. {facts(open).join('. ')}.
        </p>
      )}
      {pick && !open && (
        <p className="mt-2 text-muted-foreground">Round {pick} is not in the data for this map.</p>
      )}
    </div>
  )
}
