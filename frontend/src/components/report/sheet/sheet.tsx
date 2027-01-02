import { type SheetMap, useOverview, useVetoPlan } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useForm } from '@/hooks/data/use-form'
import { keyRows } from '@/lib/report/key'
import { usePlanKeys } from '@/hooks/data/use-plan-keys'
import { keyCards } from './key-art'
import { Keys, Notes } from './sheet-keys'
import { APP } from '@/lib/game/app'
import type { BlockRow } from '@/lib/report/csv'
import { dataLine } from '@/lib/report/lines'
import { sheetPicks } from '@/lib/report/sheet-picks'
import { countText } from '@/lib/stats/shapes'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import { useDetail, useTeamOption } from '@/hooks/data/use-teams'
import { type Meta, Cover, Paper } from '@/components/report/report'
import { ReportEditor, Sections } from '@/components/report/editor/report-editor'
import type { SectionDef } from '@/components/report/editor/dnd'
import { SheetActions } from './sheet-actions'
import { agentPool, MapArt, mapChoices, sheetBoard } from './sheet-model'
import { LineupSection, MapSection, VetoSection } from './sheet-sections'
import { SheetColours } from './sheet-theme'
import {
  layoutsOf,
  lineupRows,
  mapRows,
  orderOf,
  vetoRows,
  vetoTiles,
} from '@/lib/report/sheet-rows'
import { COLS } from '@/lib/report/report-store'
import { mapTitle } from '@/lib/text/format'

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'

const KEYS = 'How to beat them'
const LINEUP = 'Agent pools'
const VETO = 'Map veto'
const NOTES = 'Our plan'

const bare = (m: SheetMap) => m.defaults.length === 0

type SheetProps = {
  maps: SheetMap[]
  meta: Meta
  team: string
  opponent?: string
  draftOpponent: string | null
  window?: string
  draftWindow: string
}

export function Sheet({
  maps,
  meta,
  team,
  opponent,
  draftOpponent,
  window,
  draftWindow,
}: SheetProps) {
  const detail = useDetail(team)
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const links = useLinks()
  const { lineup } = useLineup()
  const picks = sheetPicks(maps)
  const { rounds, top } = picks
  const held = picks.operator
  const keys = usePlanKeys(team, maps, window)
  const plan = useVetoPlan(
    team,
    { opponent: opponent ?? '', window },
    { query: { enabled: !!opponent } },
  )
  const order = orderOf(ok(plan.data)?.order ?? [], {
    team: tag || meta.team,
    opponent: forTag || meta.opponent,
  })
  const records = ok(useOverview(team, { window }).data)?.maps
  const veto = vetoTiles({ maps, records, order, tag: tag || meta.team }, ok(plan.data)?.pool)
  const form = [
    { name: tag || meta.team, won: useForm(team, window) },
    { name: forTag || (meta.opponent ?? ''), won: useForm(opponent, window) },
  ]
  const sections: (SectionDef & { rows: BlockRow[] })[] = [
    {
      id: 'keys',
      title: KEYS,
      render: () => <Keys title={KEYS} keys={keyCards(keys)} />,
      rows: keyRows(keys),
    },
    {
      id: 'veto',
      title: VETO,
      render: () => <VetoSection title={VETO} tiles={veto} />,
      rows: vetoRows(veto),
    },
    {
      id: 'lineup',
      title: LINEUP,
      render: () => <LineupSection title={LINEUP} holder={held?.operator.main_holder} />,
      rows: lineupRows(lineup),
    },
    ...[...maps]
      .sort((a, b) => Number(bare(a)) - Number(bare(b)))
      .map((m) => ({
        id: `map:${m.map}`,
        title: mapTitle(m.map),
        size: bare(m) ? COLS / 3 : COLS / 2,
        render: () => <MapSection m={m} team={team} window={window} />,
        rows: mapRows(m),
      })),
    {
      id: 'notes',
      title: NOTES,
      render: () => <Notes title={NOTES} parts={['Attack', 'Defence', 'Buys and timeouts']} />,
      rows: [],
    },
  ]
  return (
    <ReportEditor
      game="val"
      team={team}
      opponent={draftOpponent}
      window={draftWindow}
      sections={sections}
      pool={agentPool(maps, links)}
      poolLabel="agents"
      board={sheetBoard(maps, links)}
      maps={mapChoices(maps)}
    >
      <SheetColours>
        <SheetActions
          known={Object.fromEntries(sections.map((x) => [x.id, x]))}
          layouts={layoutsOf(sections.map((x) => x.id))}
          team={team}
          opponent={opponent}
        />
        <Paper meta={meta} credit={CREDIT} app={APP.name} line={dataLine()}>
          <Cover
            team={meta.team}
            forTeam={meta.opponent}
            tag={tag}
            forTag={forTag}
            slug={team}
            forSlug={opponent}
            form={form}
            hero={top && <MapArt map={top.map} agent={top.agent} />}
            facts={[
              { label: 'Window', value: meta.window },
              { label: 'Maps in the pool', value: `${maps.length}` },
              ...(detail ? [{ label: 'Rounds analysed', value: countText(rounds.total) }] : []),
            ]}
          >
            <Sections />
          </Cover>
        </Paper>
      </SheetColours>
    </ReportEditor>
  )
}
