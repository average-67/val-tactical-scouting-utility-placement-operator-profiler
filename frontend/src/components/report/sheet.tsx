import type { SheetMap } from '@/api/generated'
import { portrait } from '@/lib/game/val-assets'
import { sheetPicks } from '@/lib/report/sheet-picks'
import { roundsFact } from '@/lib/stats/totals'
import { useTeamOption } from '@/hooks/use-teams'
import { type Meta, Cover, Paper, Tendencies } from './report'
import { ReportEditor, Sections } from './report-editor'
import type { SectionDef } from './dnd'
import { agentPool, mapChoices, sheetBoard, tendencyItems } from './sheet-model'
import { MapsSection, VetoSection } from './sheet-sections'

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
  const items = tendencyItems(picks)
  const sections: SectionDef[] = [
    {
      id: 'tendencies',
      title: 'Main calls',
      group: 'cover',
      render: () => <Tendencies items={items} />,
    },
    { id: 'veto', title: 'Veto', group: 'cover', render: () => <VetoSection maps={maps} /> },
    {
      id: 'maps',
      title: 'Maps',
      group: 'later',
      render: () => <MapsSection maps={maps} team={team} window={window} />,
    },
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
      <Paper meta={meta} credit={CREDIT} app="Roundbook">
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
              label: `Rounds analysed${rounds.suffix}`,
              value: (
                <>
                  {roundsFact(rounds.rate)}
                  {rounds.note && <span className="rp-note block">{rounds.note}</span>}
                </>
              ),
            },
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}
