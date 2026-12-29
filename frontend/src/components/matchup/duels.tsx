import { useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { type PairPlayer, PairTable } from '@/components/shared/pair-table'
import { TeamPicture } from '@/components/teams/team-picture'
import { useLineup } from '@/hooks/use-lineup'
import { useChoice } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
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
  const five = (side: DuelSide) => busiest(duels, side).slice(0, SIDE_SIZE).map(faces[side])
  const [rows, cols] = [five(DuelSide.ours), five(DuelSide.theirs)]
  const few = rows.some((r) =>
    cols.some((c) => {
      const pair = duelPair(duels, r.name, c.name, mode)
      return !!pair && pair.left.total > 0 && pair.left.total < GREY_UNDER
    }),
  )
  return (
    <Block
      mark="skull"
      busy={q.isPlaceholderData}
      title={title}
      lead={`Left number: the ${name(team)} player. Right number: the ${name(opponent)} player. The bigger one is filled.`}
      sub="The five players of each side who met most. A trade kill comes within 5 s after that player killed a teammate."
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
      {few && <Legend items={[]} few="kills" />}
      <PairTable
        caption={`${KIND[mode]} between the players of ${name(team)} and ${name(opponent)}`}
        corner={[badge(team), badge(opponent)]}
        rows={rows}
        cols={cols}
        pairOf={(row, col) => {
          const pair = duelPair(duels, row, col, mode)
          return (
            pair && { ...pair, tip: tip(`${row} against ${col}`, gamesLine(pair.left, KIND[mode])) }
          )
        }}
      />
      <p className="mt-3 text-caption text-faint">
        Over the {unitCount(maps.length)} these teams played in the window.
      </p>
    </Block>
  )
}

function useFaces(team: string) {
  const { lineup, player } = useLineup(team)
  return (name: string): PairPlayer => ({
    name,
    link: player(name),
    agent: lineup.find((p) => p.name === name)?.agents[0]?.agent,
  })
}
