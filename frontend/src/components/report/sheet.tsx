import type { SheetMap } from '@/api/generated'
import { APP } from '@/lib/game/app'
import { portrait } from '@/lib/game/val-assets'
import { dataLine } from '@/lib/report/lines'
import { sheetPicks } from '@/lib/report/sheet-picks'
import { roundsFact } from '@/lib/stats/totals'
import { useTeamOption } from '@/hooks/use-teams'
import { type Meta, Cover, Paper, Tendencies } from './report'
import { ReportEditor, Sections } from './report-editor'
import type { SectionDef } from './dnd'
import { agentPool, mapChoices, sheetBoard, tendencyItems } from './sheet-model'
import { MapSection, VetoSection } from './sheet-sections'
import { COLS } from '@/lib/report/report-store'
import { mapTitle } from '@/lib/text/format'

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'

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
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const picks = sheetPicks(maps)
  const { rounds, top } = picks
  const items = tendencyItems(picks, tag, forTag)
  const sections: SectionDef[] = [
    {
      id: 'tendencies',
      title: 'Main calls',
      render: () => <Tendencies items={items} />,
    },
    { id: 'veto', title: 'Map bans', render: () => <VetoSection maps={maps} /> },
    ...maps.map((m) => ({
      id: `map:${m.map}`,
      title: mapTitle(m.map),
      size: COLS / 2,
      render: () => <MapSection m={m} team={team} window={window} />,
    })),
  ]
  return (
    <ReportEditor
      game="val"
      team={team}
      opponent={draftOpponent}
      window={draftWindow}
      sections={sections}
      pool={agentPool(maps)}
      poolLabel="agents"
      board={sheetBoard(maps)}
      maps={mapChoices(maps)}
    >
      <div>
        <Paper meta={meta} credit={CREDIT} app={APP.name} line={dataLine()}>
          <Cover
            team={meta.team}
            forTeam={meta.opponent}
            tag={tag}
            forTag={forTag}
            slug={team}
            forSlug={opponent}
            hero={top ? <img src={portrait(top.agent)} alt="" /> : undefined}
            facts={[
              { label: 'Window', value: meta.window },
              { label: 'Maps in the pool', value: `${maps.length} maps` },
              {
                label: 'Rounds analysed',
                value: roundsFact(rounds),
              },
            ]}
          >
            <Sections />
          </Cover>
        </Paper>
      </div>
    </ReportEditor>
  )
}
