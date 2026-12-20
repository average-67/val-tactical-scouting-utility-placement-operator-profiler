import type { SheetFinding, SheetMap } from '@/api/generated'
import { portrait } from '@/lib/game/val-assets'
import { dataLine, knownBlocks } from '@/lib/report/csv'
import { sheetPicks } from '@/lib/report/sheet-picks'
import { roundsFact } from '@/lib/stats/totals'
import { useTeamOption } from '@/hooks/use-teams'
import { type Meta, Cover, Paper, Tendencies } from './report'
import { CsvButton } from './csv-button'
import { ReportEditor, Sections } from './report-editor'
import type { SectionDef } from './dnd'
import { agentPool, mapChoices, sheetBoard, tendencyItems } from './sheet-model'
import { FindingsSection, MapsSection, VetoSection } from './sheet-sections'

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'

type SheetProps = {
  maps: SheetMap[]
  findings: SheetFinding[]
  meta: Meta
  team: string
  opponent?: string
  draftOpponent: string | null
  window?: string
  draftWindow: string
}

export function Sheet({
  maps,
  findings,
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
  const known = knownBlocks(
    maps,
    findings,
    items.map((t) => ({ key: t.label + t.name, label: t.label, name: t.name, rate: t.rate })),
  )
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
    {
      id: 'findings',
      title: 'Findings per map',
      group: 'later',
      render: () => <FindingsSection findings={findings} />,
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
      <div>
        <CsvButton known={known} team={team} opponent={opponent} />
        <Paper meta={meta} credit={CREDIT} app="Roundbook" line={dataLine()}>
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
            <Sections group="cover" />
          </Cover>
          <Sections group="later" />
        </Paper>
      </div>
    </ReportEditor>
  )
}
