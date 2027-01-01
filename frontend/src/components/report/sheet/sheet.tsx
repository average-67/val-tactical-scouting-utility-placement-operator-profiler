import type { SheetMap } from '@/api/generated'
import { APP } from '@/lib/game/app'
import type { BlockRow } from '@/lib/report/csv'
import { dataLine } from '@/lib/report/lines'
import { sheetPicks } from '@/lib/report/sheet-picks'
import { countText } from '@/lib/stats/shapes'
import { useLinks } from '@/hooks/address/use-links'
import { useDetail, useTeamOption } from '@/hooks/data/use-teams'
import { type Meta, Cover, Paper } from '@/components/report/report'
import { Tendencies } from './sheet-tiles'
import { ReportEditor, Sections } from '@/components/report/editor/report-editor'
import type { SectionDef } from '@/components/report/editor/dnd'
import { SheetActions } from './sheet-actions'
import { agentPool, MapArt, mapChoices, sheetBoard, tendencyItems } from './sheet-model'
import { MapSection, VetoSection } from './sheet-sections'
import { SheetColours } from './sheet-theme'
import { layoutsOf, mapRows, tendencyRows, vetoRows } from '@/lib/report/sheet-rows'
import { COLS } from '@/lib/report/report-store'
import { mapTitle } from '@/lib/text/format'

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'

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
  const theirLinks = useLinks(opponent)
  const picks = sheetPicks(maps)
  const { rounds, top } = picks
  const items = tendencyItems(picks, {
    them: tag,
    us: forTag,
    links,
    ourLinks: opponent ? theirLinks : undefined,
  })
  const sections: (SectionDef & { rows: BlockRow[] })[] = [
    ...(detail
      ? [
          {
            id: 'tendencies',
            title: 'Main calls',
            render: () => <Tendencies items={items} />,
            rows: tendencyRows(items),
          },
        ]
      : []),
    {
      id: 'veto',
      title: 'Map bans',
      render: () => <VetoSection maps={maps} />,
      rows: vetoRows(maps),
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
