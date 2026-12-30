import { useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import type { Pair } from '@/components/shared/pair-counts'
import { type PairPlayer, PairTable } from '@/components/shared/pair-table'
import { TeamPicture } from '@/components/teams/team-picture'
import { useLineup } from '@/hooks/use-lineup'
import { useChoice } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { pairCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { busiest, DuelMode, duelPair, DuelSide } from './duels-data'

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

const COUNTED: Record<DuelMode, string> = {
  all: 'kills',
  first: 'first kills',
  trade: 'trade kills',
  damage: 'damage',
  operator: 'Operator kills',
}

function duelCard([row, col]: [string, string], mode: DuelMode, { left, right }: Pair) {
  return pairCard(
    `${row} against ${col}`,
    [
      { name: row, share: left },
      { name: col, share: right },
    ],
    { unit: COUNTED[mode], sub: capitalise(KIND[mode]) },
  )
}

const SIDE_SIZE = 5

type DuelsBlockProps = { team: string; opponent: string; window?: string }

export function DuelsBlock({ team, opponent, window }: DuelsBlockProps) {
  const [mode, setMode] = useChoice('duels', MODES)
  const { name } = useTeamList()
  const q = useHistory(team, { window, opponent })
  const faces = {
    [DuelSide.ours]: useFaces(team),
    [DuelSide.theirs]: useFaces(opponent),
  }
  if (q.isPending) return null
  const found = ok(q.data)
  const maps = found?.matches.flatMap((s) => s.games) ?? []
  const duels = maps.flatMap((m) => m.duels)
  const title = 'Who wins which duel?'
  if (duels.length === 0)
    return (
      <Block mark="skull" title={title}>
        {!found ? (
          <FailedNote res={q.data} />
        ) : (
          <Note>
            {found.matches.length === 0
              ? `${name(team)} and ${name(opponent)} have not met in this window.`
              : 'No duels recorded in their meetings.'}
          </Note>
        )}
      </Block>
    )
  const badge = (slug: string) => <TeamPicture slug={slug} className="size-7 @md:size-10" />
  const five = (side: DuelSide) =>
    busiest(duels, side).filter(faces[side].plays).slice(0, SIDE_SIZE).map(faces[side].of)
  const [rows, cols] = [five(DuelSide.ours), five(DuelSide.theirs)]
  return (
    <Block
      mark="skull"
      busy={q.isPlaceholderData}
      title={title}
      lead={`Left number: the ${name(team)} player. Right number: the ${name(opponent)} player. The bigger one is filled.`}
      sub={`The current five of each side, over the ${unitCount(maps.length)} these teams played in the window. A trade kill comes within 5 s after that player killed a teammate.`}
      controls={
        <Select
          label="Show"
          value={mode}
          options={MODES.map(([value, label]) => ({ value, label }))}
          onChange={(v) => setMode(v as DuelMode)}
          required
        />
      }
    >
      <Legend items={[]} few={mode === DuelMode.damage ? 'damage' : 'kills'} />
      <PairTable
        caption={`${KIND[mode]} between the players of ${name(team)} and ${name(opponent)}`}
        corner={[badge(team), badge(opponent)]}
        rows={rows}
        cols={cols}
        pairOf={(row, col) => {
          const pair = duelPair(duels, row, col, mode)
          return pair && { ...pair, tip: duelCard([row, col], mode, pair) }
        }}
      />
    </Block>
  )
}

function useFaces(team: string) {
  const { lineup, player } = useLineup(team)
  const one = (name: string) => lineup.find((p) => p.name === name)
  return {
    plays: (name: string) => lineup.length === 0 || !!one(name),
    of: (name: string): PairPlayer => ({
      name,
      link: player(name),
      agent: one(name)?.agents[0]?.agent,
    }),
  }
}
