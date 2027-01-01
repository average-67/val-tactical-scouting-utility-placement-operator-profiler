import { useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout/block'
import { type PairPlayer, PairTable } from '@/components/shared/charts/pair-table'
import { TeamPicture } from '@/components/teams/team-picture'
import { useLineup } from '@/hooks/data/use-lineup'
import { useChoice } from '@/hooks/address/use-pick'
import { useTeamList } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'
import { shareCard } from '@/lib/stats/tip-cards'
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
  const detailed = maps.filter((m) => m.detail).length
  const title = 'Duels'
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
    busiest(duels, side)
      .toSorted((a, b) => Number(faces[side].left(a)) - Number(faces[side].left(b)))
      .slice(0, SIDE_SIZE)
      .map(faces[side].of)
  const [rows, cols] = [five(DuelSide.ours), five(DuelSide.theirs)]
  return (
    <Block
      mark="skull"
      busy={q.isPlaceholderData}
      title={title}
      lead={`Left number: the ${name(team)} player. Right number: the ${name(opponent)} player. The bigger one is filled.`}
      sub={`Five of each side, the current players first, over the ${unitCount(detailed)} with round detail these teams played in the window. A trade kill comes within 5 s after that player killed a teammate.`}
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
      <PairTable
        caption={`${KIND[mode]} between the players of ${name(team)} and ${name(opponent)}`}
        corner={[badge(team), badge(opponent)]}
        rows={rows}
        cols={cols}
        pairOf={(row, col) => {
          const pair = duelPair(duels, row, col, mode)
          return (
            pair && {
              ...pair,
              tips: [
                shareCard(`${row} against ${col}`, pair.left, { unit: COUNTED[mode] }),
                shareCard(`${col} against ${row}`, pair.right, { unit: COUNTED[mode] }),
              ],
            }
          )
        }}
      />
    </Block>
  )
}

function useFaces(team: string) {
  const { lineup, detailFive, player } = useLineup(team)
  const agents = new Map([
    ...detailFive.map((p) => [p.name, p.agent ?? undefined] as const),
    ...lineup.map((p) => [p.name, p.agents[0]?.agent] as const),
  ])
  const left = (name: string) => lineup.length > 0 && !lineup.some((p) => p.name === name)
  return {
    left,
    of: (name: string): PairPlayer => ({
      name,
      link: player(name),
      agent: agents.get(name),
      former: left(name),
    }),
  }
}
