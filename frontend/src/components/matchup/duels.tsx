import { useHistory, usePlayers } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { type PairPlayer, PairTable } from '@/components/shared/pair-table'
import { TeamBadge } from '@/components/teams/team-badge'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useChoice } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { gamesLine, tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { busiest, DuelMode, duelPair, DuelSide } from './duels-data'
import { VersusTable } from './versus-table'

const MODES: readonly (readonly [DuelMode, string])[] = [
  [DuelMode.all, 'Kills'],
  [DuelMode.first, 'First kills'],
  [DuelMode.trade, 'Trade kills'],
  [DuelMode.damage, 'Damage'],
  [DuelMode.operator, 'Operator kills'],
]

const KIND: Record<DuelMode, string> = {
  all: 'kills',
  first: 'first kills of the round',
  trade: 'trade kills',
  damage: 'damage',
  operator: 'kills with an Operator',
}

const SIDE_SIZE = 5

type DuelsBlockProps = { team: string; opponent: string; window?: string }

export function DuelsBlock({ team, opponent, window }: DuelsBlockProps) {
  const [mode, setMode] = useChoice('duels', MODES)
  const { options, name } = useTeamList()
  const q = useHistory(team, { window, opponent })
  const faces = {
    [DuelSide.ours]: useFaces(team, window),
    [DuelSide.theirs]: useFaces(opponent, window),
  }
  const maps = ok(q.data)?.matches.flatMap((s) => s.games) ?? []
  const duels = maps.flatMap((m) => m.duels)
  if (duels.length === 0) return null
  const tag = (slug: string) => options.find((t) => t.slug === slug)?.tag ?? slug
  const badge = (slug: string) => (
    <TeamBadge slug={slug} tag={tag(slug)} className="size-7 sm:size-10" />
  )
  const five = (side: DuelSide) => busiest(duels, side).slice(0, SIDE_SIZE).map(faces[side])
  return (
    <Block
      mark="skull"
      busy={q.isPlaceholderData}
      title="Who wins which duel?"
      lead={`Left number: the ${name(team)} player. Right number: the ${name(opponent)} player. The bigger one is filled.`}
      sub="The five players of each side who met most. A trade kill comes within 5 s after that player killed a teammate."
      aside={<Modes mode={mode} onPick={setMode} />}
    >
      <PairTable
        caption={`${KIND[mode]} between the players of ${name(team)} and ${name(opponent)}`}
        corner={[badge(team), badge(opponent)]}
        rows={five(DuelSide.ours)}
        cols={five(DuelSide.theirs)}
        pairOf={(row, col) => {
          const pair = duelPair(duels, row, col, mode)
          return (
            pair && { ...pair, tip: tip(`${row} against ${col}`, gamesLine(pair.left, KIND[mode])) }
          )
        }}
      />
      <h3 className="mt-8 mb-3 text-section font-semibold">Head to head</h3>
      <VersusTable
        duels={duels}
        teams={{
          [DuelSide.ours]: { tag: tag(team), faceOf: faces[DuelSide.ours] },
          [DuelSide.theirs]: { tag: tag(opponent), faceOf: faces[DuelSide.theirs] },
        }}
      />
      <p className="mt-3 text-caption text-faint">
        Over the {unitCount(maps.length)} these teams played in the window.
      </p>
    </Block>
  )
}

type ModesProps = { mode: DuelMode; onPick: (mode: DuelMode) => void }

const Modes = ({ mode, onPick }: ModesProps) => (
  <ToggleGroup
    value={[mode]}
    aria-label="Show"
    className="flex flex-wrap gap-2 max-sm:mt-4 sm:ml-auto"
  >
    {MODES.map(([value, label]) => (
      <ToggleGroupItem
        key={value}
        value={value}
        onClick={() => onPick(value)}
        className={cn(
          'relative h-7 rounded-full px-2.5 text-label font-semibold after:absolute after:-inset-1 focus-visible:outline-2 focus-visible:outline-ring',
          mode === value
            ? 'bg-accent-tint text-accent-text'
            : 'bg-foreground/5 text-muted-foreground hover:bg-accent-tint hover:text-foreground',
        )}
      >
        {label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
)

function useFaces(team: string, window?: string) {
  const players = ok(usePlayers(team, { window }).data)?.players ?? []
  return (name: string): PairPlayer => ({
    name,
    agent: players.find((p) => p.name === name)?.agents[0]?.agent,
  })
}
